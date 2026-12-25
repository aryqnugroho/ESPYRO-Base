import type { CachedUserAttribution } from '@espyro/shared';
import { apiRequest } from '../lib/api';
import { offlineDb, type EspyroOfflineDB, type OutboxEntry, type OutboxMutationType } from './db';

const BOOTSTRAP_KEY = 'bootstrap';
const USER_KEY = 'current_user';

export function isNetworkFailure(err: unknown): boolean {
  if (typeof navigator !== 'undefined' && !navigator.onLine) return true;
  return err instanceof TypeError;
}

export async function saveBootstrapCache(data: unknown, db: EspyroOfflineDB = offlineDb) {
  await db.kv.put({ key: BOOTSTRAP_KEY, value: data, updatedAt: new Date().toISOString() });
}

export async function readBootstrapCache<T>(db: EspyroOfflineDB = offlineDb): Promise<T | null> {
  const row = await db.kv.get(BOOTSTRAP_KEY);
  return row ? (row.value as T) : null;
}

export async function saveUserAttributionCache(
  user: CachedUserAttribution | null,
  db: EspyroOfflineDB = offlineDb,
) {
  if (!user) {
    await db.kv.delete(USER_KEY);
    return;
  }
  await db.kv.put({ key: USER_KEY, value: user, updatedAt: new Date().toISOString() });
}

export async function readUserAttributionCache(db: EspyroOfflineDB = offlineDb): Promise<CachedUserAttribution | null> {
  const row = await db.kv.get(USER_KEY);
  return row ? (row.value as CachedUserAttribution) : null;
}

export async function enqueueOutbox(
  entry: {
    id?: string;
    type: OutboxMutationType;
    endpoint: string;
    method: 'POST' | 'PATCH';
    payload: Record<string, unknown>;
    dependsOnLocalId?: string;
  },
  db: EspyroOfflineDB = offlineDb,
): Promise<OutboxEntry> {
  const id = entry.id ?? crypto.randomUUID();
  const record: OutboxEntry = {
    id,
    type: entry.type,
    endpoint: entry.endpoint,
    method: entry.method,
    payload: { ...entry.payload, clientUuid: id },
    ...(entry.dependsOnLocalId ? { dependsOnLocalId: entry.dependsOnLocalId } : {}),
    status: 'pending_sync',
    createdAt: new Date().toISOString(),
  };
  await db.outbox.put(record);
  return record;
}

export async function getPendingOutboxCount(db: EspyroOfflineDB = offlineDb): Promise<number> {
  return db.outbox.where('status').anyOf('pending_sync', 'failed').count();
}

export type OutboxSender = (endpoint: string, method: 'POST' | 'PATCH', payload: Record<string, unknown>) => Promise<unknown>;

const defaultSender: OutboxSender = (endpoint, method, payload) =>
  apiRequest(endpoint, { method, body: JSON.stringify(payload) });

const activeFlushes = new WeakMap<EspyroOfflineDB, Promise<{ syncedCount: number; failedCount: number }>>();

export function flushOutbox(
  sender: OutboxSender = defaultSender,
  db: EspyroOfflineDB = offlineDb,
): Promise<{ syncedCount: number; failedCount: number }> {
  const existing = activeFlushes.get(db);
  if (existing) return existing;

  const run = (async () => {
    const pending = await db.outbox.where('status').anyOf('pending_sync', 'failed').sortBy('createdAt');
    const resolvedFlightIds = new Map<string, string>();
    const failedIds = new Set<string>();
    let syncedCount = 0;
    let failedCount = 0;

    for (const entry of pending) {
      if (entry.dependsOnLocalId && failedIds.has(entry.dependsOnLocalId)) {
        continue;
      }

      let endpoint = entry.endpoint;
      if (entry.dependsOnLocalId) {
        const serverFlightId = resolvedFlightIds.get(entry.dependsOnLocalId);
        if (!serverFlightId) {
          continue;
        }
        endpoint = endpoint.replace('__LOCAL_FLIGHT_ID__', serverFlightId);
      }

      try {
        const res = (await sender(endpoint, entry.method, entry.payload)) as { flight?: { id?: string } } | null;
        if (entry.type === 'pre_flight' && res?.flight?.id) {
          resolvedFlightIds.set(entry.id, res.flight.id);
        }
        await db.outbox.update(entry.id, { status: 'synced', errorMessage: undefined });
        syncedCount += 1;
      } catch (err) {
        failedIds.add(entry.id);
        failedCount += 1;
        await db.outbox.update(entry.id, {
          status: 'failed',
          errorMessage: err instanceof Error ? err.message : 'Sync failed',
        });
      }
    }

    return { syncedCount, failedCount };
  })().finally(() => {
    activeFlushes.delete(db);
  });

  activeFlushes.set(db, run);
  return run;
}
