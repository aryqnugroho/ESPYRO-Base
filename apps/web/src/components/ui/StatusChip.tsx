import type { ReactNode } from 'react';
import { enumLabel } from '@espyro/shared';

export type ChipTone = 'ready' | 'warn' | 'danger' | 'navy' | 'neutral';

export const TONE_FILL: Record<ChipTone, string> = {
  ready: 'bg-ready',
  warn: 'bg-warn',
  danger: 'bg-danger',
  navy: 'bg-navy',
  neutral: 'bg-muted',
};

// Each tone has its own silhouette, so status stays readable in glare and without color vision.
const TONE_MARK: Record<ChipTone, ReactNode> = {
  ready: <path d="m2 6.3 2.7 2.7L10 3.2" />,
  warn: <path d="M6 1.5v5.4M6 9v1.8" />,
  danger: <path d="m2.5 2.5 7 7m0-7-7 7" />,
  navy: <path d="M3.5 1.8 10 6l-6.5 4.2Z" fill="currentColor" stroke="none" />,
  neutral: <path d="M2 6h8" />,
};

export function ToneMark({ tone, size = 11 }: { tone: ChipTone; size?: number }) {
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="2">
      {TONE_MARK[tone]}
    </svg>
  );
}

// Instrument tag: solid icon block, dark text on white. Only for state that can change; categories are plain text.
export function StatusChip({ tone = 'neutral', children }: { tone?: ChipTone; children: ReactNode }) {
  return (
    <span className="inline-flex shrink-0 items-stretch overflow-hidden rounded-[3px] border border-chart bg-surface font-sans text-xs leading-5 font-semibold tracking-normal whitespace-nowrap text-ink normal-case tabular-nums">
      <span className={`grid w-5 place-items-center text-surface transition-colors duration-200 ${TONE_FILL[tone]}`}>
        <ToneMark tone={tone} />
      </span>
      <span className="px-2 py-px">{children}</span>
    </span>
  );
}

// The one status-to-tone map. Orange is reserved for states that wait for someone to act.
const STATUS_TONE: Record<string, ChipTone> = {
  // Notes
  DRAFT: 'neutral',
  IN_PROGRESS: 'navy',
  VERIFIED: 'ready',
  NEEDS_REVIEW: 'warn',
  // Flights and battery charge
  IN_FLIGHT: 'navy',
  COMPLETED: 'ready',
  CHARGED: 'ready',
  STORAGE: 'navy',
  NEEDS_CHARGE: 'warn',
  // Battery health
  HEALTHY: 'ready',
  PRACTICE_ONLY: 'neutral',
  NEEDS_CHECK: 'warn',
  RETIRED: 'danger',
  // Dropping, always in the PRD spelling
  TEPAT: 'ready',
  MELESET: 'danger',
};

export function EnumChip({ status }: { status: string }) {
  const verbatim = status === 'TEPAT' || status === 'MELESET';
  return <StatusChip tone={STATUS_TONE[status]}>{verbatim ? status : enumLabel(status)}</StatusChip>;
}

// Active is the normal case and stays plain text; only the exception gets a tag.
export function ActiveState({ active }: { active: boolean }) {
  return active ? <span className="text-sm text-body">Active</span> : <StatusChip>Inactive</StatusChip>;
}
