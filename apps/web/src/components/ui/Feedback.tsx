import type { ReactNode } from 'react';
import { X } from 'lucide-react';
import { Contours, Feathers } from './AviationMotifs';
import { Reticle } from './Reticle';
import { TONE_FILL, ToneMark } from './StatusChip';

export function Skeleton({ className = '' }: { className?: string }) {
  return <div aria-hidden="true" className={`skeleton-shimmer rounded-[3px] ${className}`} />;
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
    <Reticle className="relative isolate flex flex-col items-center justify-center overflow-hidden px-6 py-12 text-center">
      <Contours className="-z-10 opacity-[0.06]" />
      {icon && <div className="mb-3 text-navy">{icon}</div>}
      <h3 className="font-display text-base font-semibold text-hangar">{title}</h3>
      <Feathers className="mt-2.5 text-navy/60" />
      <p className="mt-2.5 max-w-md text-sm leading-relaxed text-body">{description}</p>
      {action && <div className="mt-5">{action}</div>}
    </Reticle>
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
  const chipTone = BANNER_TONE[tone];
  return (
    <div
      role={tone === 'err' ? 'alert' : 'status'}
      className={`page-enter flex min-h-11 items-stretch overflow-hidden rounded-[3px] border border-chart bg-surface text-sm leading-relaxed text-ink ${className}`}
    >
      <span className={`grid w-10 shrink-0 place-items-center text-surface ${TONE_FILL[chipTone]}`}>
        <ToneMark tone={chipTone} size={16} />
      </span>
      <div className="min-w-0 flex-1 self-center px-3.5 py-2.5">{children}</div>
      {onClose && (
        <button
          type="button"
          onClick={onClose}
          aria-label="Tutup pesan"
          className="grid w-11 shrink-0 place-items-center text-muted transition-colors duration-150 hover:bg-strip hover:text-navy"
        >
          <X className="h-4 w-4" strokeWidth={1.6} aria-hidden="true" />
        </button>
      )}
    </div>
  );
}
