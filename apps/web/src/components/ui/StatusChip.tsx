import type { ReactNode } from 'react';
import { enumLabel } from '@espyro/shared';

export type ChipTone = 'ready' | 'warn' | 'danger' | 'navy' | 'neutral';

// Soft fill with darker ink of the same hue. The border keeps a pill visible on strip-colored headers.
const TONE_CLASSES: Record<ChipTone, string> = {
  ready: 'border-[#b7e3cc] bg-[#e6f6ee] text-[#13653f]',
  warn: 'border-[#f4cfa0] bg-[#fef3e6] text-[#9a3d0a]',
  danger: 'border-[#f5c2c2] bg-[#fdecec] text-[#9b1c1c]',
  navy: 'border-[#bcd3ea] bg-[#e8f0f8] text-navy',
  neutral: 'border-chart bg-strip text-[#334155]',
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
      className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-sans text-xs leading-5 font-semibold tracking-normal whitespace-nowrap normal-case tabular-nums ${TONE_CLASSES[tone]} ${className}`}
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
