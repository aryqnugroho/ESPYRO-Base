import type { ReactNode } from 'react';

export function Star({ size = 12, className = '' }: { size?: number; className?: string }) {
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="currentColor" className={`shrink-0 ${className}`}>
      <path d="M12 0 15 9 24 12 15 15 12 24 9 15 0 12 9 9Z" />
    </svg>
  );
}

export function Feathers({ className = '' }: { className?: string }) {
  return (
    <svg aria-hidden="true" width="61" height="9" viewBox="0 0 61 9" fill="currentColor" className={`shrink-0 ${className}`}>
      <path d="M0 1h21l-6 7H0zm24 0h17l-6 7H18zm20 0h17l-6 7H38z" />
    </svg>
  );
}

export function Corners({ className = '' }: { className?: string }) {
  return (
    <div aria-hidden="true" className={`pointer-events-none absolute inset-1.5 ${className}`}>
      <span className="absolute top-0 left-0 size-3.5 border-t border-l" />
      <span className="absolute top-0 right-0 size-3.5 border-t border-r" />
      <span className="absolute bottom-0 left-0 size-3.5 border-b border-l" />
      <span className="absolute right-0 bottom-0 size-3.5 border-r border-b" />
    </div>
  );
}

export function Contours({ className = '' }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 h-full w-full ${className}`}
      viewBox="0 0 1200 500"
      preserveAspectRatio="xMidYMid slice"
      fill="none"
      stroke="currentColor"
    >
      {Array.from({ length: 10 }, (_, i) => (
        <path
          key={i}
          transform={`translate(${i * 19} ${i * 15})`}
          d="M759-48c-112 80-139 125-82 166 64 47 207-7 215 49 12 82-159 80-140 152 10 33 72 50 156 54 97 5 190 49 188 147"
        />
      ))}
      <circle cx="295" cy="300" r="68" />
      <circle cx="295" cy="300" r="108" />
      <circle cx="295" cy="300" r="152" />
      <path d="M295 65v470M65 300h470" strokeDasharray="3 8" />
    </svg>
  );
}

export function PageHeader({
  code,
  title,
  description,
  breadcrumb,
  actions,
}: {
  code: string;
  title: string;
  description?: string;
  breadcrumb?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <header className="relative isolate overflow-hidden border border-chart bg-strip px-5 py-5 text-navy sm:px-6 sm:py-6">
      <Contours className="-z-10 opacity-[0.06]" />
      {breadcrumb && <div className="mb-4">{breadcrumb}</div>}
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div className="min-w-0">
          <div className="flex items-center gap-2 font-mono text-xs font-medium tracking-[0.1em] text-navy uppercase">
            <Star size={11} />
            <span>{code}</span>
          </div>
          <h1 className="mt-1.5 font-display text-2xl leading-tight font-semibold tracking-[-0.03em] text-hangar sm:text-[28px]">
            {title}
          </h1>
          <Feathers className="mt-2.5 text-navy" />
          {description && (
            <p className="mt-2.5 max-w-[64ch] text-sm leading-relaxed text-[#29496b]">
              {description}
            </p>
          )}
        </div>
        {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
      </div>
    </header>
  );
}
