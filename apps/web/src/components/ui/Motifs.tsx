import type { SVGProps } from 'react';

export function Star(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 16 16" width="12" height="12" fill="currentColor" aria-hidden="true" {...props}>
      <path d="M8 0l1.8 6.2L16 8l-6.2 1.8L8 16l-1.8-6.2L0 8l6.2-1.8z" />
    </svg>
  );
}

export function Feathers(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 28 12" width="28" height="12" fill="currentColor" aria-hidden="true" {...props}>
      <path d="M0 10L6 2h4L4 10H0zm9 0l6-8h4l-6 8H9zm9 0l6-8h4l-6 8h-4z" />
    </svg>
  );
}

export function Corners({ className = '' }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-150 group-hover:opacity-100 group-focus-within:opacity-100 ${className}`}
    >
      <span className="absolute top-0 left-0 h-2.5 w-2.5 border-t-2 border-l-2 border-navy" />
      <span className="absolute top-0 right-0 h-2.5 w-2.5 border-t-2 border-r-2 border-navy" />
      <span className="absolute bottom-0 left-0 h-2.5 w-2.5 border-b-2 border-l-2 border-navy" />
      <span className="absolute bottom-0 right-0 h-2.5 w-2.5 border-b-2 border-r-2 border-navy" />
    </span>
  );
}
