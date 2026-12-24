import type { ReactNode } from 'react';
import { enumLabel } from '@espyro/shared';

export type ChipTone = 'ready' | 'warn' | 'danger' | 'navy' | 'neutral';

const TONE_COLOR: Record<ChipTone, string> = {
  ready: 'text-ready',
  warn: 'text-warn',
  danger: 'text-danger',
  navy: 'text-navy',
  neutral: 'text-muted',
};

// Each tone has its own silhouette, so status stays readable in glare and without color vision.
const TONE_MARK: Record<ChipTone, ReactNode> = {
  ready: <><circle cx="6" cy="6" r="6" fill="currentColor" /><path d="m3.2 6.2 2 2 3.6-4" /></>,
  warn: <><path d="M6 0 12 11.5H0Z" fill="currentColor" /><path d="M6 4v3.6M6 8.8v1.4" /></>,
  danger: <><path d="M0 0h12v12H0Z" fill="currentColor" /><path d="m3.4 3.4 5.2 5.2m0-5.2L3.4 8.6" /></>,
  navy: <path d="M2 0 12 6 2 12Z" fill="currentColor" stroke="none" />,
  neutral: <circle cx="6" cy="6" r="4.75" className="stroke-current" />,
};

export function ToneMark({ tone, size = 11 }: { tone: ChipTone; size?: number }) {
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 12 12" fill="none" strokeWidth="1.5" className={`shrink-0 stroke-surface ${TONE_COLOR[tone]}`}>
      {TONE_MARK[tone]}
    </svg>
  );
}

// Strip label: the app's own type on the strip tint, in a hairline frame. Only the mark carries color.
// Only for state that can change; categories are plain text.
export function StatusChip({ tone = 'neutral', children }: { tone?: ChipTone; children: ReactNode }) {
  return (
    <span className="inline-flex shrink-0 items-center gap-1.5 rounded-[3px] border border-chart bg-strip px-2 py-0.5 font-sans text-xs leading-5 font-semibold tracking-normal whitespace-nowrap text-hangar normal-case tabular-nums">
      <ToneMark tone={tone} />
      {children}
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
