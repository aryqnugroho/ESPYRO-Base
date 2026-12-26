import { afterEach, describe, expect, it } from 'vitest';
import { addFleet, CHECKED, createTestApp, loginAsLeader } from './testHelper.js';

describe('Performance, concurrency, and security integrity hardening', () => {
  const cleanups: (() => Promise<void>)[] = [];

  afterEach(async () => {
    while (cleanups.length > 0) {
      await cleanups.pop()?.();
    }
  });

  it('prevents double battery cycle increments under concurrent flight completion', async () => {
    const { app, db, client } = await createTestApp();
    cleanups.push(() => client.close());
    const token = await loginAsLeader(app);
    const { airframeId, batteryId } = await addFleet(db, 'FW');

    const preRes = await app.request('/api/v1/flights/preflight', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({
        airframeId,
        batteryId,
        missionTitle: 'Race Test',
        flightDate: '2026-12-25',
        voltagePreTakeoff: 25.1,
        preflightChecklist: CHECKED,
      }),
    });
    expect(preRes.status).toBe(201);
    const { flight } = (await preRes.json()) as { flight: { id: string } };

    const completeBody = JSON.stringify({
      voltagePostLanding: 22.1,
      timeOnAirSec: 600,
      droppingResult: 'NONE',
      dataSource: 'MANUAL',
    });
    const [r1, r2] = await Promise.all([
      app.request(`/api/v1/flights/${flight.id}/complete`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: completeBody,
      }),
      app.request(`/api/v1/flights/${flight.id}/complete`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: completeBody,
      }),
    ]);
    expect(r1.status).toBe(200);
    expect(r2.status).toBe(200);

    const batRes = await app.request(`/api/v1/batteries/${batteryId}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const batBody = (await batRes.json()) as { battery: { totalCycles: number }; timeline: unknown[] };
    expect(batBody.battery.totalCycles).toBe(1);
    expect(batBody.timeline).toHaveLength(1);
  });

  it('omits contentJson from GET /notes list and rejects stale version updates with 409', async () => {
    const { app, db, client } = await createTestApp();
    cleanups.push(() => client.close());
    const token = await loginAsLeader(app);
    const { divisionId } = await addFleet(db, 'LELA');

    const createRes = await app.request('/api/v1/notes', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({
        title: 'Heavy Note Body',
        divisionId,
        contentJson: [{ type: 'paragraph', content: 'Large payload omitted from list' }],
      }),
    });
    expect(createRes.status).toBe(201);
    const { note } = (await createRes.json()) as { note: { id: string; version: number } };

    const listRes = await app.request('/api/v1/notes?search=Heavy', {
      headers: { Authorization: `Bearer ${token}` },
    });
    const listBody = (await listRes.json()) as { items: Record<string, unknown>[] };
    const matched = listBody.items.find((n) => n.id === note.id);
    expect(matched).toBeDefined();
    expect('contentJson' in matched!).toBe(false);

    const [p1, p2] = await Promise.all([
      app.request(`/api/v1/notes/${note.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ version: note.version, title: 'Edit A' }),
      }),
      app.request(`/api/v1/notes/${note.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ version: note.version, title: 'Edit B' }),
      }),
    ]);
    const statuses = [p1.status, p2.status].sort();
    expect(statuses).toEqual([200, 409]);
  });

  it('rejects oversized upload chunks and serves unsafe MIME types with nosniff + attachment', async () => {
    const { app, client } = await createTestApp();
    cleanups.push(() => client.close());
    const token = await loginAsLeader(app);

    const chunkSize = 1024 * 1024;
    const svgBytes = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>');

    const initRes = await app.request('/api/v1/uploads/init', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({
        purpose: 'NOTE_ATTACHMENT',
        fileName: 'xss.svg',
        mimeType: 'image/svg+xml',
        totalSizeBytes: svgBytes.length,
        chunkSizeBytes: chunkSize,
      }),
    });
    expect(initRes.status).toBe(201);
    const { uploadId } = (await initRes.json()) as { uploadId: string };

    const oversizeRes = await app.request(`/api/v1/uploads/${uploadId}/chunk/0`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/octet-stream', Authorization: `Bearer ${token}` },
      body: new Uint8Array(chunkSize + 2048),
    });
    expect(oversizeRes.status).toBe(413);

    const okChunk = await app.request(`/api/v1/uploads/${uploadId}/chunk/0`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/octet-stream', Authorization: `Bearer ${token}` },
      body: svgBytes,
    });
    expect(okChunk.status).toBe(200);

    const doneRes = await app.request(`/api/v1/uploads/${uploadId}/complete`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({}),
    });
    expect(doneRes.status).toBe(200);
    const { url } = (await doneRes.json()) as { url: string };

    const getRes = await app.request(url, { headers: { Authorization: `Bearer ${token}` } });
    expect(getRes.status).toBe(200);
    expect(getRes.headers.get('x-content-type-options')).toBe('nosniff');
    expect(getRes.headers.get('content-disposition')).toBe('attachment');
    expect(getRes.headers.get('content-type')).toBe('application/octet-stream');
  });

  it('handles rapid concurrent reference read toggles without 500 errors', async () => {
    const { app, client } = await createTestApp();
    cleanups.push(() => client.close());
    const token = await loginAsLeader(app);

    const refsRes = await app.request('/api/v1/references', {
      headers: { Authorization: `Bearer ${token}` },
    });
    const { items } = (await refsRes.json()) as { items: { id: string }[] };
    const refId = items[0]!.id;

    const results = await Promise.all([
      app.request(`/api/v1/references/${refId}/toggle-read`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      }),
      app.request(`/api/v1/references/${refId}/toggle-read`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      }),
    ]);
    expect(results.every((r) => r.status === 200)).toBe(true);
  });
});
