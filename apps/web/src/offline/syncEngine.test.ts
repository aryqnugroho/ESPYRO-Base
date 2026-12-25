import 'fake-indexeddb/auto';
import { describe, expect, it, vi } from 'vitest';
import { createOfflineDb } from './db';
import {
  enqueueOutbox,
  flushOutbox,
  getPendingOutboxCount,
  readBootstrapCache,
  saveBootstrapCache,
} from './syncEngine';

describe('Dexie offline read cache & idempotent outbox sync', () => {
  it('caches and reads bootstrap payload offline', async () => {
    const db = createOfflineDb(`espyro-test-boot-${Math.random()}`);
    await saveBootstrapCache({ divisions: [{ id: 'd1', name: 'LELA' }] }, db);
    const cached = await readBootstrapCache<{ divisions: { id: string; name: string }[] }>(db);
    expect(cached?.divisions[0]?.name).toBe('LELA');
  });

  it('flushes FIFO outbox with dependent flight ID substitution and avoids duplicates', async () => {
    const db = createOfflineDb(`espyro-test-outbox-${Math.random()}`);
    const pre = await enqueueOutbox(
      {
        type: 'pre_flight',
        endpoint: '/flights/preflight',
        method: 'POST',
        payload: { missionTitle: 'Offline Flight' },
      },
      db,
    );
    await enqueueOutbox(
      {
        type: 'flight_log_complete',
        endpoint: '/flights/__LOCAL_FLIGHT_ID__/complete',
        method: 'POST',
        dependsOnLocalId: pre.id,
        payload: { droppingResult: 'NONE', timeOnAirSec: 900 },
      },
      db,
    );
    await enqueueOutbox(
      {
        type: 'battery_log',
        endpoint: '/batteries/bat-1/logs',
        method: 'POST',
        payload: { actionType: 'CHARGE_FULL', manualCycle: false },
      },
      db,
    );

    expect(await getPendingOutboxCount(db)).toBe(3);

    const calls: string[] = [];
    const sender = vi.fn(async (endpoint: string) => {
      calls.push(endpoint);
      if (endpoint === '/flights/preflight') {
        return { ok: true, flight: { id: 'server-flight-42' } };
      }
      return { ok: true };
    });

    const first = await flushOutbox(sender, db);
    expect(first).toEqual({ syncedCount: 3, failedCount: 0 });
    expect(calls).toEqual([
      '/flights/preflight',
      '/flights/server-flight-42/complete',
      '/batteries/bat-1/logs',
    ]);
    expect(await getPendingOutboxCount(db)).toBe(0);

    // Re-flushing sends 0 duplicate requests
    const second = await flushOutbox(sender, db);
    expect(second).toEqual({ syncedCount: 0, failedCount: 0 });
    expect(sender).toHaveBeenCalledTimes(3);
  });

  it('deduplicates concurrent flushOutbox calls on the same database', async () => {
    const db = createOfflineDb(`espyro-test-lock-${Math.random()}`);
    await enqueueOutbox(
      {
        type: 'battery_log',
        endpoint: '/batteries/bat-1/logs',
        method: 'POST',
        payload: { actionType: 'CHARGE_FULL', manualCycle: false },
      },
      db,
    );

    const sender = vi.fn(async () => {
      await new Promise((r) => setTimeout(r, 25));
      return { ok: true };
    });

    const [a, b] = await Promise.all([flushOutbox(sender, db), flushOutbox(sender, db)]);
    expect(a).toEqual({ syncedCount: 1, failedCount: 0 });
    expect(b).toEqual({ syncedCount: 1, failedCount: 0 });
    expect(sender).toHaveBeenCalledTimes(1);
  });
});
