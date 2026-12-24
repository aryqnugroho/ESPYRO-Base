import type { ReactNode } from 'react';
import { Corners } from './AviationMotifs';

export function Reticle({
  children,
  className = '',
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`group relative border border-chart bg-surface text-navy transition-colors duration-150 hover:border-navy/60 focus-within:border-navy/60 ${className}`}
    >
      <Corners className="-m-1 text-navy opacity-0 transition-all duration-150 group-focus-within:m-0 group-focus-within:opacity-100 group-hover:m-0 group-hover:opacity-100" />
      {children}
    </div>
  );
}
