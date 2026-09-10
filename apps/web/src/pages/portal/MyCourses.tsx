import { useState } from 'react';
import { Link } from 'react-router-dom';
import { StatusBadge } from '@/components/admin/StatusBadge';
import { Skeleton } from '@/components/ui/Skeleton';
import { Icon } from '@/components/ui/Icon';
import { PortalPageHeader } from '@/components/portal/PortalPageHeader';
import { StaggerGroup, StaggerItem } from '@/components/motion/Stagger';
import { TiltCard } from '@/components/motion/TiltCard';
import { useMyEnrollments } from '@/hooks/use-portal';
import { formatDate, resolveMediaUrl } from '@/lib/format';
import type { EnrollmentStatusType } from '@/types';

const FILTERS: { value: 'ALL' | EnrollmentStatusType; label: string }[] = [
  { value: 'ALL', label: 'All' },
  { value: 'ACTIVE', label: 'Active' },
  { value: 'COMPLETED', label: 'Completed' },
  { value: 'CANCELLED', label: 'Cancelled' },
];

export default function MyCourses() {
  const [filter, setFilter] = useState<'ALL' | EnrollmentStatusType>('ALL');
  const enrollments = useMyEnrollments();

  const all = enrollments.data?.data ?? [];
  const list = filter === 'ALL' ? all : all.filter((enrollment) => enrollment.status === filter);

  return (
    <div className="space-y-6">
      <PortalPageHeader
        title="My courses"
        description="Everything you are enrolled in, with live progress."
      />

      <div className="flex flex-wrap gap-2" role="group" aria-label="Filter by status">
        {FILTERS.map((item) => {
          const isActive = filter === item.value;
          const count =
            item.value === 'ALL'
              ? all.length
              : all.filter((enrollment) => enrollment.status === item.value).length;

          return (
            <button
              key={item.value}
              type="button"
              onClick={() => setFilter(item.value)}
              aria-pressed={isActive}
              className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-medium transition-all duration-200 ${
                isActive
                  ? 'bg-brand-600 text-white shadow-[0_8px_18px_rgba(37,99,235,0.28)]'
                  : 'border border-slate-200 bg-white text-slate-600 hover:border-brand-200 hover:text-brand-700'
              }`}
            >
              {item.label}
              <span
                className={`rounded-full px-1.5 text-[11px] tabular-nums ${
                  isActive ? 'bg-white/20' : 'bg-slate-100 text-slate-500'
                }`}
              >
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {enrollments.isLoading ? (
        <div className="grid gap-5 lg:grid-cols-2">
          <Skeleton className="h-64 w-full rounded-surface" variant="rectangular" />
          <Skeleton className="h-64 w-full rounded-surface" variant="rectangular" />
        </div>
      ) : enrollments.isError ? (
        <p className="card-surface p-10 text-center text-slate-500">Failed to load your courses.</p>
      ) : list.length === 0 ? (
        <div className="card-surface p-14 text-center">
          <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-panel bg-slate-50 text-slate-300">
            <Icon name="book" size={26} />
          </span>
          <p className="mt-5 text-lg font-semibold text-slate-900">
            {filter === 'ALL' ? "You haven't purchased any courses yet" : 'No courses in this status'}
          </p>
          <p className="mt-1.5 text-sm text-slate-500">
            Browse our catalog and enroll in your first course.
          </p>
          <Link to="/portal/available-courses" className="btn-primary mt-7 px-6 py-3">
            Browse Courses
            <Icon name="arrow-right" size={16} />
          </Link>
        </div>
      ) : (
        <StaggerGroup className="grid gap-5 [perspective:1200px] lg:grid-cols-2" step={0.07}>
          {list.map((enrollment) => (
            <StaggerItem key={enrollment.id} rotate={6} className="h-full">
              <TiltCard intensity={3} lift={6} scale={1.02} className="h-full rounded-surface">
                <Link
                  to={`/portal/my-courses/${enrollment.id}`}
                  className="group flex h-full flex-col overflow-hidden rounded-surface border border-slate-200/70 bg-white shadow-soft transition-[box-shadow,border-color] duration-300 hover:border-brand-200 hover:shadow-lift"
                >
                  <div className="relative h-40 overflow-hidden bg-gradient-brand depth-2">
                    {enrollment.course.banner ? (
                      <img
                        src={resolveMediaUrl(enrollment.course.banner)}
                        alt=""
                        loading="lazy"
                        className="h-full w-full object-cover transition-transform duration-500 ease-emphasized group-hover:scale-[1.06]"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center p-6">
                        <span className="line-clamp-2 text-center text-lg font-bold text-white/95">
                          {enrollment.course.title}
                        </span>
                      </div>
                    )}
                    <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-900/25 to-transparent" />
                    <span className="absolute right-3 top-3">
                      <StatusBadge status={enrollment.status} />
                    </span>
                    {enrollment.certificate && (
                      <span className="absolute left-3 top-3 inline-flex items-center gap-1 rounded-full bg-white/90 px-2.5 py-1 text-[11px] font-semibold text-amber-700 shadow-soft backdrop-blur">
                        <Icon name="award" size={12} />
                        Certified
                      </span>
                    )}
                  </div>

                  <div className="flex flex-1 flex-col p-5 depth-1">
                    <h3 className="line-clamp-2 font-semibold leading-6 text-slate-900 transition-colors group-hover:text-brand-700">
                      {enrollment.course.title}
                    </h3>

                    <div className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500">
                      {enrollment.plan && (
                        <span className="inline-flex items-center gap-1.5">
                          <Icon name="layers" size={13} className="text-slate-400" />
                          {enrollment.plan.planName}
                        </span>
                      )}
                      {enrollment.trainer && (
                        <span className="inline-flex items-center gap-1.5">
                          <Icon name="academic" size={13} className="text-slate-400" />
                          {enrollment.trainer.name}
                        </span>
                      )}
                      {enrollment.batch?.slotTime && (
                        <span className="inline-flex items-center gap-1.5">
                          <Icon name="calendar" size={13} className="text-slate-400" />
                          {enrollment.batch.slotTime}
                        </span>
                      )}
                    </div>

                    <p className="mt-1.5 text-xs text-slate-400">
                      Enrolled {formatDate(enrollment.enrolledAt)}
                    </p>

                    <div className="mt-auto pt-5">
                      {(() => {
                        const total = enrollment.totalVideos || 0;
                        const watched = enrollment.watchedVideos || 0;
                        const percent = total > 0 ? Math.min(100, Math.round((watched / total) * 100)) : (enrollment.progress || 0);
                        return (
                          <>
                            <div className="mb-1.5 flex items-center justify-between text-xs">
                              <span className="text-slate-500">
                                {watched} of {total} lessons watched
                              </span>
                              <span className="font-bold tabular-nums text-brand-600">
                                {percent}%
                              </span>
                            </div>
                            <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                              <div
                                className="h-full rounded-full bg-gradient-brand transition-[width] duration-700 ease-emphasized"
                                style={{ width: `${percent > 0 ? Math.max(2, percent) : 0}%` }}
                              />
                            </div>
                          </>
                        );
                      })()}
                    </div>
                  </div>
                </Link>
              </TiltCard>
            </StaggerItem>
          ))}
        </StaggerGroup>
      )}
    </div>
  );
}
