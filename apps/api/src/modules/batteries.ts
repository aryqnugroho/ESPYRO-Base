import { and, asc, desc, eq, isNull, sql } from 'drizzle-orm';
import { Hono, type MiddlewareHandler } from 'hono';
import {
  createBatteryLogSchema,
  createBatterySchema,
  isBatteryStorageOverdue,
  updateBatterySchema,
} from '@espyro/shared';
import type { AppDatabase } from '../db/client.js';
import { batteries, batteryLogs, flightLogs, users } from '../db/schema.js';
import { getPgErrorCode, jsonError } from '../lib/errors.js';
import { requireLeader, type AppVariables } from '../middleware/auth.js';

function avgIr(values: unknown): number | null {
  if (!Array.isArray(values) || values.length === 0) return null;
  const nums = values.filter((v): v is number => typeof v === 'number' && Number.isFinite(v));
  if (nums.length === 0) return null;
  return Number((nums.reduce((a, b) => a + b, 0) / nums.length).toFixed(2));
}

function enrichBattery(row: typeof batteries.$inferSelect) {
  return {
    ...row,
    lastStateChangedAt: row.lastStateChangedAt.toISOString(),
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    avgIrMohm: avgIr(row.lastIrMohmJson),
    storageOverdue: isBatteryStorageOverdue(row.chargeState, row.lastStateChangedAt),
  };
}

