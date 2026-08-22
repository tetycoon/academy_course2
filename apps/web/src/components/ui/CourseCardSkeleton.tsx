/**
 * Loading placeholder that matches the real course card's silhouette, so the
 * grid never reflows when data arrives.
 */
export function CourseCardSkeleton() {
  return (
    <div className="overflow-hidden rounded-surface border border-slate-200/70 bg-white shadow-soft">
      <div className="relative h-44 overflow-hidden bg-slate-100 sm:h-48">
        <div className="absolute inset-0 -translate-x-full animate-shimmer bg-gradient-to-r from-transparent via-white/70 to-transparent" />
      </div>
      <div className="space-y-3 p-5">
        <div className="h-4 w-3/4 rounded-full bg-slate-100" />
        <div className="h-3 w-full rounded-full bg-slate-100" />
        <div className="h-3 w-2/3 rounded-full bg-slate-100" />
        <div className="flex items-center justify-between border-t border-slate-100 pt-4">
          <div className="h-5 w-20 rounded-full bg-slate-100" />
          <div className="h-8 w-24 rounded-soft bg-slate-100" />
        </div>
      </div>
    </div>
  );
}
