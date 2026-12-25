import { RefreshCw } from 'lucide-react';

export type SyncState = 'online' | 'offline' | 'syncing';

export interface StatusStripProps {
  state: SyncState;
  pendingCount?: number;
  onSync?: () => void;
}

// Stays hidden when online & synced to keep the operations workspace calm and uncluttered.
export function StatusStrip({ state, pendingCount = 0, onSync }: StatusStripProps) {
  if (state === 'online' && pendingCount === 0) return null;

  const label =
    state === 'syncing'
      ? 'SYNCING...'
      : state === 'offline'
        ? `OFFLINE · ${pendingCount} DRAFT PENDING`
        : `${pendingCount} DRAFT PENDING`;

  const dotClass = state === 'syncing' ? 'bg-navy' : 'bg-warn';

  return (
    <div
      role="status"
      aria-live="polite"
      className="flex min-h-11 w-full items-center justify-between gap-2 bg-haze px-4 text-xs font-semibold text-hangar tabular-nums sm:px-6"
    >
      <div className="flex min-w-0 items-center gap-2">
        <span className={`h-2 w-2 shrink-0 rounded-full ${dotClass}`} aria-hidden="true" />
        <span className="truncate">{label}</span>
      </div>
      {onSync && (
        <button
          type="button"
          onClick={onSync}
          disabled={state === 'syncing'}
          className="inline-flex min-h-11 shrink-0 items-center gap-1.5 px-2 font-semibold whitespace-nowrap text-hangar underline-offset-4 hover:underline disabled:opacity-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 shrink-0 ${state === 'syncing' ? 'animate-spin' : ''}`} strokeWidth={1.5} aria-hidden="true" />
          <span>Sync</span>
        </button>
      )}
    </div>
  );
}