export function createBatteryRoutes(db: AppDatabase, requireAuth: MiddlewareHandler<{ Variables: AppVariables }>) {
  const router = new Hono<{ Variables: AppVariables }>();
  router.use('*', requireAuth);

  router.get('/', async (c) => {
    const chargeState = c.req.query('chargeState');
    const healthStatus = c.req.query('healthStatus');
    const chemistry = c.req.query('chemistry');

    const conditions = [isNull(batteries.archivedAt)];
    if (chargeState) conditions.push(eq(batteries.chargeState, chargeState));
    if (healthStatus) conditions.push(eq(batteries.healthStatus, healthStatus));
    if (chemistry) conditions.push(eq(batteries.chemistry, chemistry));

    const rows = await db
      .select()
      .from(batteries)
      .where(and(...conditions))
      .orderBy(asc(batteries.packCode));

    return c.json({ ok: true, items: rows.map(enrichBattery) });
  });

  router.post('/', requireLeader, async (c) => {
    const parsed = createBatterySchema.safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return jsonError(c, 400, parsed.error.issues[0]?.message ?? 'Data baterai tidak valid.');
    try {
      const [created] = await db
        .insert(batteries)
        .values({
          ...parsed.data,
          purchaseDate: parsed.data.purchaseDate ?? null,
          totalCycles: 0,
        })
        .returning();
      return c.json({ ok: true, battery: enrichBattery(created!) }, 201);
    } catch (err) {
      if (getPgErrorCode(err) === '23505') return jsonError(c, 409, 'Kode pack baterai sudah terdaftar.');
      throw err;
    }
  });

  router.get('/:id', async (c) => {
    const id = c.req.param('id');
    const [pack] = await db
      .select()
      .from(batteries)
      .where(and(eq(batteries.id, id), isNull(batteries.archivedAt)))
      .limit(1);
    if (!pack) return jsonError(c, 404, 'Baterai tidak ditemukan.');

    const timelineRows = await db
      .select({
        id: batteryLogs.id,
        actionType: batteryLogs.actionType,
        cycleIncrement: batteryLogs.cycleIncrement,
        voltageEnd: batteryLogs.voltageEnd,
        cellVoltagesJson: batteryLogs.cellVoltagesJson,
        irMohmJson: batteryLogs.irMohmJson,
        rechargedMah: batteryLogs.rechargedMah,
        notes: batteryLogs.notes,
        createdAt: batteryLogs.createdAt,
        loggedByName: users.fullName,
        flightLogId: batteryLogs.flightLogId,
        flightCode: flightLogs.flightCode,
        missionTitle: flightLogs.missionTitle,
      })
      .from(batteryLogs)
      .innerJoin(users, eq(batteryLogs.loggedBy, users.id))
      .leftJoin(flightLogs, eq(batteryLogs.flightLogId, flightLogs.id))
      .where(eq(batteryLogs.batteryId, id))
      .orderBy(desc(batteryLogs.createdAt));

    const timeline = timelineRows.map((row) => ({
      ...row,
      voltageEnd: row.voltageEnd === null ? null : Number(row.voltageEnd),
      avgIrMohm: avgIr(row.irMohmJson),
      createdAt: row.createdAt.toISOString(),
    }));

    const irTrend = [...timeline]
      .reverse()
      .filter((t) => t.voltageEnd !== null || t.avgIrMohm !== null)
      .map((t) => ({
        id: t.id,
        createdAt: t.createdAt,
        actionType: t.actionType,
        voltageEnd: t.voltageEnd,
        avgIrMohm: t.avgIrMohm,
      }));

    return c.json({ ok: true, battery: enrichBattery(pack), timeline, irTrend });
  });

  router.patch('/:id', async (c) => {
    const id = c.req.param('id');
    const parsed = updateBatterySchema.safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return jsonError(c, 400, parsed.error.issues[0]?.message ?? 'Data baterai tidak valid.');

    const authUser = c.get('authUser');
    const input = parsed.data;
    const isSpecEdit =
      input.packCode !== undefined ||
      input.chemistry !== undefined ||
      input.cellConfig !== undefined ||
      input.ratedCapacityMah !== undefined ||
      input.purchaseDate !== undefined ||
      input.chargeState !== undefined;
    if (isSpecEdit && authUser.role !== 'LEADER') {
      return jsonError(c, 403, 'Hanya Leader yang dapat mengubah spesifikasi inti baterai.');
    }

    const updates: Partial<typeof batteries.$inferInsert> = { updatedAt: new Date() };
    if (input.packCode !== undefined) updates.packCode = input.packCode;
    if (input.chemistry !== undefined) updates.chemistry = input.chemistry;
    if (input.cellConfig !== undefined) updates.cellConfig = input.cellConfig;
    if (input.ratedCapacityMah !== undefined) updates.ratedCapacityMah = input.ratedCapacityMah;
    if (input.purchaseDate !== undefined) updates.purchaseDate = input.purchaseDate;
    if (input.healthStatus !== undefined) updates.healthStatus = input.healthStatus;
    if (input.notes !== undefined) updates.notes = input.notes;
    if (input.chargeState !== undefined) {
      updates.chargeState = input.chargeState;
      updates.lastStateChangedAt = new Date();
    }

    try {
      const [updated] = await db
        .update(batteries)
        .set(updates)
        .where(and(eq(batteries.id, id), isNull(batteries.archivedAt)))
        .returning();
      if (!updated) return jsonError(c, 404, 'Baterai tidak ditemukan.');
      return c.json({ ok: true, battery: enrichBattery(updated) });
    } catch (err) {
      if (getPgErrorCode(err) === '23505') return jsonError(c, 409, 'Kode pack baterai sudah digunakan.');
      throw err;
    }
  });

  router.delete('/:id', requireLeader, async (c) => {
    const [archived] = await db
      .update(batteries)
      .set({ archivedAt: new Date(), updatedAt: new Date() })
      .where(eq(batteries.id, c.req.param('id')))
      .returning({ id: batteries.id });
    if (!archived) return jsonError(c, 404, 'Baterai tidak ditemukan.');
    return c.json({ ok: true, id: archived.id });
  });

  // Scheme A atomic battery log: standard charge/storage/inspection = 0 cycle increment
  router.post('/:id/logs', async (c) => {
    const batteryId = c.req.param('id');
    const parsed = createBatteryLogSchema.safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return jsonError(c, 400, parsed.error.issues[0]?.message ?? 'Data log baterai tidak valid.');

    const input = parsed.data;
    const authUser = c.get('authUser');

    // Idempotency guard for offline outbox retries
    if (input.clientUuid) {
      const [existingLog] = await db
        .select()
        .from(batteryLogs)
        .where(eq(batteryLogs.clientUuid, input.clientUuid))
        .limit(1);
      if (existingLog) {
        const [currentPack] = await db.select().from(batteries).where(eq(batteries.id, existingLog.batteryId)).limit(1);
        return c.json({
          ok: true,
          idempotent: true,
          log: existingLog,
          battery: currentPack ? enrichBattery(currentPack) : null,
        });
      }
    }

    const cycleIncrement = input.manualCycle === true ? 1 : 0;
    const now = new Date();

    const result = await db.transaction(async (tx) => {
      const [pack] = await tx
        .select()
        .from(batteries)
        .where(and(eq(batteries.id, batteryId), isNull(batteries.archivedAt)))
        .limit(1);
      if (!pack) return null;

      let nextChargeState = pack.chargeState;
      let nextStateChangedAt = pack.lastStateChangedAt;
      if (input.actionType === 'CHARGE_FULL') {
        nextChargeState = 'CHARGED';
        nextStateChangedAt = now;
      } else if (input.actionType === 'STORAGE_CHARGE') {
        nextChargeState = 'STORAGE';
        nextStateChangedAt = now;
      } else if (input.actionType === 'DISCHARGE_BENCH') {
        nextChargeState = 'NEEDS_CHARGE';
        nextStateChangedAt = now;
      }

      const [log] = await tx
        .insert(batteryLogs)
        .values({
          clientUuid: input.clientUuid ?? null,
          batteryId,
          loggedBy: authUser.id,
          actionType: input.actionType,
          cycleIncrement,
          voltageEnd: input.voltageEnd != null ? String(input.voltageEnd) : null,
          cellVoltagesJson: input.cellVoltages ?? null,
          irMohmJson: input.irMohm ?? null,
          rechargedMah: input.rechargedMah ?? null,
          notes: input.notes,
        })
        .returning();

      const updateFields: Partial<typeof batteries.$inferInsert> = {
        chargeState: nextChargeState,
        lastStateChangedAt: nextStateChangedAt,
        updatedAt: now,
      };
      if (input.irMohm && input.irMohm.length > 0) {
        updateFields.lastIrMohmJson = input.irMohm;
      }

      const [updatedPack] = await tx
        .update(batteries)
        .set({
          ...updateFields,
          totalCycles: sql`${batteries.totalCycles} + ${cycleIncrement}`,
        })
        .where(eq(batteries.id, batteryId))
        .returning();

      return { log: log!, battery: updatedPack! };
    });

    if (!result) return jsonError(c, 404, 'Baterai tidak ditemukan.');
    return c.json({ ok: true, idempotent: false, log: result.log, battery: enrichBattery(result.battery) }, 201);
  });

  return router;
}
