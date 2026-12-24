import type { ReactNode } from 'react';
import { Corners } from './AviationMotifs';

// Panel with reticle corners. They lock on, and the panel lifts, when a parent `.group` link is hovered.
export function Reticle({
  children,
  className = '',
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`panel lift relative text-navy ${className}`}
    >
      <Corners className="-m-1 text-navy opacity-0 transition-all duration-200 group-hover:m-0 group-hover:opacity-100 group-focus-visible:m-0 group-focus-visible:opacity-100" />
      {children}
    </div>
  );
}
