/** Pulse placeholders so loading states never flash blank. */

export function SkeletonBlock({ className = '' }) {
  return <div className={`animate-pulse rounded-lg bg-surface-container-high ${className}`} aria-hidden="true" />;
}

export function SkeletonCard({ lines = 3 }) {
  return (
    <div className="panel-card space-y-3 p-4" role="status" aria-busy="true">
      <SkeletonBlock className="h-4 w-1/3" />
      <SkeletonBlock className="h-5 w-3/4" />
      {Array.from({ length: lines - 1 }, (_, i) => (
        <SkeletonBlock key={i} className={`h-3 ${i % 2 ? 'w-2/3' : 'w-full'}`} />
      ))}
    </div>
  );
}

export function SkeletonKpiRow({ count = 4 }) {
  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4" role="status" aria-busy="true">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="panel-card space-y-2 p-4">
          <SkeletonBlock className="h-3 w-1/2" />
          <SkeletonBlock className="h-7 w-1/3" />
        </div>
      ))}
    </div>
  );
}

export function SkeletonDetail() {
  return (
    <div className="space-y-4" role="status" aria-busy="true">
      <SkeletonBlock className="h-7 w-2/3" />
      <div className="flex gap-2">
        <SkeletonBlock className="h-6 w-24 rounded-full" />
        <SkeletonBlock className="h-6 w-20 rounded-full" />
      </div>
      <SkeletonBlock className="h-48 w-full" />
      <SkeletonBlock className="h-4 w-full" />
      <SkeletonBlock className="h-4 w-5/6" />
      <SkeletonBlock className="h-4 w-2/3" />
    </div>
  );
}

export default function Skeleton({ variant = 'card', ...props }) {
  if (variant === 'kpi') return <SkeletonKpiRow {...props} />;
  if (variant === 'detail') return <SkeletonDetail />;
  return <SkeletonCard {...props} />;
}
