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

    const [updated] = await db
      .update(flightLogs)
      .set(updates)
      .where(and(eq(flightLogs.id, id), isNull(flightLogs.archivedAt)))
      .returning();
    if (!updated) return jsonError(c, 404, 'Flight log tidak ditemukan.');
    return c.json({ ok: true, flight: serializeFlight(updated) });
  });

  router.delete('/:id', async (c) => {
    const [flight] = await db
      .select({ divisionId: flightLogs.divisionId })
      .from(flightLogs)
      .where(and(eq(flightLogs.id, c.req.param('id')), isNull(flightLogs.archivedAt)))
      .limit(1);
    if (!flight) return jsonError(c, 404, 'Flight log tidak ditemukan.');
    if (!canManageDivision(c.get('authUser'), flight.divisionId)) {
      return jsonError(c, 403, 'Hanya Leader atau ketua divisi penerbangan ini yang dapat mengarsipkannya.');
    }
    const [archived] = await db
      .update(flightLogs)
      .set({ archivedAt: new Date(), updatedAt: new Date() })
      .where(eq(flightLogs.id, c.req.param('id')))
      .returning({ id: flightLogs.id });
    if (!archived) return jsonError(c, 404, 'Flight log tidak ditemukan.');
    return c.json({ ok: true, id: archived.id });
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
