import { useCallback, useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import type { SyncState } from '../components/ui/StatusStrip';
import { flushOutbox, getPendingOutboxCount } from './syncEngine';

export function useSyncStatus() {
  const qc = useQueryClient();
  const [online, setOnline] = useState(() => (typeof navigator === 'undefined' ? true : navigator.onLine));
  const [syncing, setSyncing] = useState(false);
  const [pendingCount, setPendingCount] = useState(0);

  const refreshPending = useCallback(async () => {
    const count = await getPendingOutboxCount().catch(() => 0);
    setPendingCount(count);
  }, []);

  const syncNow = useCallback(async () => {
    if (syncing) return;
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
      await refreshPending();
      setSyncing(false);
    }
  }, [qc, refreshPending, syncing]);

  useEffect(() => {
    void refreshPending();
    const onOnline = () => {
      setOnline(true);
      void syncNow();
    };
    const onOffline = () => setOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);

    const interval = window.setInterval(() => {
      void refreshPending();
      if (navigator.onLine) {
        void fetch('/api/v1/health')
          .then((r) => setOnline(r.ok))
          .catch(() => setOnline(false));
      }
    }, 30_000);

    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      window.clearInterval(interval);
    };
  }, [refreshPending, syncNow]);

  const state: SyncState = syncing ? 'syncing' : online ? 'online' : 'offline';
  return { state, online, pendingCount, syncNow, refreshPending };
}
