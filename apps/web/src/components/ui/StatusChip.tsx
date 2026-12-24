import type { ReactNode } from 'react';
import { enumLabel } from '@espyro/shared';

export type ChipTone = 'ready' | 'warn' | 'danger' | 'navy' | 'neutral';

const TONE_TEXT: Record<ChipTone, string> = {
  ready: 'text-[#13653f]',
  warn: 'text-[#9a3d0a]',
  danger: 'text-[#9b1c1c]',
  navy: 'text-navy',
  neutral: 'text-muted',
};

// Each tone has its own silhouette, so status stays readable in glare and without color vision.
const TONE_MARK: Record<ChipTone, ReactNode> = {
  ready: (
    <>
      <circle cx="6" cy="6" r="6" fill="currentColor" />
      <path d="m3.4 6.2 1.8 1.8 3.4-3.8" fill="none" stroke="#fff" strokeWidth="1.5" />
    </>
  ),
  warn: (
    <>
      <path d="M6 .6 12 11.4H0Z" fill="currentColor" />
      <path d="M6 4.4v3.2M6 8.7v1.2" stroke="#fff" strokeWidth="1.3" />
    </>
  ),
  danger: <path d="m1.5 1.5 9 9m0-9-9 9" stroke="currentColor" strokeWidth="2.2" />,
  navy: (
    <>
      <circle cx="6" cy="6" r="5.2" fill="none" stroke="currentColor" strokeWidth="1.6" />
      <path d="M6 .8a5.2 5.2 0 0 1 0 10.4Z" fill="currentColor" />
    </>
  ),
  neutral: <circle cx="6" cy="6" r="5.2" fill="none" stroke="currentColor" strokeWidth="1.6" strokeDasharray="2.4 1.7" />,
};

export function StatusChip({
  tone = 'neutral',
  mark = tone === 'ready' || tone === 'warn' || tone === 'danger',
  className = '',
  children,
}: {
  tone?: ChipTone;
  mark?: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1.5 font-sans text-[13px] leading-5 font-semibold whitespace-nowrap tabular-nums ${TONE_TEXT[tone]} ${className}`}
    >
      {mark && (
        <svg aria-hidden="true" width="12" height="12" viewBox="0 0 12 12" className="shrink-0">
          {TONE_MARK[tone]}
        </svg>
      )}
      <span>{children}</span>
    </span>
  );
}

const NOTE_STATUS_TONE: Record<string, ChipTone> = {
  DRAFT: 'neutral',
  IN_PROGRESS: 'navy',
  VERIFIED: 'ready',
  NEEDS_REVIEW: 'warn',
};

export function NoteStatusChip({ status }: { status: string }) {
  return (
    <StatusChip tone={NOTE_STATUS_TONE[status] ?? 'neutral'} mark>
      {enumLabel(status)}
    </StatusChip>
  );
}
