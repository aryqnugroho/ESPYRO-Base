import type { ReactNode } from 'react';

export type ChipTone = 'ready' | 'warn' | 'danger' | 'navy' | 'neutral';

const TONE_CLASSES: Record<ChipTone, { wrap: string; dot: string }> = {
  ready: { wrap: 'bg-[#e6f6ee] text-[#13653f] border-[#b7e4cc]', dot: 'bg-[#13653f]' },
  warn: { wrap: 'bg-[#fef3e6] text-[#9a3d0a] border-[#f4cfa0]', dot: 'bg-[#9a3d0a]' },
  danger: { wrap: 'bg-[#fdecec] text-[#9b1c1c] border-[#f0bcbc]', dot: 'bg-[#9b1c1c]' },
  navy: { wrap: 'bg-[#e8f0f8] text-[#16497b] border-[#b8cce0]', dot: 'bg-[#16497b]' },
  neutral: { wrap: 'bg-strip text-[#334155] border-chart', dot: 'bg-[#4a6684]' },
};

export function StatusChip({
  tone = 'neutral',
  dot = false,
  className = '',
  children,
}: {
  tone?: ChipTone;
  dot?: boolean;
  className?: string;
  children: ReactNode;
}) {
  const style = TONE_CLASSES[tone];
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1.5 rounded-[2px] border px-2 py-0.5 font-mono text-xs leading-tight font-medium whitespace-nowrap tabular-nums ${style.wrap} ${className}`}
    >
      {dot && <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${style.dot}`} aria-hidden="true" />}
      <span className="whitespace-nowrap">{children}</span>
    </span>
  );
}
