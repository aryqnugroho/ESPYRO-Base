import type { ReactNode } from 'react';
import { Skeleton } from './Feedback';

// Each shape mirrors the layout it stands in for, so nothing jumps when the data arrives.

export function Loading({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <div role="status" className={className}>
      <span className="sr-only">Memuat...</span>
      {children}
    </div>
  );
}

export function SkeletonRows({ rows = 3 }: { rows?: number }) {
  return (
    <div className="divide-y divide-chart">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex min-h-[70px] items-center justify-between gap-6 px-3 py-3.5">
          <div className="min-w-0 flex-1 space-y-2.5">
            <Skeleton className={`h-4 ${i % 2 ? 'w-1/2' : 'w-3/4'}`} />
            <Skeleton className="h-3 w-2/5" />
          </div>
          <Skeleton className="h-6 w-24 shrink-0" />
        </div>
      ))}
    </div>
  );
}

function SkeletonHeader() {
  return (
    <div className="space-y-3 border-b border-chart pb-5">
      <Skeleton className="h-9 w-56 max-w-full" />
      <Skeleton className="h-2 w-16" />
      <Skeleton className="h-4 w-80 max-w-full" />
    </div>
  );
}

export function PageSkeleton() {
  return (
    <Loading className="space-y-6">
      <SkeletonHeader />
      <div className="panel p-2">
        <SkeletonRows rows={5} />
      </div>
    </Loading>
  );
}

// Header, data plate, then a form: flight, battery and pre-flight pages
export function DetailSkeleton() {
  return (
    <Loading className="space-y-6">
      <SkeletonHeader />
      <div className="panel divide-y divide-chart px-4">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="flex justify-between gap-6 py-3.5">
            <Skeleton className="h-4 w-32" />
            <Skeleton className="h-4 w-24" />
          </div>
        ))}
      </div>
      <div className="panel grid grid-cols-1 gap-4 p-5 sm:grid-cols-2 lg:grid-cols-3">
        {[1, 2, 3, 4, 5, 6].map((i) => (
          <div key={i} className="space-y-2">
            <Skeleton className="h-3 w-24" />
            <Skeleton className="h-11 w-full" />
          </div>
        ))}
      </div>
    </Loading>
  );
}

export function CardSkeletons({ count, className }: { count: number; className: string }) {
  return (
    <Loading className={className}>
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="panel space-y-4 p-5">
          <div className="flex items-center justify-between gap-4">
            <Skeleton className="h-3 w-20" />
            <Skeleton className="h-6 w-24" />
          </div>
          <Skeleton className="h-5 w-11/12" />
          <Skeleton className="h-5 w-2/3" />
          <div className="space-y-2 border-t border-chart pt-4">
            <Skeleton className="h-3 w-3/4" />
            <Skeleton className="h-3 w-1/2" />
          </div>
        </div>
      ))}
    </Loading>
  );
}
