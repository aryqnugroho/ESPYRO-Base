import type { ReactNode } from 'react';
import { X } from 'lucide-react';
import { Star } from './AviationMotifs';
import { ToneMark } from './StatusChip';

export function Skeleton({ className = '' }: { className?: string }) {
  return <div aria-hidden="true" className={`skeleton-shimmer rounded-mark ${className}`} />;
}

export function EmptyState({
  title,
  description,
  action,
  icon,
}: {
  title: string;
  description: string;
  action?: ReactNode;
  icon?: ReactNode;
}) {
  return (
    <div className="panel flex flex-col items-center px-6 py-12 text-center">
      <span className="mb-4 grid size-14 place-items-center rounded-full bg-strip text-navy">
        {icon ?? <Star size={22} className="text-signal-edge" />}
      </span>
      <h3 className="font-display text-lg font-semibold tracking-[-0.015em] text-hangar">{title}</h3>
      <p className="mt-2 max-w-md text-sm leading-relaxed text-body">{description}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export type BannerTone = 'ok' | 'warn' | 'err';
const BANNER_TONE = { ok: 'ready', warn: 'warn', err: 'danger' } as const;

// Same construction as StatusChip, one size up. Flat, because it also sits inside panels.
export function Banner({
  tone,
  onClose,
  className = '',
  children,
}: {
  tone: BannerTone;
  onClose?: () => void;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div
      role={tone === 'err' ? 'alert' : 'status'}
      className={`page-enter flex min-h-12 items-center rounded-field bg-strip pl-3.5 text-sm leading-relaxed text-ink ${className}`}
    >
      <ToneMark tone={BANNER_TONE[tone]} size={22} />
      <div className="min-w-0 flex-1 px-3 py-3">{children}</div>
      {onClose && (
        <button
          type="button"
          onClick={onClose}
          aria-label="Tutup pesan"
          className="grid size-11 shrink-0 place-items-center rounded-full text-muted transition-colors duration-150 hover:bg-surface hover:text-navy"
        >
          <X className="h-4 w-4" strokeWidth={1.6} aria-hidden="true" />
        </button>
      )}
    </div>
  );
}
