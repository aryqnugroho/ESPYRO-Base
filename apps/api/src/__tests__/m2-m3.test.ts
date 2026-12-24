import { randomUUID } from 'node:crypto';
import { eq } from 'drizzle-orm';
import { beforeEach, describe, expect, it } from 'vitest';
import type { createApp } from '../app.js';
import type { AppDatabase } from '../db/client.js';
import { batteries } from '../db/schema.js';
import { createTestApp, loginAsLeader, registerMember } from './testHelper.js';

describe('M2 Settings & M3 Batteries (Scheme A)', () => {
  let app: ReturnType<typeof createApp>;
  let db: AppDatabase;
  let leaderToken: string;
  let memberToken: string;

  beforeEach(async () => {
    ({ app, db } = await createTestApp());
    leaderToken = await loginAsLeader(app);
    const member = await registerMember(app, leaderToken);
    memberToken = member.accessToken;
  });

  it('M2: enforces Leader-only CRUD on settings and excludes archived airframes', async () => {
    // Member forbidden on writes
    const forbidden = await app.request('/api/v1/settings/divisions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${memberToken}` },
      body: JSON.stringify({ name: 'VTOL', code: 'VTOL' }),
    });
    expect(forbidden.status).toBe(403);

    // Leader creates division, motor, propeller, airframe
    const divRes = await app.request('/api/v1/settings/divisions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${leaderToken}` },
      body: JSON.stringify({ name: 'VTOL', code: 'vtol', sortOrder: 4 }),
    });
    expect(divRes.status).toBe(201);
    const { item: div } = (await divRes.json()) as { item: { id: string; code: string } };
    expect(div.code).toBe('VTOL');

    const motorRes = await app.request('/api/v1/settings/motors', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${leaderToken}` },
      body: JSON.stringify({ name: 'Scorpion SII-3026 710KV', specsJson: { kv: 710 } }),
    });
    const { item: motor } = (await motorRes.json()) as { item: { id: string } };

    const propRes = await app.request('/api/v1/settings/propellers', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${leaderToken}` },
      body: JSON.stringify({ name: 'APC 14x7E', specsJson: { diameterIn: 14, pitchIn: 7 } }),
    });
    const { item: prop } = (await propRes.json()) as { item: { id: string } };

    const afRes = await app.request('/api/v1/settings/airframes', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${leaderToken}` },
      body: JSON.stringify({
        regCode: 'esp-vt-01',
        name: 'VTOL Prototype',
        divisionId: div.id,
        defaultMotorId: motor.id,
        defaultPropellerId: prop.id,
      }),
    });
    expect(afRes.status).toBe(201);
    const { item: af } = (await afRes.json()) as { item: { id: string; regCode: string } };
    expect(af.regCode).toBe('ESP-VT-01');

    // Soft-archive excludes from listing & bootstrap
    const delRes = await app.request(`/api/v1/settings/airframes/${af.id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${leaderToken}` },
    });
    expect(delRes.status).toBe(200);

    const listRes = await app.request('/api/v1/settings/airframes', {
      headers: { Authorization: `Bearer ${memberToken}` },
    });
    const { items: afList } = (await listRes.json()) as { items: { id: string }[] };
    expect(afList.some((x) => x.id === af.id)).toBe(false);

    const bootRes = await app.request('/api/v1/sync/bootstrap', {
      headers: { Authorization: `Bearer ${memberToken}` },
    });
    const boot = (await bootRes.json()) as { airframes: { id: string }[] };
    expect(boot.airframes.some((x) => x.id === af.id)).toBe(false);
  });

  it('M3: enforces Scheme A cycle accounting, idempotency, FLIGHT_USAGE guard, and 72h overdue alerts', async () => {
    // Member cannot create battery pack
    const forbid = await app.request('/api/v1/batteries', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${memberToken}` },
      body: JSON.stringify({
        packCode: 'LIPO-TEST-99',
        chemistry: 'LI_PO',
        cellConfig: '6S1P',
        ratedCapacityMah: 4500,
      }),
    });
    expect(forbid.status).toBe(403);

    // Leader creates battery pack
    const createRes = await app.request('/api/v1/batteries', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${leaderToken}` },
      body: JSON.stringify({
        packCode: 'liion-test-01',
        chemistry: 'LI_ION',
        cellConfig: '6s4p',
        ratedCapacityMah: 16000,
      }),
    });
    expect(createRes.status).toBe(201);
    const { battery: pack } = (await createRes.json()) as { battery: { id: string; totalCycles: number } };
    expect(pack.totalCycles).toBe(0);

    // Direct FLIGHT_USAGE rejected
    const badType = await app.request(`/api/v1/batteries/${pack.id}/logs`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${memberToken}` },
      body: JSON.stringify({ actionType: 'FLIGHT_USAGE' }),
    });
    expect(badType.status).toBe(400);

    // Standard CHARGE_FULL adds 0 cycles
    const chargeRes = await app.request(`/api/v1/batteries/${pack.id}/logs`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${memberToken}` },
      body: JSON.stringify({ actionType: 'CHARGE_FULL', voltageEnd: 25.1, rechargedMah: 8200, manualCycle: false }),
    });
    expect(chargeRes.status).toBe(201);
    const chargeBody = (await chargeRes.json()) as { battery: { chargeState: string; totalCycles: number } };
    expect(chargeBody.battery.chargeState).toBe('CHARGED');
    expect(chargeBody.battery.totalCycles).toBe(0);

    // Backdate CHARGED state > 72h -> overdue alert triggers
    await db
      .update(batteries)
      .set({ lastStateChangedAt: new Date(Date.now() - 75 * 3600 * 1000) })
      .where(eq(batteries.id, pack.id));
    const listRes = await app.request('/api/v1/batteries', {
      headers: { Authorization: `Bearer ${memberToken}` },
    });
    const listBody = (await listRes.json()) as { items: { id: string; storageOverdue: boolean }[] };
    expect(listBody.items.find((b) => b.id === pack.id)?.storageOverdue).toBe(true);

    // STORAGE_CHARGE with IR adds 0 cycles and clears overdue flag
    const storageRes = await app.request(`/api/v1/batteries/${pack.id}/logs`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${memberToken}` },
      body: JSON.stringify({
        actionType: 'STORAGE_CHARGE',
        voltageEnd: 22.8,
        irMohm: [4.2, 4.5, 4.3, 4.4, 4.1, 4.6],
        manualCycle: false,
      }),
    });
    const storageBody = (await storageRes.json()) as {
      battery: { chargeState: string; totalCycles: number; storageOverdue: boolean; avgIrMohm: number };
    };
    expect(storageBody.battery.chargeState).toBe('STORAGE');
    expect(storageBody.battery.totalCycles).toBe(0);
    expect(storageBody.battery.storageOverdue).toBe(false);
    expect(storageBody.battery.avgIrMohm).toBeCloseTo(4.35, 1);

    // Manual bench cycle with idempotency clientUuid increments ONCE even on retry
    const uuid = randomUUID();
    const bench1 = await app.request(`/api/v1/batteries/${pack.id}/logs`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${memberToken}` },
      body: JSON.stringify({ clientUuid: uuid, actionType: 'DISCHARGE_BENCH', manualCycle: true, voltageEnd: 19.5 }),
    });
    expect(bench1.status).toBe(201);
    const bench1Body = (await bench1.json()) as { battery: { totalCycles: number; chargeState: string } };
    expect(bench1Body.battery.totalCycles).toBe(1);
    expect(bench1Body.battery.chargeState).toBe('NEEDS_CHARGE');

    const bench2 = await app.request(`/api/v1/batteries/${pack.id}/logs`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${memberToken}` },
      body: JSON.stringify({ clientUuid: uuid, actionType: 'DISCHARGE_BENCH', manualCycle: true, voltageEnd: 19.5 }),
    });
    expect(bench2.status).toBe(200);
    const bench2Body = (await bench2.json()) as { idempotent: boolean; battery: { totalCycles: number } };
    expect(bench2Body.idempotent).toBe(true);
    expect(bench2Body.battery.totalCycles).toBe(1);

    // Detail endpoint includes timeline & IR trend
    const detailRes = await app.request(`/api/v1/batteries/${pack.id}`, {
      headers: { Authorization: `Bearer ${memberToken}` },
    });
    const detail = (await detailRes.json()) as { timeline: unknown[]; irTrend: unknown[] };
    expect(detail.timeline.length).toBe(3);
    expect(detail.irTrend.length).toBe(3);
  });
});
