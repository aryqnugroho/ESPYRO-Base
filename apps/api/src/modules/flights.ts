import { and, desc, eq, isNull, or, sql } from 'drizzle-orm';
import { Hono, type MiddlewareHandler } from 'hono';
import { canManageDivision, completeFlightSchema, preflightSchema, updateFlightSchema } from '@espyro/shared';
import type { AppDatabase } from '../db/client.js';
import {
  airframes,
  batteries,
  batteryLogs,
  divisions,
  flightLogs,
  motors,
  preflightChecklistTemplates,
  propellers,
  users,
} from '../db/schema.js';
import { jsonError, getPgErrorCode } from '../lib/errors.js';
import type { AppVariables } from '../middleware/auth.js';
import type { ObjectStorage } from '../services/storage.js';

function numOrNull(v: string | null): number | null {
  return v === null ? null : Number(v);
}

function serializeFlight(row: typeof flightLogs.$inferSelect, extra?: { divisionName?: string; pilotName?: string }) {
  return {
    ...row,
    voltagePreTakeoff: Number(row.voltagePreTakeoff),
    voltagePostLanding: numOrNull(row.voltagePostLanding),
    totalDistanceM: numOrNull(row.totalDistanceM),
    maxRangeM: numOrNull(row.maxRangeM),
    maxAltitudeM: numOrNull(row.maxAltitudeM),
    avgSpeedMs: numOrNull(row.avgSpeedMs),
    maxSpeedMs: numOrNull(row.maxSpeedMs),
    rssiMin: numOrNull(row.rssiMin),
    lqMin: numOrNull(row.lqMin),
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    ...(extra ?? {}),
  };
}

type Tx = Parameters<Parameters<AppDatabase['transaction']>[0]>[0];
type Flight = typeof flightLogs.$inferSelect;

/** Locked, so two edits at once cannot both correct the cycle and air-time totals. */
async function lockFlight(tx: Tx, id: string): Promise<Flight | undefined> {
  const [flight] = await tx
    .select()
    .from(flightLogs)
    .where(and(eq(flightLogs.id, id), isNull(flightLogs.archivedAt)))
    .for('update');
  return flight;
}

const usageOf = (flightId: string) =>
  and(eq(batteryLogs.flightLogId, flightId), eq(batteryLogs.actionType, 'FLIGHT_USAGE'));

async function addAirTime(tx: Tx, airframeId: string, seconds: number) {
  if (seconds === 0) return;
  await tx
    .update(airframes)
    .set({ totalFlightSeconds: sql`greatest(${airframes.totalFlightSeconds} + ${seconds}, 0)`, updatedAt: new Date() })
    .where(eq(airframes.id, airframeId));
}

async function addCycles(tx: Tx, batteryId: string, cycles: number) {
  if (cycles === 0) return;
  await tx
    .update(batteries)
    .set({ totalCycles: sql`greatest(${batteries.totalCycles} + ${cycles}, 0)`, updatedAt: new Date() })
    .where(eq(batteries.id, batteryId));
}

/** A pack taken out of a session that never flew is still charged. */
async function releaseBattery(tx: Tx, batteryId: string) {
  const now = new Date();
  await tx
    .update(batteries)
    .set({ chargeState: 'CHARGED', lastStateChangedAt: now, updatedAt: now })
    .where(and(eq(batteries.id, batteryId), eq(batteries.chargeState, 'IN_FLIGHT')));
}

async function moveBattery(tx: Tx, flight: Flight, toId: string) {
  if (flight.status === 'IN_FLIGHT') {
    await releaseBattery(tx, flight.batteryId);
    const now = new Date();
    await tx
      .update(batteries)
      .set({ chargeState: 'IN_FLIGHT', lastStateChangedAt: now, updatedAt: now })
      .where(eq(batteries.id, toId));
    return;
  }
  // The charge state stays as it is: the packs may have been charged since this flight.
  const moved = await tx
    .update(batteryLogs)
    .set({ batteryId: toId })
    .where(usageOf(flight.id))
    .returning({ n: batteryLogs.cycleIncrement });
  const cycles = moved.reduce((sum, r) => sum + r.n, 0);
  await addCycles(tx, flight.batteryId, -cycles);
  await addCycles(tx, toId, cycles);
}

