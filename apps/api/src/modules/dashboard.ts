import { and, asc, desc, eq, inArray, isNull, sql } from 'drizzle-orm';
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

    const flightSummaryCols = {
      id: flightLogs.id,
      flightCode: flightLogs.flightCode,
      missionTitle: flightLogs.missionTitle,
      flightDate: flightLogs.flightDate,
      status: flightLogs.status,
      timeOnAirSec: flightLogs.timeOnAirSec,
      maxRangeM: flightLogs.maxRangeM,
      droppingResult: flightLogs.droppingResult,
      componentSnapshotJson: flightLogs.componentSnapshotJson,
    };

    const noteSummaryCols = {
      id: researchNotes.id,
      title: researchNotes.title,
      status: researchNotes.status,
      version: researchNotes.version,
      divisionId: researchNotes.divisionId,
      lastEditedBy: researchNotes.lastEditedBy,
      updatedAt: researchNotes.updatedAt,
    };

    const [
      flightAggRows,
      recentFlightRows,
      activeFlightRows,
      verifiedAggRows,
      recentNoteRows,
      batteryRows,
      divRows,
      userRows,
      reviewRows,
    ] = await Promise.all([
      db
        .select({
          totalFlights: sql<number>`count(*)::int`,
          cumulativeTimeOnAirSec: sql<number>`coalesce(sum(${flightLogs.timeOnAirSec}), 0)::int`,
          maxRangeM: sql<number>`coalesce(max(${flightLogs.maxRangeM}), 0)::float`,
        })
        .from(flightLogs)
        .where(and(...flightConditions, eq(flightLogs.status, 'COMPLETED'))),
      db
        .select(flightSummaryCols)
        .from(flightLogs)
        .where(and(...flightConditions))
        .orderBy(desc(flightLogs.createdAt))
        .limit(5),
      db
        .select(flightSummaryCols)
        .from(flightLogs)
        .where(and(...flightConditions, eq(flightLogs.status, 'IN_FLIGHT')))
        .orderBy(desc(flightLogs.createdAt)),
      db
        .select({ count: sql<number>`count(*)::int` })
        .from(researchNotes)
        .where(and(...noteConditions, eq(researchNotes.status, 'VERIFIED'))),
      db
        .select(noteSummaryCols)
        .from(researchNotes)
        .where(and(...noteConditions))
        .orderBy(desc(researchNotes.updatedAt))
        .limit(5),
      db.select().from(batteries).where(isNull(batteries.archivedAt)).orderBy(asc(batteries.packCode)),
      db.select().from(divisions),
      db.select({ id: users.id, fullName: users.fullName }).from(users),
      authUser.role !== 'MEMBER'
        ? db
            .select(noteSummaryCols)
            .from(researchNotes)
            .where(and(...reviewConditions))
            .orderBy(desc(researchNotes.updatedAt))
        : Promise.resolve([]),
    ]);

    const divMap = new Map(divRows.map((d) => [d.id, d.name]));
    const userMap = new Map(userRows.map((u) => [u.id, u.fullName]));

    const agg = flightAggRows[0];
    const totalFlights = Number(agg?.totalFlights ?? 0);
    const cumulativeTimeOnAirSec = Number(agg?.cumulativeTimeOnAirSec ?? 0);
    const maxRangeM = Number(agg?.maxRangeM ?? 0);
    const verifiedNotesCount = Number(verifiedAggRows[0]?.count ?? 0);

    // Ensure every active IN_FLIGHT session stays visible even if >5 newer flights exist.
    const seenFlightIds = new Set<string>();
    const combinedFlights = [...recentFlightRows, ...activeFlightRows].filter((f) => {
      if (seenFlightIds.has(f.id)) return false;
      seenFlightIds.add(f.id);
      return true;
    });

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
      recentFlights: combinedFlights.map((f) => ({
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
      recentNotes: recentNoteRows.map((n) => ({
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
