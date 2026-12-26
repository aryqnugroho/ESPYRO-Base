import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { OLD_CHECKLIST_LABELS } from '../db/checklist.js';
import { preflightChecklistTemplates } from '../db/schema.js';
import { seedDatabase } from '../db/seed.js';
import { createLocalDiskStorage } from '../services/storage.js';
import { addFleet, createTestApp, loginAsLeader } from './testHelper.js';

describe('Pre-flight checklist', () => {
  it('refuses a session until every required item is checked', async () => {
    const { app, db } = await createTestApp();
    const { airframeId, batteryId } = await addFleet(db);
    const token = await loginAsLeader(app);
    const start = async (preflightChecklist: { label: string; checked: boolean; required?: boolean }[]) =>
      (
        await app.request('/api/v1/flights/preflight', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
          body: JSON.stringify({
            airframeId,
            batteryId,
            missionTitle: 'Gate',
            flightDate: '2026-12-26',
            voltagePreTakeoff: 24,
            preflightChecklist,
          }),
        })
      ).status;

    expect(await start([])).toBe(400);
    expect(await start([{ label: 'A', checked: true }, { label: 'B', checked: false }])).toBe(400);
    expect(await start([{ label: 'B', checked: false, required: false }])).toBe(400);
    expect(await start([{ label: 'A', checked: true }, { label: 'B', checked: false, required: false }])).toBe(201);
  });

  it('replaces the old placeholder list once and keeps items the Leader added', async () => {
    const { db } = await createTestApp();
    await db.delete(preflightChecklistTemplates);
    await db.insert(preflightChecklistTemplates).values([{ label: OLD_CHECKLIST_LABELS[0]! }, { label: 'Cek payung' }]);
    const storage = createLocalDiskStorage(join(mkdtempSync(join(tmpdir(), 'espyro-chk-')), 'storage'));
    await seedDatabase(db, storage, { leaderUsername: 'leader' });
    const first = await db.select().from(preflightChecklistTemplates);
    await seedDatabase(db, storage, { leaderUsername: 'leader' });

    const labels = first.map((c) => c.label);
    expect(labels).toContain('Cek payung');
    expect(labels).toContain('Reboot FC');
    expect(labels).not.toContain(OLD_CHECKLIST_LABELS[0]);
    expect(await db.select().from(preflightChecklistTemplates)).toHaveLength(first.length);
  });
});
