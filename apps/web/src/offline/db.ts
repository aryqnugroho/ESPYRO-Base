import Dexie, { type Table } from 'dexie';

export type OutboxMutationType = 'pre_flight' | 'flight_log_complete' | 'battery_log' | 'note_draft';
export type OutboxStatus = 'pending_sync' | 'synced' | 'failed';

export interface KvRecord {
  key: string;
  value: unknown;
  updatedAt: string;
}

export interface OutboxEntry {
  id: string;
  type: OutboxMutationType;
  endpoint: string;
  method: 'POST' | 'PATCH';
  payload: Record<string, unknown>;
  dependsOnLocalId?: string;
  status: OutboxStatus;
  errorMessage?: string;
  createdAt: string;
}

export class EspyroOfflineDB extends Dexie {
  kv!: Table<KvRecord, string>;
  outbox!: Table<OutboxEntry, string>;

  constructor(name = 'espyro_base_offline') {
    super(name);
    this.version(1).stores({
      kv: 'key',
      outbox: 'id, status, type, createdAt',
    });
  }
}

export function createOfflineDb(name?: string) {
  return new EspyroOfflineDB(name);
}

export const offlineDb = new EspyroOfflineDB();
