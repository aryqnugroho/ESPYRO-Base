import type { ReactNode } from 'react';

export function Star({ size = 12, className = '' }: { size?: number; className?: string }) {
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="currentColor" className={`shrink-0 ${className}`}>
      <path d="M12 0 15 9 24 12 15 15 12 24 9 15 0 12 9 9Z" />
    </svg>
  );
}

// Height lines around one summit that sits off the top right corner of its tile
export function Contours({ className = '' }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 h-full w-full ${className}`}
      viewBox="0 0 480 300"
      preserveAspectRatio="xMaxYMin slice"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
    >
      {[0.5, 0.95, 1.45, 2, 2.6, 3.25, 3.95].map((s) => (
        <path
          key={s}
          vectorEffect="non-scaling-stroke"
          transform={`translate(${400 + s * 6} ${40 + s * 10}) rotate(${s * 9}) scale(${s})`}
          d="M0-52C38-60 74-36 70 2c-3 30-34 34-52 52-20 19-58 10-72-16-13-24-4-46 8-62C-36-41-22-48 0-52Z"
        />
      ))}
    </svg>
  );
}

export function PageHeader({
  title,
  description,
  breadcrumb,
  actions,
}: {
  title: string;
  description?: string;
  breadcrumb?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <header>
      {breadcrumb && <div className="mb-3">{breadcrumb}</div>}
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div className="min-w-0">
          <h1 className="font-display text-[28px] leading-[1.1] font-semibold tracking-[-0.035em] text-balance text-hangar sm:text-4xl">
            {title}
          </h1>
          {description && <p className="mt-2.5 max-w-[64ch] text-sm leading-relaxed text-body">{description}</p>}
        </div>
        {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
      </div>
    </header>
  );
}
