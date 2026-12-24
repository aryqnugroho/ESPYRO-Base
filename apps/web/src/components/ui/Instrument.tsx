import type { ReactNode } from 'react';

export interface InstrumentProps {
  label: string;
  value: string | number;
  unit?: string;
  meta?: string;
  channel?: string;
  fillPct?: number;
  dark?: boolean;
  icon?: ReactNode;
}

export function Instrument({
  label,
  value,
  unit,
  meta,
  channel,
  fillPct = 62,
  dark = false,
  icon,
}: InstrumentProps) {
  const clamped = Math.max(8, Math.min(100, fillPct));
  return (
    <div className={`min-w-0 px-4 py-5 sm:px-5 ${dark ? 'bg-hangar text-white' : 'bg-surface text-hangar'}`}>
      <div
        className={`flex items-center justify-between gap-2 font-mono text-xs font-medium tracking-[0.1em] ${
          dark ? 'text-[#b9cde0]' : 'text-navy'
        }`}
      >
        <span className="inline-flex items-center gap-1.5">
          {icon}
          <span>{label}</span>
        </span>
        {channel && <span className="tabular-nums opacity-85">{channel}</span>}
      </div>

      <div className="mt-2 flex flex-wrap items-baseline gap-x-1.5 font-mono">
        <span
          className={`text-2xl leading-none font-medium tracking-[-0.02em] tabular-nums sm:text-[36px] ${
            dark ? 'text-white' : 'text-ink'
          }`}
        >
          {value}
        </span>
        {unit && (
          <span className={`text-xs font-medium normal-case ${dark ? 'text-[#8fa7bf]' : 'text-navy'}`}>
            {unit}
          </span>
        )}
      </div>

      {meta && (
        <p className={`mt-1.5 text-xs ${dark ? 'text-[#d2deec]' : 'text-body'}`}>
          {meta}
        </p>
      )}

      {/* Calibrated 6-tick gauge bar inherited from espyro-website-main */}
      <div
        aria-hidden="true"
        className={`relative mt-4 flex justify-between border-b ${
          dark ? 'border-[#7892aa]/35' : 'border-chart'
        }`}
      >
        {Array.from({ length: 6 }, (_, i) => (
          <i key={i} className={`h-1.5 w-px ${dark ? 'bg-[#8fa7bf]/50' : 'bg-navy/35'}`} />
        ))}
        <span
          className={`absolute -bottom-px left-0 h-[2px] transition-[width] duration-450 ease-out ${
            dark ? 'bg-signal' : 'bg-navy'
          }`}
          style={{ width: `${clamped}%` }}
        />
      </div>
    </div>
  );
}
