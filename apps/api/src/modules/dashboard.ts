import { and, asc, desc, eq, inArray, isNull } from 'drizzle-orm';
import { Hono, type MiddlewareHandler } from 'hono';
import { isBatteryStorageOverdue } from '@espyro/shared';
import type { AppDatabase } from '../db/client.js';
import { batteries, divisions, flightLogs, researchNotes, users } from '../db/schema.js';
import type { AppVariables } from '../middleware/auth.js';

export function createDashboardRoutes(db: AppDatabase, requireAuth: MiddlewareHandler<{ Variables: AppVariables }>) {
  const router = new Hono<{ Variables: AppVariables }>();
  router.use('*', requireAuth);

  router.get('/', async (c) => {
    const divisionId = c.req.query('divisionId');
    const authUser = c.get('authUser');

    const flightConditions = [isNull(flightLogs.archivedAt)];
    if (divisionId) flightConditions.push(eq(flightLogs.divisionId, divisionId));

    const noteConditions = [isNull(researchNotes.archivedAt)];
    if (divisionId) noteConditions.push(eq(researchNotes.divisionId, divisionId));

    const reviewConditions = [isNull(researchNotes.archivedAt), inArray(researchNotes.status, ['DRAFT', 'NEEDS_REVIEW'])];
    if (authUser.divisionId) reviewConditions.push(eq(researchNotes.divisionId, authUser.divisionId));

    const [flightRows, noteRows, batteryRows, divRows, userRows, reviewRows] = await Promise.all([
      db.select().from(flightLogs).where(and(...flightConditions)).orderBy(desc(flightLogs.createdAt)),
      db.select().from(researchNotes).where(and(...noteConditions)).orderBy(desc(researchNotes.updatedAt)),
      db.select().from(batteries).where(isNull(batteries.archivedAt)).orderBy(asc(batteries.packCode)),
      db.select().from(divisions),
      db.select({ id: users.id, fullName: users.fullName }).from(users),
      authUser.role !== 'MEMBER'
        ? db
            .select()
            .from(researchNotes)
            .where(and(...reviewConditions))
            .orderBy(desc(researchNotes.updatedAt))
        : Promise.resolve([]),
    ]);

    const divMap = new Map(divRows.map((d) => [d.id, d.name]));
    const userMap = new Map(userRows.map((u) => [u.id, u.fullName]));

    const completed = flightRows.filter((f) => f.status === 'COMPLETED');
    const totalFlights = completed.length;
    const cumulativeTimeOnAirSec = completed.reduce((sum, f) => sum + (f.timeOnAirSec ?? 0), 0);
    const maxRangeM = completed.reduce((max, f) => {
      const val = f.maxRangeM === null ? 0 : Number(f.maxRangeM);
      return val > max ? val : max;
    }, 0);
    const verifiedNotesCount = noteRows.filter((n) => n.status === 'VERIFIED').length;

    const mapPack = (b: typeof batteries.$inferSelect) => ({
      id: b.id,
      packCode: b.packCode,
      chargeState: b.chargeState,
      healthStatus: b.healthStatus,
      totalCycles: b.totalCycles,
      storageOverdue: isBatteryStorageOverdue(b.chargeState, b.lastStateChangedAt),
      lastStateChangedAt: b.lastStateChangedAt.toISOString(),
    });
    const enrichedPacks = batteryRows.map(mapPack);

    return c.json({
      ok: true,
      kpis: {
        totalFlights,
        cumulativeTimeOnAirSec,
        maxRangeM,
        verifiedNotesCount,
      },
      batteryAlerts: {
        needsCharge: enrichedPacks.filter((b) => b.chargeState === 'NEEDS_CHARGE'),
        storageOverdue: enrichedPacks.filter((b) => b.storageOverdue),
        needsCheck: enrichedPacks.filter((b) => b.healthStatus === 'NEEDS_CHECK'),
      },
      recentFlights: flightRows.slice(0, 5).map((f) => ({
        id: f.id,
        flightCode: f.flightCode,
        missionTitle: f.missionTitle,
        flightDate: f.flightDate,
        status: f.status,
        timeOnAirSec: f.timeOnAirSec,
        maxRangeM: f.maxRangeM === null ? null : Number(f.maxRangeM),
        droppingResult: f.droppingResult,
        componentSnapshotJson: f.componentSnapshotJson,
      })),
      recentNotes: noteRows.slice(0, 5).map((n) => ({
        id: n.id,
        title: n.title,
        status: n.status,
        version: n.version,
        divisionName: divMap.get(n.divisionId) ?? '-',
        lastEditorName: userMap.get(n.lastEditedBy) ?? '-',
        updatedAt: n.updatedAt.toISOString(),
      })),
      reviewQueue: reviewRows.map((n) => ({
        id: n.id,
        title: n.title,
        status: n.status,
        version: n.version,
        divisionName: divMap.get(n.divisionId) ?? '-',
        lastEditorName: userMap.get(n.lastEditedBy) ?? '-',
        updatedAt: n.updatedAt.toISOString(),
      })),
    });
  });

  return router;
}
