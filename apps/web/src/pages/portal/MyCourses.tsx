import { useState } from 'react';
import { Link } from 'react-router-dom';
import { StatusBadge } from '@/components/admin/StatusBadge';
import { Skeleton } from '@/components/ui/Skeleton';
import { useMyEnrollments } from '@/hooks/use-portal';
import { formatDate } from '@/lib/format';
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

  const list =
    filter === 'ALL'
      ? (enrollments.data?.data ?? [])
      : (enrollments.data?.data ?? []).filter(
          (enrollment) => enrollment.status === filter,
        );

  return (
    <div className="space-y-6">
      <section>
        <h1 className="text-2xl font-bold text-slate-900">My Courses</h1>
        <p className="mt-1 text-sm text-slate-500">
          Your enrolled courses with progress and status.
        </p>
      </section>

      <div className="flex flex-wrap gap-2">
        {FILTERS.map((item) => (
          <button
            key={item.value}
            type="button"
            onClick={() => setFilter(item.value)}
            className={`rounded-full px-4 py-1.5 text-sm font-medium transition-colors ${
              filter === item.value
                ? 'bg-brand-600 text-white'
                : 'border border-slate-300 text-slate-600 hover:bg-slate-50'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {enrollments.isLoading ? (
        <div className="grid gap-5 lg:grid-cols-2">
          <Skeleton className="h-52 w-full rounded-2xl" />
          <Skeleton className="h-52 w-full rounded-2xl" />
        </div>
      ) : enrollments.isError ? (
        <p className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-slate-500">
          Failed to load your courses.
        </p>
      ) : list.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center">
          <p className="text-lg font-medium text-slate-900">
            {filter === 'ALL'
              ? "You haven't purchased any courses yet"
              : 'No courses in this status'}
          </p>
          <p className="mt-1 text-sm text-slate-500">
            Browse our catalog and enroll in your first course.
          </p>
          <Link
            to="/portal/available-courses"
            className="btn mt-6 bg-brand-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-brand-700"
          >
            Browse Courses
          </Link>
        </div>
      ) : (
        <div className="grid gap-5 lg:grid-cols-2">
          {list.map((enrollment) => (
            <Link
              key={enrollment.id}
              to={`/portal/my-courses/${enrollment.id}`}
              className="group flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-card transition-all duration-300 hover:-translate-y-1 hover:shadow-card-hover"
            >
              <div className="relative h-40 overflow-hidden bg-gradient-to-br from-brand-600 to-indigo-700">
                {enrollment.course.banner ? (
                  <img
                    src={enrollment.course.banner}
                    alt={enrollment.course.title}
                    loading="lazy"
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center p-6">
                    <span className="text-center text-lg font-bold text-white/90">
                      {enrollment.course.title}
                    </span>
                  </div>
                )}
                <span className="absolute right-3 top-3">
                  <StatusBadge status={enrollment.status} />
                </span>
              </div>

              <div className="flex flex-1 flex-col p-5">
                <h3 className="font-semibold text-slate-900 group-hover:text-brand-700">
                  {enrollment.course.title}
                </h3>
                <p className="mt-1 text-sm text-slate-500">
                  {enrollment.plan ? `${enrollment.plan.planName} plan` : 'Plan'}
                  {enrollment.trainer
                    ? ` · Trainer: ${enrollment.trainer.name}`
                    : ''}
                </p>
                {enrollment.batch?.slotTime && (
                  <p className="mt-0.5 text-sm text-slate-500">
                    Slot: {enrollment.batch.slotTime}
                  </p>
                )}
                <p className="mt-0.5 text-xs text-slate-400">
                  Enrolled {formatDate(enrollment.enrolledAt)}
                </p>

                <div className="mt-auto pt-4">
                  <div className="mb-1 flex items-center justify-between text-xs text-slate-500">
                    <span>
                      {enrollment.watchedVideos} of {enrollment.totalVideos} videos
                      watched
                    </span>
                    <span className="font-semibold text-brand-600">
                      {enrollment.progress}%
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full bg-brand-600 transition-all"
                      style={{ width: `${enrollment.progress}%` }}
                    />
                  </div>
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
