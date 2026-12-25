import type { ReactNode } from 'react';
import { ArrowUpRight } from 'lucide-react';
import { Link } from 'react-router';
import { Contours } from './AviationMotifs';

export type TileTone = 'signal' | 'hangar' | 'navy' | 'haze' | 'surface';

// block, second text, arrow button. Every pair passes AA.
const TONE: Record<TileTone, { block: string; second: string; arrow: string }> = {
  signal: { block: 'bg-signal text-ink', second: 'text-ink', arrow: 'bg-hangar text-signal' },
  hangar: { block: 'bg-hangar text-surface', second: 'text-haze', arrow: 'bg-signal text-ink' },
  navy: { block: 'bg-navy text-surface', second: 'text-haze', arrow: 'bg-haze text-hangar' },
  haze: { block: 'bg-haze text-ink', second: 'text-body', arrow: 'bg-hangar text-surface' },
  surface: {
    block: 'bg-surface text-ink',
    second: 'text-muted',
    arrow: 'bg-surface text-navy group-hover:bg-hangar group-hover:text-surface',
  },
};

/** Flat colour block with an optional label and one large figure. With `to` it opens a page and gets the notch. */
export function Tile({
  tone,
  label,
  figure,
  unit,
  large = false,
  to,
  contours = false,
  className = '',
  children,
}: {
  tone: TileTone;
  label?: ReactNode;
  figure?: ReactNode;
  unit?: string;
  /** 56px figure, for the one tile that leads its group */
  large?: boolean;
  to?: string;
  contours?: boolean;
  className?: string;
  children?: ReactNode;
}) {
  const { block, second, arrow } = TONE[tone];
  const flat = tone === 'surface' && !to ? 'shadow-rest' : '';
  const body = (
    <div
      className={`relative isolate flex h-full flex-col overflow-hidden rounded-tile p-5 sm:p-6 ${block} ${flat} ${to ? 'notch' : className}`}
    >
      {contours && <Contours className="-z-10 opacity-15" />}
      {label && <div className={`text-sm leading-snug font-medium ${second} ${to ? 'pr-12' : ''}`}>{label}</div>}
      {figure !== undefined && (
        <div
          className={`mt-auto flex flex-wrap items-baseline gap-x-1.5 pt-6 font-display leading-none font-semibold tracking-[-0.035em] tabular-nums ${large ? 'text-5xl sm:text-[56px]' : 'text-[40px]'}`}
        >
          {figure}
          {unit && <span className={`font-sans text-base font-medium tracking-normal ${second}`}>{unit}</span>}
        </div>
      )}
      {children}
    </div>
  );
  if (!to) return body;
  return (
    <Link to={to} className={`group block rounded-tile ${className}`}>
      {/* The mask would cut a box-shadow, so a white card gets its shadow from the outside */}
      <div className={`lift relative h-full ${tone === 'surface' ? 'drop-shadow-tile' : ''}`}>
        {body}
        <span aria-hidden="true" className={`notch-arrow ${arrow}`}>
          <ArrowUpRight className="h-5 w-5" strokeWidth={1.8} />
        </span>
      </div>
    </Link>
  );
}
