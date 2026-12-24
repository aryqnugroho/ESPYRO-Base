import { randomUUID } from 'node:crypto';
import { eq } from 'drizzle-orm';
import { beforeEach, describe, expect, it } from 'vitest';
import type { createApp } from '../app.js';
import type { AppDatabase } from '../db/client.js';
import { batteries } from '../db/schema.js';
import { createTestApp, loginAsLeader, registerMember } from './testHelper.js';

describe('M6: Dashboard KPIs, Leader review queue, and offline idempotency', () => {
  let app: ReturnType<typeof createApp>;
  let db: AppDatabase;
  let leaderToken: string;
  let memberToken: string;
  let divisionId: string;
  let airframeId: string;
  let batteryId: string;

  beforeEach(async () => {
    ({ app, db } = await createTestApp());
    leaderToken = await loginAsLeader(app);
    const member = await registerMember(app, leaderToken);
    memberToken = member.accessToken;

    const boot = (await (
      await app.request('/api/v1/sync/bootstrap', { headers: { Authorization: `Bearer ${leaderToken}` } })
    ).json()) as {
      divisions: { id: string }[];
      airframes: { id: string }[];
      batteries: { id: string }[];
    };
    divisionId = boot.divisions[0]!.id;
    airframeId = boot.airframes[0]!.id;
    batteryId = boot.batteries[0]!.id;
  });

  it('computes live KPIs, battery alerts, and restricts reviewQueue strictly to Leader', async () => {
    // Replayed offline pre-flight with same clientUuid creates exactly ONE flight
    const preUuid = randomUUID();
    const pre1 = await app.request('/api/v1/flights/preflight', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${memberToken}` },
      body: JSON.stringify({
        clientUuid: preUuid,
        airframeId,
        batteryId,
        missionTitle: 'Offline Endurance Test',
        flightDate: '2026-12-24',
        voltagePreTakeoff: 25.0,
      }),
    });
    const pre1Body = (await pre1.json()) as { flight: { id: string } };
    const pre2 = await app.request('/api/v1/flights/preflight', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${memberToken}` },
      body: JSON.stringify({
        clientUuid: preUuid,
        airframeId,
        batteryId,
        missionTitle: 'Offline Endurance Test',
        flightDate: '2026-12-24',
        voltagePreTakeoff: 25.0,
      }),
    });
    const pre2Body = (await pre2.json()) as { idempotent: boolean; flight: { id: string } };
    expect(pre2Body.idempotent).toBe(true);
    expect(pre2Body.flight.id).toBe(pre1Body.flight.id);

    // Complete flight twice -> battery cycle increments strictly once (1)
    for (let i = 0; i < 2; i++) {
      await app.request(`/api/v1/flights/${pre1Body.flight.id}/complete`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${memberToken}` },
        body: JSON.stringify({ timeOnAirSec: 1200, maxRangeM: 4500, droppingResult: 'NONE' }),
      });
    }

    const batRes = await app.request(`/api/v1/batteries/${batteryId}`, {
      headers: { Authorization: `Bearer ${memberToken}` },
    });
    expect(((await batRes.json()) as { battery: { totalCycles: number } }).battery.totalCycles).toBe(1);

    // Create 1 draft note (in Leader review queue) + 1 verified note
    await app.request('/api/v1/notes', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${memberToken}` },
      body: JSON.stringify({ title: 'Pending Draft Note', contentJson: [], divisionId }),
    });
    const verifiedRes = await app.request('/api/v1/notes', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${leaderToken}` },
      body: JSON.stringify({ title: 'Verified SOP', contentJson: [], divisionId }),
    });
    const verifiedId = ((await verifiedRes.json()) as { note: { id: string } }).note.id;
    await app.request(`/api/v1/notes/${verifiedId}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${leaderToken}` },
      body: JSON.stringify({ status: 'VERIFIED' }),
    });

    // Make one battery CHARGED > 72h for alert verification
    await db
      .update(batteries)
      .set({ chargeState: 'CHARGED', lastStateChangedAt: new Date(Date.now() - 80 * 3600 * 1000) })
      .where(eq(batteries.id, batteryId));

    // Leader dashboard sees reviewQueue
    const leaderDash = (await (
      await app.request('/api/v1/dashboard', { headers: { Authorization: `Bearer ${leaderToken}` } })
    ).json()) as {
      kpis: { totalFlights: number; cumulativeTimeOnAirSec: number; maxRangeM: number; verifiedNotesCount: number };
      batteryAlerts: { storageOverdue: unknown[] };
      reviewQueue: { title: string }[];
    };
    expect(leaderDash.kpis.totalFlights).toBe(1);
    expect(leaderDash.kpis.cumulativeTimeOnAirSec).toBe(1200);
    expect(leaderDash.kpis.maxRangeM).toBe(4500);
    expect(leaderDash.kpis.verifiedNotesCount).toBe(1);
    expect(leaderDash.batteryAlerts.storageOverdue.length).toBe(1);
    expect(leaderDash.reviewQueue.some((n) => n.title === 'Pending Draft Note')).toBe(true);

    // Member dashboard MUST NOT expose reviewQueue
    const memberDash = (await (
      await app.request('/api/v1/dashboard', { headers: { Authorization: `Bearer ${memberToken}` } })
    ).json()) as { reviewQueue: unknown[] };
    expect(memberDash.reviewQueue).toEqual([]);
  });
});
