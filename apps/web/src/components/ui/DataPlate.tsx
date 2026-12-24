import type { ReactNode } from 'react';

export interface DataPlateRow {
  label: string;
  value: ReactNode;
}

export function DataPlate({
  rows,
  className = '',
}: {
  rows: DataPlateRow[];
  className?: string;
}) {
  return (
    <dl className={`m-0 overflow-hidden border border-chart bg-surface ${className}`}>
      {rows.map((row) => (
        <div
          key={row.label}
          className="flex min-h-11 flex-col justify-between gap-1 border-b border-chart px-4 py-3 last:border-b-0 sm:flex-row sm:items-center sm:gap-4"
        >
          <dt className="font-mono text-xs font-medium tracking-[0.06em] text-muted uppercase">{row.label}</dt>
          <dd className="m-0 font-mono text-sm font-semibold text-ink tabular-nums sm:text-right">{row.value}</dd>
        </div>
      ))}
    </dl>
  );
}
