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

  const toneClass = state === 'offline' ? 'border-[#f4cfa0] bg-[#fef3e6] text-[#9a3d0a]' : 'border-chart bg-strip text-hangar';
  const dotClass = state === 'syncing' ? 'bg-navy' : 'bg-[#9a3d0a]';

  return (
    <div
      role="status"
      aria-live="polite"
      className={`sticky top-0 z-40 flex min-h-9 w-full items-center justify-between gap-2 border-b px-4 py-1 font-mono text-xs font-medium tracking-[0.08em] uppercase tabular-nums ${toneClass}`}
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
          className="inline-flex h-7 shrink-0 items-center gap-1.5 rounded-[2px] border border-chart bg-surface px-2.5 font-mono text-xs font-medium whitespace-nowrap text-navy hover:border-navy disabled:opacity-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 shrink-0 ${state === 'syncing' ? 'animate-spin' : ''}`} strokeWidth={1.5} aria-hidden="true" />
          <span>Sync</span>
        </button>
      )}
    </div>
  );
}
