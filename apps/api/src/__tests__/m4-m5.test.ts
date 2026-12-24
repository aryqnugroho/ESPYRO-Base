import { randomUUID } from 'node:crypto';
import { beforeEach, describe, expect, it } from 'vitest';
import type { createApp } from '../app.js';
import { createTestApp, loginAsLeader, registerMember } from './testHelper.js';

describe('M4 Flights/Uploads & M5 Knowledge Base', () => {
  let app: ReturnType<typeof createApp>;
  let leaderToken: string;
  let memberToken: string;
  let divisionId: string;
  let airframeId: string;
  let batteryId: string;
  let refCategoryId: string;

  beforeEach(async () => {
    ({ app } = await createTestApp());
    leaderToken = await loginAsLeader(app);
    const member = await registerMember(app, leaderToken);
    memberToken = member.accessToken;

    const bootRes = await app.request('/api/v1/sync/bootstrap', {
      headers: { Authorization: `Bearer ${leaderToken}` },
    });
    const boot = (await bootRes.json()) as {
      divisions: { id: string }[];
      airframes: { id: string }[];
      batteries: { id: string; totalCycles: number }[];
      referenceCategories: { id: string }[];
    };
    divisionId = boot.divisions[0]!.id;
    airframeId = boot.airframes[0]!.id;
    batteryId = boot.batteries[0]!.id;
    refCategoryId = boot.referenceCategories[0]!.id;
  });

  it('M4: supports chunked .tlog upload, immutable snapshots, manual override/dropping, and atomic cycle +1', async () => {
    const payload = Buffer.from('FAKE_MAVLINK_TLOG_STREAM_DATA_PAYLOAD');
    const chunkA = payload.subarray(0, 16);
    const chunkB = payload.subarray(16);

    // Force 2 chunks by setting minimum test chunk size via init -> 1 chunk if small, so verify single-call init/chunk/complete
    const initRes = await app.request('/api/v1/uploads/init', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${memberToken}` },
      body: JSON.stringify({
        purpose: 'FLIGHT_LOG',
        fileName: 'range_test.tlog',
        mimeType: 'application/octet-stream',
        totalSizeBytes: payload.length,
        chunkSizeBytes: 1024 * 1024,
      }),
    });
    expect(initRes.status).toBe(201);
    const { uploadId } = (await initRes.json()) as { uploadId: string };

    const putRes = await app.request(`/api/v1/uploads/${uploadId}/chunk/0`, {
      method: 'PUT',
      headers: { Authorization: `Bearer ${memberToken}` },
      body: Buffer.concat([chunkA, chunkB]),
    });
    expect(putRes.status).toBe(200);

    const compUploadRes = await app.request(`/api/v1/uploads/${uploadId}/complete`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${memberToken}` },
      body: JSON.stringify({ airframeCode: 'ESP-LL-26', flightCode: 'FL-2026-001', flightDate: '2026-12-24' }),
    });
    expect(compUploadRes.status).toBe(200);
    const uploaded = (await compUploadRes.json()) as {
      storageKey: string;
      dataSource: string;
      parsedMetrics: { power_consumed_mah: number; max_range_m: number };
      warnings: string[];
    };
    expect(uploaded.dataSource).toBe('TLOG_PARSED');
    expect(uploaded.parsedMetrics.power_consumed_mah).toBe(11420);
    expect(uploaded.warnings.some((w) => w.includes('.tlog'))).toBe(true);

    // Pre-Flight
    const preRes = await app.request('/api/v1/flights/preflight', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${memberToken}` },
      body: JSON.stringify({
        clientUuid: randomUUID(),
        airframeId,
        batteryId,
        missionTitle: 'Dropping Test #1',
        flightDate: '2026-12-24',
        voltagePreTakeoff: 24.82,
        preflightChecklist: [{ label: 'Control surface check', checked: true }],
      }),
    });
    expect(preRes.status).toBe(201);
    const { flight: preFlight } = (await preRes.json()) as {
      flight: { id: string; status: string; componentSnapshotJson: { batteryCode: string } };
    };
    expect(preFlight.status).toBe('IN_FLIGHT');
    expect(preFlight.componentSnapshotJson.batteryCode).toBeTruthy();

    // Battery must now be IN_FLIGHT
    const batMidRes = await app.request(`/api/v1/batteries/${batteryId}`, {
      headers: { Authorization: `Bearer ${memberToken}` },
    });
    const batMid = (await batMidRes.json()) as { battery: { chargeState: string; totalCycles: number } };
    expect(batMid.battery.chargeState).toBe('IN_FLIGHT');
    expect(batMid.battery.totalCycles).toBe(0);

    // Complete Flight with manual override mAh + manual droppingResult TEPAT
    const compRes = await app.request(`/api/v1/flights/${preFlight.id}/complete`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${memberToken}` },
      body: JSON.stringify({
        voltagePostLanding: 21.45,
        timeOnAirSec: 1840,
        totalDistanceM: 24350.5,
        maxRangeM: 6820.2,
        powerConsumedMah: 11850, // manual override vs charger reading
        droppingResult: 'TEPAT',
        droppingNotes: 'Deviasi ~0.4 m dari target',
        dataSource: 'TLOG_PARSED',
        manualOverrideFields: ['power_consumed_mah'],
        rawLogStorageKey: uploaded.storageKey,
        rawLogFilename: 'range_test.tlog',
        rawLogSizeBytes: payload.length,
        parserWarnings: uploaded.warnings,
      }),
    });
    expect(compRes.status).toBe(200);
    const compBody = (await compRes.json()) as {
      flight: { status: string; droppingResult: string; powerConsumedMah: number };
      battery: { totalCycles: number; chargeState: string };
    };
    expect(compBody.flight.status).toBe('COMPLETED');
    expect(compBody.flight.droppingResult).toBe('TEPAT');
    expect(compBody.flight.powerConsumedMah).toBe(11850);
    expect(compBody.battery.totalCycles).toBe(1);
    expect(compBody.battery.chargeState).toBe('NEEDS_CHARGE');

    // Retrying complete MUST be idempotent and NOT double-increment battery cycles
    const retryRes = await app.request(`/api/v1/flights/${preFlight.id}/complete`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${memberToken}` },
      body: JSON.stringify({ droppingResult: 'MELESET' }),
    });
    expect(retryRes.status).toBe(200);
    const retryBody = (await retryRes.json()) as { idempotent: boolean; battery: { totalCycles: number } };
    expect(retryBody.idempotent).toBe(true);
    expect(retryBody.battery.totalCycles).toBe(1);

    // Raw log download succeeds
    const dlRes = await app.request(`/api/v1/flights/${preFlight.id}/download-log`, {
      headers: { Authorization: `Bearer ${memberToken}` },
    });
    expect(dlRes.status).toBe(200);
    expect(Buffer.from(await dlRes.arrayBuffer()).equals(payload)).toBe(true);
  });

  it('M5: enforces note revisions/downgrade on VERIFIED edit, optimistic locking, restore, and reference reads', async () => {
    // Member creates Draft note
    const createRes = await app.request('/api/v1/notes', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${memberToken}` },
      body: JSON.stringify({
        title: 'Airspeed Calibration SOP',
        contentJson: [{ type: 'paragraph', content: 'Initial verified content' }],
        divisionId,
      }),
    });
    expect(createRes.status).toBe(201);
    const { note: draft } = (await createRes.json()) as { note: { id: string; status: string; version: number } };
    expect(draft.status).toBe('DRAFT');

    // Leader approves -> VERIFIED
    const verifyRes = await app.request(`/api/v1/notes/${draft.id}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${leaderToken}` },
      body: JSON.stringify({ status: 'VERIFIED', leaderReviewNote: 'Approved for season 2026' }),
    });
    expect(verifyRes.status).toBe(200);

    // Member edits VERIFIED note -> snapshots prior version + downgrades to NEEDS_REVIEW
    const editRes = await app.request(`/api/v1/notes/${draft.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${memberToken}` },
      body: JSON.stringify({
        version: 1,
        title: 'Airspeed Calibration SOP (Revised)',
        contentJson: [{ type: 'paragraph', content: 'Updated content by member' }],
      }),
    });
    expect(editRes.status).toBe(200);
    const editBody = (await editRes.json()) as { downgraded: boolean; note: { status: string; version: number } };
    expect(editBody.downgraded).toBe(true);
    expect(editBody.note.status).toBe('NEEDS_REVIEW');
    expect(editBody.note.version).toBe(2);

    // Stale version triggers 409 Conflict
    const conflictRes = await app.request(`/api/v1/notes/${draft.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${memberToken}` },
      body: JSON.stringify({ version: 1, title: 'Stale overwrite' }),
    });
    expect(conflictRes.status).toBe(409);

    // Revision snapshot exists & Leader restores it
    const revRes = await app.request(`/api/v1/notes/${draft.id}/revisions`, {
      headers: { Authorization: `Bearer ${leaderToken}` },
    });
    const { items: revisions } = (await revRes.json()) as { items: { id: string; title: string; previousStatus: string }[] };
    expect(revisions.length).toBe(1);
    expect(revisions[0]!.previousStatus).toBe('VERIFIED');
    expect(revisions[0]!.title).toBe('Airspeed Calibration SOP');

    const restoreRes = await app.request(`/api/v1/notes/${draft.id}/revisions/${revisions[0]!.id}/restore`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${leaderToken}` },
    });
    expect(restoreRes.status).toBe(200);
    const restoredBody = (await restoreRes.json()) as { note: { status: string; title: string; version: number } };
    expect(restoredBody.note.status).toBe('VERIFIED');
    expect(restoredBody.note.title).toBe('Airspeed Calibration SOP');
    expect(restoredBody.note.version).toBe(3);

    // NEEDS_REVIEW requires mandatory leaderReviewNote
    const badStatus = await app.request(`/api/v1/notes/${draft.id}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${leaderToken}` },
      body: JSON.stringify({ status: 'NEEDS_REVIEW' }),
    });
    expect(badStatus.status).toBe(400);

    // Curated Reference + per-user read toggle ("Sudah Dibaca")
    const refRes = await app.request('/api/v1/references', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${leaderToken}` },
      body: JSON.stringify({
        categoryId: refCategoryId,
        title: 'ArduPlane Tuning Guide',
        externalUrl: 'https://ardupilot.org/plane/docs/tuning.html',
        sourceName: 'ArduPilot Docs',
        internalNotes: 'Use AUTOTUNE on calm mornings.',
      }),
    });
    expect(refRes.status).toBe(201);
    const { item: ref } = (await refRes.json()) as { item: { id: string } };

    const toggle1 = await app.request(`/api/v1/references/${ref.id}/toggle-read`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${memberToken}` },
    });
    expect(((await toggle1.json()) as { isRead: boolean }).isRead).toBe(true);

    const leaderList = await app.request('/api/v1/references', {
      headers: { Authorization: `Bearer ${leaderToken}` },
    });
    const leaderRef = ((await leaderList.json()) as { items: { id: string; isRead: boolean }[] }).items.find((r) => r.id === ref.id);
    expect(leaderRef?.isRead).toBe(false);
  });
});
