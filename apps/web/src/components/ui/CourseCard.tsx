import { Link, useNavigate } from 'react-router-dom';
import type { CourseCard as CourseCardType } from '@/types';
import { TiltCard } from '@/components/motion/TiltCard';
import { Icon } from '@/components/ui/Icon';
import { Price } from './Price';
import { CourseCover } from './CourseCover';
import { resolveMediaUrl } from '@/lib/format';
import { useCustomerStore } from '@/store/customer-store';
import { useMyEnrollments } from '@/hooks/use-portal';
import {
  useMySubscribedCourseIds,
  useSubscribeCourseNotification,
} from '@/hooks/use-courses';
import { useToast } from '@/components/ui/Toast';
import { getApiError } from '@/lib/api-error';

interface CourseCardProps {
  course: CourseCardType;
  /** Renders a compact variant for sidebars and dense portal grids. */
  compact?: boolean;
  /** Title, trainer, price and button only: no description or duration line. */
  minimal?: boolean;
}

/** Deterministic accent per course so a grid never looks monotonous. */
const COVER_GRADIENTS = [
  'from-brand-500 via-brand-600 to-violet-600',
  'from-violet-500 via-purple-500 to-pink-500',
  'from-cyan-500 via-sky-500 to-brand-600',
  'from-sky-500 via-brand-500 to-indigo-600',
];

function gradientFor(id: string): string {
  let hash = 0;
  for (let index = 0; index < id.length; index += 1) {
    hash = (hash + id.charCodeAt(index)) % 997;
  }
  return COVER_GRADIENTS[hash % COVER_GRADIENTS.length];
}

/**
 * The physical course card: a tilting surface with the cover, badges and CTA
 * pushed onto separate Z planes so the whole thing reads as an object rather
 * than a rectangle.
 */
