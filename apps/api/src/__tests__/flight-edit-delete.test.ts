import { eq } from 'drizzle-orm';
import { beforeEach, describe, expect, it } from 'vitest';
import type { AppDatabase } from '../db/client.js';
import { airframes, batteries, batteryLogs } from '../db/schema.js';
import { addFleet, CHECKED, createTestApp, loginAsLeader, registerMember } from './testHelper.js';

describe('Editing and deleting a flight keeps cycles and air time right', () => {
  let app: Awaited<ReturnType<typeof createTestApp>>['app'];
  let db: AppDatabase;
  let leader: string;
  let fw: Awaited<ReturnType<typeof addFleet>>;
  let lela: Awaited<ReturnType<typeof addFleet>>;

  async function call(token: string, method: string, path: string, body?: unknown) {
    const res = await app.request(`/api/v1${path}`, {
      method,
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    return { status: res.status, body: (await res.json()) as any };
  }
  const start = async () =>
    (
      await call(leader, 'POST', '/flights/preflight', {
        airframeId: fw.airframeId,
        batteryId: fw.batteryId,
        missionTitle: 'Uji',
        flightDate: '2026-12-26',
        voltagePreTakeoff: 24,
        preflightChecklist: CHECKED,
      })
    ).body.flight.id as string;
  const pack = async (id: string) => (await db.select().from(batteries).where(eq(batteries.id, id)))[0]!;
  const seconds = async (id: string) =>
    (await db.select().from(airframes).where(eq(airframes.id, id)))[0]!.totalFlightSeconds;

  beforeEach(async () => {
    ({ app, db } = await createTestApp());
    leader = await loginAsLeader(app);
    fw = await addFleet(db, 'FW');
    lela = await addFleet(db, 'LELA');
  });

  it('moves the cycle and air time when the pack, airframe or duration is corrected', async () => {
    const id = await start();
    await call(leader, 'POST', `/flights/${id}/complete`, { timeOnAirSec: 600 });
    const { status, body } = await call(leader, 'PATCH', `/flights/${id}`, {
      flightDate: '2026-10-18',
      airframeId: lela.airframeId,
      batteryId: lela.batteryId,
      timeOnAirSec: 500,
    });
    expect(status).toBe(200);
    expect(body.flight).toMatchObject({
      flightDate: '2026-10-18',
      divisionId: lela.divisionId,
      componentSnapshotJson: { airframeRegCode: 'TEST-LELA', batteryCode: 'TEST-BAT-LELA' },
    });
    expect([(await pack(fw.batteryId)).totalCycles, (await pack(lela.batteryId)).totalCycles]).toEqual([0, 1]);
    expect([await seconds(fw.airframeId), await seconds(lela.airframeId)]).toEqual([0, 500]);
    // Saving other fields leaves the totals alone.
    await call(leader, 'PATCH', `/flights/${id}`, { flightNotes: 'angin' });
    expect(await seconds(lela.airframeId)).toBe(500);
  });

  it('keeps the usage of a real flight and takes it back for a test flight', async () => {
    const [real, test] = [await start(), await start()];
    for (const id of [real, test]) await call(leader, 'POST', `/flights/${id}/complete`, { timeOnAirSec: 60 });
    expect((await call(leader, 'DELETE', `/flights/${real}`)).status).toBe(200);
    expect([(await pack(fw.batteryId)).totalCycles, await seconds(fw.airframeId)]).toEqual([2, 120]);
    expect((await call(leader, 'DELETE', `/flights/${test}?undoUsage=true`)).status).toBe(200);
    expect([(await pack(fw.batteryId)).totalCycles, await seconds(fw.airframeId)]).toEqual([1, 60]);
    expect(await db.select().from(batteryLogs)).toHaveLength(1);
    expect((await call(leader, 'DELETE', `/flights/${test}?undoUsage=true`)).status).toBe(404);
    expect((await pack(fw.batteryId)).totalCycles).toBe(1);
  });

  it('frees the pack of an open session, and moves it on a pack change', async () => {
    const id = await start();
    await call(leader, 'PATCH', `/flights/${id}`, { batteryId: lela.batteryId });
    expect([(await pack(fw.batteryId)).chargeState, (await pack(lela.batteryId)).chargeState]).toEqual(['CHARGED', 'IN_FLIGHT']);
    await call(leader, 'DELETE', `/flights/${id}`);
    expect(await pack(lela.batteryId)).toMatchObject({ chargeState: 'CHARGED', totalCycles: 0 });
  });

  it('lets other members fill in results but not change what flew', async () => {
    const id = await start();
    const { accessToken } = await registerMember(app, leader);
    expect((await call(accessToken, 'PATCH', `/flights/${id}`, { batteryId: lela.batteryId })).status).toBe(403);
    expect((await call(accessToken, 'PATCH', `/flights/${id}`, { flightNotes: 'ok' })).status).toBe(200);
    expect((await call(accessToken, 'DELETE', `/flights/${id}`)).status).toBe(403);
  });
});