export function createFlightRoutes(
  db: AppDatabase,
  requireAuth: MiddlewareHandler<{ Variables: AppVariables }>,
  storage: ObjectStorage,
) {
  const router = new Hono<{ Variables: AppVariables }>();
  router.use('*', requireAuth);

  router.get('/', async (c) => {
    const status = c.req.query('status');
    const divisionId = c.req.query('divisionId');
    const airframeId = c.req.query('airframeId');
    const droppingResult = c.req.query('droppingResult');

    const conditions = [isNull(flightLogs.archivedAt)];
    if (status) conditions.push(eq(flightLogs.status, status));
    if (divisionId) conditions.push(eq(flightLogs.divisionId, divisionId));
    if (airframeId) conditions.push(eq(flightLogs.airframeId, airframeId));
    if (droppingResult) conditions.push(eq(flightLogs.droppingResult, droppingResult));

    const rows = await db
      .select({
        flight: flightLogs,
        divisionName: divisions.name,
        pilotName: users.fullName,
      })
      .from(flightLogs)
      .innerJoin(divisions, eq(flightLogs.divisionId, divisions.id))
      .innerJoin(users, eq(flightLogs.pilotOrLoggerId, users.id))
      .where(and(...conditions))
      .orderBy(desc(flightLogs.createdAt));

    return c.json({
      ok: true,
      items: rows.map((r) => serializeFlight(r.flight, { divisionName: r.divisionName, pilotName: r.pilotName })),
    });
  });

  // Stage 1: Pre-Flight Session -> IN_FLIGHT + immutable component snapshot + battery IN_FLIGHT
  router.post('/preflight', async (c) => {
    const parsed = preflightSchema.safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) {
      return jsonError(c, 400, parsed.error.issues[0]?.message ?? 'Data pre-flight tidak valid.');
    }
    const input = parsed.data;
    const authUser = c.get('authUser');

    if (input.clientUuid) {
      const [existing] = await db.select().from(flightLogs).where(eq(flightLogs.clientUuid, input.clientUuid)).limit(1);
      if (existing) {
        return c.json({ ok: true, idempotent: true, flight: serializeFlight(existing) });
      }
    }

    let result: { error?: string; status?: 400; flight?: typeof flightLogs.$inferSelect } | null = null;
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        result = await db.transaction(async (tx) => {
          const [af] = await tx
            .select()
            .from(airframes)
            .where(and(eq(airframes.id, input.airframeId), isNull(airframes.archivedAt)))
            .limit(1);
          if (!af) return { error: 'Airframe tidak ditemukan.' as const };

          const [pack] = await tx
            .select()
            .from(batteries)
            .where(and(eq(batteries.id, input.batteryId), isNull(batteries.archivedAt)))
            .limit(1);
          if (!pack) return { error: 'Baterai tidak ditemukan.' as const };

          // Items are not re-matched by label: an offline record must still sync after the list is edited.
          const [needsList] = await tx
            .select({ id: preflightChecklistTemplates.id })
            .from(preflightChecklistTemplates)
            .where(
              and(
                eq(preflightChecklistTemplates.isActive, true),
                eq(preflightChecklistTemplates.isRequired, true),
                or(isNull(preflightChecklistTemplates.divisionId), eq(preflightChecklistTemplates.divisionId, af.divisionId)),
              ),
            )
            .limit(1);
          const required = input.preflightChecklist.filter((item) => item.required);
          if (required.some((item) => !item.checked) || (needsList && required.length === 0)) {
            return { error: 'Checklist wajib belum lengkap.' as const, status: 400 as const };
          }

          const motorId = input.motorId ?? af.defaultMotorId;
          const propId = input.propellerId ?? af.defaultPropellerId;
          const [motor] = motorId ? await tx.select().from(motors).where(eq(motors.id, motorId)).limit(1) : [];
          const [prop] = propId ? await tx.select().from(propellers).where(eq(propellers.id, propId)).limit(1) : [];

          // Highest number, not the row count: deleted flights would make the count reuse a code.
          const [last] = await tx
            .select({ seq: sql<number>`coalesce(max(split_part(${flightLogs.flightCode}, '-', 3)::int), 0)` })
            .from(flightLogs);
          const seq = last!.seq + 1;
          const year = input.flightDate.slice(0, 4) || String(new Date().getFullYear());
          const flightCode = `FL-${year}-${String(seq).padStart(3, '0')}`;

          const now = new Date();
          const [created] = await tx
            .insert(flightLogs)
            .values({
              clientUuid: input.clientUuid ?? null,
              flightCode,
              status: 'IN_FLIGHT',
              divisionId: af.divisionId,
              airframeId: af.id,
              batteryId: pack.id,
              pilotOrLoggerId: authUser.id,
              missionTitle: input.missionTitle,
              flightDate: input.flightDate,
              componentSnapshotJson: {
                airframeRegCode: af.regCode,
                airframeName: af.name,
                batteryCode: pack.packCode,
                motorName: motor?.name ?? '-',
                propellerName: prop?.name ?? '-',
              },
              preflightChecklistJson: input.preflightChecklist,
              voltagePreTakeoff: String(input.voltagePreTakeoff),
              flightNotes: input.flightNotes,
              createdAt: now,
              updatedAt: now,
            })
            .returning();

          await tx
            .update(batteries)
            .set({ chargeState: 'IN_FLIGHT', lastStateChangedAt: now, updatedAt: now })
            .where(eq(batteries.id, pack.id));

          return { flight: created! };
        });
        break;
      } catch (err) {
        if (getPgErrorCode(err) !== '23505') throw err;
        if (input.clientUuid) {
          const [existing] = await db.select().from(flightLogs).where(eq(flightLogs.clientUuid, input.clientUuid)).limit(1);
          if (existing) return c.json({ ok: true, idempotent: true, flight: serializeFlight(existing) });
        }
        if (attempt === 2) throw err;
      }
    }

    if (!result || 'error' in result) return jsonError(c, result?.status ?? 404, result?.error ?? 'Data tidak ditemukan.');
    return c.json({ ok: true, idempotent: false, flight: serializeFlight(result.flight!) }, 201);
  });

  // Stage 2: Post-Flight Completion -> atomic Scheme A battery cycle +1 & NEEDS_CHARGE
  router.post('/:id/complete', async (c) => {
    const id = c.req.param('id');
    const parsed = completeFlightSchema.safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) {
      return jsonError(c, 400, parsed.error.issues[0]?.message ?? 'Data penyelesaian flight tidak valid.');
    }
    const input = parsed.data;
    const authUser = c.get('authUser');

    const result = await db.transaction(async (tx) => {
      const now = new Date();
      // Atomic conditional transition prevents concurrent retries from double-incrementing battery cycles.
      const [updatedFlight] = await tx
        .update(flightLogs)
        .set({
          status: 'COMPLETED',
          voltagePostLanding: input.voltagePostLanding != null ? String(input.voltagePostLanding) : null,
          timeOnAirSec: input.timeOnAirSec ?? null,
          totalDistanceM: input.totalDistanceM != null ? String(input.totalDistanceM) : null,
          maxRangeM: input.maxRangeM != null ? String(input.maxRangeM) : null,
          powerConsumedMah: input.powerConsumedMah ?? null,
          maxAltitudeM: input.maxAltitudeM != null ? String(input.maxAltitudeM) : null,
          avgSpeedMs: input.avgSpeedMs != null ? String(input.avgSpeedMs) : null,
          maxSpeedMs: input.maxSpeedMs != null ? String(input.maxSpeedMs) : null,
          rssiMin: input.rssiMin != null ? String(input.rssiMin) : null,
          lqMin: input.lqMin != null ? String(input.lqMin) : null,
          droppingResult: input.droppingResult,
          droppingNotes: input.droppingNotes ?? null,
          dataSource: input.dataSource,
          manualOverrideFields: input.manualOverrideFields,
          rawLogStorageKey: input.rawLogStorageKey ?? sql`${flightLogs.rawLogStorageKey}`,
          rawLogFilename: input.rawLogFilename ?? sql`${flightLogs.rawLogFilename}`,
          rawLogSizeBytes: input.rawLogSizeBytes ?? sql`${flightLogs.rawLogSizeBytes}`,
          parserWarningsJson: input.parserWarnings,
          flightNotes: input.flightNotes,
          updatedAt: now,
        })
        .where(and(eq(flightLogs.id, id), eq(flightLogs.status, 'IN_FLIGHT'), isNull(flightLogs.archivedAt)))
        .returning();

      if (!updatedFlight) {
        const [existing] = await tx
          .select()
          .from(flightLogs)
          .where(and(eq(flightLogs.id, id), isNull(flightLogs.archivedAt)))
          .limit(1);
        if (!existing) return null;
        const [pack] = await tx.select().from(batteries).where(eq(batteries.id, existing.batteryId)).limit(1);
        return { idempotent: true, flight: existing, battery: pack ?? null };
      }

      if (input.timeOnAirSec && input.timeOnAirSec > 0) {
        await tx
          .update(airframes)
          .set({
            totalFlightSeconds: sql`${airframes.totalFlightSeconds} + ${input.timeOnAirSec}`,
            updatedAt: now,
          })
          .where(eq(airframes.id, updatedFlight.airframeId));
      }

      const [updatedBattery] = await tx
        .update(batteries)
        .set({
          totalCycles: sql`${batteries.totalCycles} + 1`,
          chargeState: 'NEEDS_CHARGE',
          lastStateChangedAt: now,
          updatedAt: now,
        })
        .where(eq(batteries.id, updatedFlight.batteryId))
        .returning();

      await tx.insert(batteryLogs).values({
        batteryId: updatedFlight.batteryId,
        loggedBy: authUser.id,
        actionType: 'FLIGHT_USAGE',
        flightLogId: updatedFlight.id,
        cycleIncrement: 1,
        voltageEnd: input.voltagePostLanding != null ? String(input.voltagePostLanding) : null,
        notes: `${updatedFlight.flightCode} · ${updatedFlight.missionTitle}`,
        createdAt: now,
      });

      return { idempotent: false, flight: updatedFlight, battery: updatedBattery! };
    });

    if (!result) return jsonError(c, 404, 'Flight log tidak ditemukan.');
    return c.json({
      ok: true,
      idempotent: result.idempotent,
      flight: serializeFlight(result.flight),
      battery: result.battery,
    });
  });

  router.get('/:id', async (c) => {
    const id = c.req.param('id');
    const [row] = await db
      .select({
        flight: flightLogs,
        divisionName: divisions.name,
        pilotName: users.fullName,
      })
      .from(flightLogs)
      .innerJoin(divisions, eq(flightLogs.divisionId, divisions.id))
      .innerJoin(users, eq(flightLogs.pilotOrLoggerId, users.id))
      .where(and(eq(flightLogs.id, id), isNull(flightLogs.archivedAt)))
      .limit(1);
    if (!row) return jsonError(c, 404, 'Flight log tidak ditemukan.');
    return c.json({
      ok: true,
      flight: serializeFlight(row.flight, { divisionName: row.divisionName, pilotName: row.pilotName }),
    });
  });

  router.patch('/:id', async (c) => {
    const id = c.req.param('id');
    const parsed = updateFlightSchema.safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return jsonError(c, 400, parsed.error.issues[0]?.message ?? 'Data tidak valid.');
    const input = parsed.data;

    const updates: Partial<typeof flightLogs.$inferInsert> = { updatedAt: new Date() };
    if (input.missionTitle !== undefined) updates.missionTitle = input.missionTitle;
    if (input.voltagePreTakeoff !== undefined) updates.voltagePreTakeoff = String(input.voltagePreTakeoff);
    if (input.voltagePostLanding !== undefined) updates.voltagePostLanding = input.voltagePostLanding != null ? String(input.voltagePostLanding) : null;
    if (input.timeOnAirSec !== undefined) updates.timeOnAirSec = input.timeOnAirSec;
    if (input.totalDistanceM !== undefined) updates.totalDistanceM = input.totalDistanceM != null ? String(input.totalDistanceM) : null;
    if (input.maxRangeM !== undefined) updates.maxRangeM = input.maxRangeM != null ? String(input.maxRangeM) : null;
    if (input.powerConsumedMah !== undefined) updates.powerConsumedMah = input.powerConsumedMah;
    if (input.maxAltitudeM !== undefined) updates.maxAltitudeM = input.maxAltitudeM != null ? String(input.maxAltitudeM) : null;
    if (input.avgSpeedMs !== undefined) updates.avgSpeedMs = input.avgSpeedMs != null ? String(input.avgSpeedMs) : null;
    if (input.maxSpeedMs !== undefined) updates.maxSpeedMs = input.maxSpeedMs != null ? String(input.maxSpeedMs) : null;
    if (input.rssiMin !== undefined) updates.rssiMin = input.rssiMin != null ? String(input.rssiMin) : null;
    if (input.lqMin !== undefined) updates.lqMin = input.lqMin != null ? String(input.lqMin) : null;
    if (input.droppingResult !== undefined) updates.droppingResult = input.droppingResult;
    if (input.droppingNotes !== undefined) updates.droppingNotes = input.droppingNotes;
    if (input.dataSource !== undefined) updates.dataSource = input.dataSource;
    if (input.manualOverrideFields !== undefined) updates.manualOverrideFields = input.manualOverrideFields;
    if (input.rawLogStorageKey !== undefined) updates.rawLogStorageKey = input.rawLogStorageKey;
    if (input.rawLogFilename !== undefined) updates.rawLogFilename = input.rawLogFilename;
    if (input.rawLogSizeBytes !== undefined) updates.rawLogSizeBytes = input.rawLogSizeBytes;
    if (input.parserWarnings !== undefined) updates.parserWarningsJson = input.parserWarnings;
    if (input.flightNotes !== undefined) updates.flightNotes = input.flightNotes;
    if (input.flightDate !== undefined) updates.flightDate = input.flightDate;

    const editsIdentity = [
      input.missionTitle,
      input.flightDate,
      input.voltagePreTakeoff,
      input.airframeId,
      input.batteryId,
      input.motorId,
      input.propellerId,
    ].some((v) => v !== undefined);

    const result = await db.transaction(async (tx) => {
      const flight = await lockFlight(tx, id);
      if (!flight) return { status: 404 as const, error: 'Flight log tidak ditemukan.' };
      const authUser = c.get('authUser');
      if (editsIdentity && flight.pilotOrLoggerId !== authUser.id && !canManageDivision(authUser, flight.divisionId)) {
        return {
          status: 403 as const,
          error: 'Data dasar flight hanya bisa diubah oleh pencatatnya, ketua divisinya, atau Leader.',
        };
      }

      const snapshot = { ...(flight.componentSnapshotJson as Record<string, string>) };
      if (input.airframeId && input.airframeId !== flight.airframeId) {
        const [af] = await tx
          .select()
          .from(airframes)
          .where(and(eq(airframes.id, input.airframeId), isNull(airframes.archivedAt)));
        if (!af) return { status: 404 as const, error: 'Airframe tidak ditemukan.' };
        updates.airframeId = af.id;
        updates.divisionId = af.divisionId;
        snapshot.airframeRegCode = af.regCode;
        snapshot.airframeName = af.name;
      }
      if (input.batteryId && input.batteryId !== flight.batteryId) {
        const [pack] = await tx
          .select()
          .from(batteries)
          .where(and(eq(batteries.id, input.batteryId), isNull(batteries.archivedAt)));
        if (!pack) return { status: 404 as const, error: 'Baterai tidak ditemukan.' };
        updates.batteryId = pack.id;
        snapshot.batteryCode = pack.packCode;
      }
      if (input.motorId !== undefined) {
        const [motor] = input.motorId ? await tx.select().from(motors).where(eq(motors.id, input.motorId)) : [];
        if (input.motorId && !motor) return { status: 404 as const, error: 'Motor tidak ditemukan.' };
        snapshot.motorName = motor?.name ?? '-';
      }
      if (input.propellerId !== undefined) {
        const [prop] = input.propellerId
          ? await tx.select().from(propellers).where(eq(propellers.id, input.propellerId))
          : [];
        if (input.propellerId && !prop) return { status: 404 as const, error: 'Propeller tidak ditemukan.' };
        snapshot.propellerName = prop?.name ?? '-';
      }
      updates.componentSnapshotJson = snapshot;

      // Writes start here, after every check: returning an error does not roll the transaction back.
      if (updates.batteryId) await moveBattery(tx, flight, updates.batteryId);
      if (flight.status === 'COMPLETED') {
        const seconds = input.timeOnAirSec === undefined ? flight.timeOnAirSec : input.timeOnAirSec;
        await addAirTime(tx, flight.airframeId, -(flight.timeOnAirSec ?? 0));
        await addAirTime(tx, updates.airframeId ?? flight.airframeId, seconds ?? 0);
      }

      const [updated] = await tx.update(flightLogs).set(updates).where(eq(flightLogs.id, id)).returning();
      return { flight: updated! };
    });

    if ('error' in result) return jsonError(c, result.status!, result.error!);
    return c.json({ ok: true, flight: serializeFlight(result.flight) });
  });

  // Soft delete. `?undoUsage=true` is for test or mistyped flights: it also takes back the cycle and air time.
  router.delete('/:id', async (c) => {
    const undoUsage = c.req.query('undoUsage') === 'true';
    const result = await db.transaction(async (tx) => {
      const flight = await lockFlight(tx, c.req.param('id'));
      if (!flight) return { status: 404 as const, error: 'Flight log tidak ditemukan.' };
      if (!canManageDivision(c.get('authUser'), flight.divisionId)) {
        return {
          status: 403 as const,
          error: 'Hanya Leader atau ketua divisi penerbangan ini yang dapat menghapusnya.',
        };
      }
      const now = new Date();
      if (flight.status === 'IN_FLIGHT') {
        await releaseBattery(tx, flight.batteryId);
      } else if (undoUsage) {
        const removed = await tx.delete(batteryLogs).where(usageOf(flight.id)).returning({ n: batteryLogs.cycleIncrement });
        await addCycles(tx, flight.batteryId, -removed.reduce((sum, r) => sum + r.n, 0));
        await addAirTime(tx, flight.airframeId, -(flight.timeOnAirSec ?? 0));
      }
      await tx.update(flightLogs).set({ archivedAt: now, updatedAt: now }).where(eq(flightLogs.id, flight.id));
      return { id: flight.id };
    });
    if ('error' in result) return jsonError(c, result.status!, result.error!);
    return c.json({ ok: true, id: result.id });
  });

  router.get('/:id/download-log', async (c) => {
    const [flight] = await db
      .select()
      .from(flightLogs)
      .where(and(eq(flightLogs.id, c.req.param('id')), isNull(flightLogs.archivedAt)))
      .limit(1);
    if (!flight || !flight.rawLogStorageKey) {
      return jsonError(c, 404, 'File log mentah tidak tersedia.');
    }
    const obj = await storage.getObject(flight.rawLogStorageKey);
    if (!obj) return jsonError(c, 404, 'Objek file log tidak ditemukan di storage.');
    const safeFileName = (flight.rawLogFilename ?? 'flight.bin').replace(/"/g, '');
    return new Response(new Uint8Array(obj.body), {
      status: 200,
      headers: {
        'Content-Type': obj.contentType,
        'Content-Disposition': `attachment; filename="${safeFileName}"`,
      },
    });
  });

  return router;
}