export function CourseCard({ course, compact = false, minimal = false }: CourseCardProps) {
  const navigate = useNavigate();
  const toast = useToast();
  const customer = useCustomerStore((state) => state.customer);
  const myEnrollments = useMyEnrollments(Boolean(customer));
  const mySubscribedCourseIds = useMySubscribedCourseIds(Boolean(customer));
  const subscribeNotification = useSubscribeCourseNotification();

  const activeEnrollment = Array.isArray(myEnrollments.data?.data)
    ? myEnrollments.data.data.find((enrollment) => enrollment.course?.id === course.id)
    : undefined;
  const isEnrolled = Boolean(activeEnrollment);
  const isComingSoon = course.status === 'COMING_SOON';
  const isSubscribed = Boolean(
    Array.isArray(mySubscribedCourseIds.data) && mySubscribedCourseIds.data.includes(course.id),
  );

  const plans = Array.isArray(course.plans) ? course.plans : [];
  const minPrice = plans.length
    ? Math.min(...plans.map((plan) => Number(plan.price)))
    : 0;
  const hasCertificate = plans.some((plan) => plan.certAvailable);
  const destination = isEnrolled
    ? `/portal/my-courses/${activeEnrollment!.id}`
    : `/courses/${course.slug}`;

  const handleNotifyClick = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();

    if (!customer) {
      toast.error('Please sign in to subscribe for notifications');
      navigate(`/login?redirect=${encodeURIComponent(destination)}`);
      return;
    }

    if (isSubscribed) return;

    subscribeNotification.mutate(course.id, {
      onSuccess: (data) => {
        toast.success(data.message || "✓ You're on the notification list!");
      },
      onError: (err) => {
        toast.error(getApiError(err) || 'Failed to subscribe');
      },
    });
  };

  return (
    <TiltCard intensity={4} lift={8} scale={1.03} glare className="h-full rounded-surface">
      <Link
        to={destination}
        className="group relative flex h-full flex-col overflow-hidden rounded-surface border border-slate-200/70 bg-white shadow-soft transition-[box-shadow,border-color] duration-300 hover:border-brand-200 hover:shadow-[0_24px_50px_rgba(37,99,235,0.16)]"
      >
        {/* ---------- Cover ---------- */}
        <div
          className={`relative overflow-hidden bg-gradient-to-br ${gradientFor(course.id)} ${
            !course.banner ? 'aspect-[2/1]' : compact ? 'h-36' : 'h-44 sm:h-48'
          } depth-2`}
        >
          {course.banner ? (
            <img
              src={resolveMediaUrl(course.banner)}
              alt=""
              loading="lazy"
              className="h-full w-full object-cover transition-transform duration-500 ease-emphasized group-hover:scale-[1.06]"
            />
          ) : (
            <div className="h-full w-full transition-transform duration-500 ease-emphasized group-hover:scale-[1.04]">
              <CourseCover
                slug={course.slug}
                title={course.title}
                description={course.description}
                category={course.category?.name}
              />
            </div>
          )}

          {course.banner && (
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-900/30 via-transparent to-white/10" />
          )}

          {course.category && (
            <span className="absolute left-3 top-3 rounded-full border border-white/70 bg-white/90 px-2.5 py-1 text-[11px] font-semibold text-brand-700 shadow-soft backdrop-blur">
              {course.category.name}
            </span>
          )}

          {isEnrolled ? (
            <span className="absolute right-3 top-3 inline-flex items-center gap-1 rounded-full bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white shadow-soft">
              <Icon name="check" size={11} />
              Enrolled
            </span>
          ) : isComingSoon ? (
            <span className="absolute right-3 top-3 inline-flex items-center gap-1 rounded-full bg-amber-500 px-2.5 py-1 text-[11px] font-semibold text-white shadow-soft">
              <Icon name="clock" size={11} />
              Coming Soon
            </span>
          ) : course.isFree ? (
            <span className="absolute right-3 top-3 rounded-full bg-emerald-500 px-2.5 py-1 text-[11px] font-semibold text-white shadow-soft">
              Free
            </span>
          ) : (
            hasCertificate && (
              <span className="absolute right-3 top-3 inline-flex items-center gap-1 rounded-full bg-white/90 px-2.5 py-1 text-[11px] font-semibold text-slate-700 shadow-soft backdrop-blur">
                <Icon name="award" size={12} />
                Certificate
              </span>
            )
          )}
        </div>

        {/* ---------- Body ---------- */}
        <div className="relative z-10 flex flex-1 flex-col p-5 depth-1">
          <h3
            className={`line-clamp-2 text-base font-semibold leading-6 text-slate-900 transition-colors group-hover:text-brand-700 ${
              minimal ? 'pb-1' : ''
            }`}
          >
            {course.title}
          </h3>

          {course.description && !compact && !minimal && (
            <p className="mt-2 line-clamp-2 text-sm leading-6 text-slate-500">
              {course.description}
            </p>
          )}

          {course.duration && !minimal && (
            <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-slate-500">
              <span className="inline-flex items-center gap-1.5">
                <Icon name="calendar" size={14} className="text-slate-400" />
                {course.duration}
              </span>
            </div>
          )}

          <div className="mt-auto flex items-end justify-between gap-3 border-t border-slate-100 pt-4">
            <div className="min-w-0">
              <p className="truncate text-xs text-slate-400">
                {course.trainer ? course.trainer.name : 'Expert trainer'}
              </p>
              {isEnrolled ? (
                <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-emerald-600">
                  <Icon name="check-circle" size={14} className="text-emerald-500" />
                  Enrolled
                </span>
              ) : isComingSoon ? (
                <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-amber-600">
                  <Icon name="clock" size={14} className="text-amber-500" />
                  Coming Soon
                </span>
              ) : (
                <Price value={minPrice} isFree={course.isFree} className="text-lg" />
              )}
            </div>

            {isComingSoon ? (
              <button
                type="button"
                onClick={handleNotifyClick}
                disabled={subscribeNotification.isPending || isSubscribed}
                className={`inline-flex shrink-0 items-center gap-1 rounded-soft px-3 py-2 text-xs font-semibold transition-all duration-300 ${
                  isSubscribed
                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                    : 'bg-brand-600 text-white hover:bg-brand-700 shadow-soft'
                }`}
              >
                {subscribeNotification.isPending
                  ? 'Adding...'
                  : isSubscribed
                  ? "✓ You're on the list"
                  : 'Notify Me'}
              </button>
            ) : (
              <span className="inline-flex shrink-0 items-center gap-1.5 rounded-soft bg-brand-50 px-3 py-2 text-xs font-semibold text-brand-700 transition-all duration-300 group-hover:bg-brand-600 group-hover:text-white depth-3">
                {isEnrolled ? 'Access Course' : 'Explore'}
                <Icon
                  name="arrow-right"
                  size={14}
                  className="transition-transform duration-300 group-hover:translate-x-0.5"
                />
              </span>
            )}
          </div>
        </div>
      </Link>
    </TiltCard>
  );
}
