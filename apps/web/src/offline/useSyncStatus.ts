import { useCallback, useEffect, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { liveQuery } from 'dexie';
import type { SyncState } from '../components/ui/StatusStrip';
import { flushOutbox, getPendingOutboxCount } from './syncEngine';

export function useSyncStatus() {
  const qc = useQueryClient();
  const [online, setOnline] = useState(() => (typeof navigator === 'undefined' ? true : navigator.onLine));
  const [syncing, setSyncing] = useState(false);
  const syncingRef = useRef(false);
  const [pendingCount, setPendingCount] = useState(0);

  const syncNow = useCallback(async () => {
    if (syncingRef.current) return;
    syncingRef.current = true;
    setSyncing(true);
    try {
      const ping = await fetch('/api/v1/health');
      const isUp = ping.ok;
      setOnline(isUp);
      if (isUp) {
        const { syncedCount } = await flushOutbox();
        if (syncedCount > 0) {
          qc.invalidateQueries();
        }
      }
    } catch {
      setOnline(false);
    } finally {
      syncingRef.current = false;
      setSyncing(false);
    }
  }, [qc]);

  // Counts a draft the moment it is queued, also while offline
  useEffect(() => {
    const sub = liveQuery(() => getPendingOutboxCount()).subscribe({ next: setPendingCount, error: () => setPendingCount(0) });
    return () => sub.unsubscribe();
  }, []);

  useEffect(() => {
    const onOnline = () => {
      setOnline(true);
      void syncNow();
    };
    const onOffline = () => setOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);

    const interval = window.setInterval(() => {
      if (document.hidden || !navigator.onLine) return;
      void fetch('/api/v1/health')
        .then((r) => setOnline(r.ok))
        .catch(() => setOnline(false));
    }, 30_000);

    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      window.clearInterval(interval);
    };
  }, [syncNow]);

  const state: SyncState = syncing ? 'syncing' : online ? 'online' : 'offline';
  return { state, online, pendingCount, syncNow };
}
