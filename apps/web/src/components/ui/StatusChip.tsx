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

// Each tone has its own glyph, so status stays readable in glare and without color vision.
const TONE_MARK: Record<ChipTone, ReactNode> = {
  ready: <path d="m5.6 9.3 2.3 2.3 4.6-5" />,
  warn: <path d="M9 4.8v5M9 12.4v.4" />,
  danger: <path d="m6 6 6 6m0-6-6 6" />,
  navy: <path d="M7 5.4 12.6 9 7 12.6Z" fill="currentColor" stroke="none" className="text-surface" />,
  neutral: null,
};

export function ToneMark({ tone, size = 16 }: { tone: ChipTone; size?: number }) {
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 18 18"
      fill="none"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={`shrink-0 stroke-surface ${TONE_COLOR[tone]}`}
    >
      {tone === 'neutral' ? (
        <circle cx="9" cy="9" r="6.5" className="stroke-current" />
      ) : (
        <circle cx="9" cy="9" r="9" fill="currentColor" stroke="none" />
      )}
      {TONE_MARK[tone]}
    </svg>
  );
}

// Strip pill in the app's own type; only the mark carries color.
// Only for state that can change; categories are plain text.
export function StatusChip({ tone = 'neutral', children }: { tone?: ChipTone; children: ReactNode }) {
  return (
    <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-strip py-1 pr-3 pl-1.5 font-sans text-xs leading-5 font-semibold tracking-normal whitespace-nowrap text-hangar normal-case tabular-nums">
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
