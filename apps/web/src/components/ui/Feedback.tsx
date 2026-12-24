import type { ReactNode } from 'react';
import { Contours, Feathers } from './AviationMotifs';
import { Reticle } from './Reticle';

export function Skeleton({ className = '' }: { className?: string }) {
  return <div aria-hidden="true" className={`skeleton-shimmer rounded-[2px] ${className}`} />;
}

export function EmptyState({
  title,
  description,
  action,
  icon,
}: {
  title: string;
  description: string;
  action?: ReactNode;
  icon?: ReactNode;
}) {
  return (
    <Reticle className="relative isolate flex flex-col items-center justify-center overflow-hidden px-6 py-12 text-center">
      <Contours className="-z-10 opacity-[0.06]" />
      {icon && <div className="mb-3 text-navy">{icon}</div>}
      <h3 className="font-display text-base font-semibold text-hangar">{title}</h3>
      <Feathers className="mt-2.5 text-navy/60" />
      <p className="mt-2.5 max-w-md text-sm leading-relaxed text-body">{description}</p>
      {action && <div className="mt-5">{action}</div>}
    </Reticle>
  );
}
