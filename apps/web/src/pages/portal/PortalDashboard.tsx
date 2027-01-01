import { useMemo, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Skeleton } from '@/components/ui/Skeleton';
import { Icon } from '@/components/ui/Icon';
import { Reveal } from '@/components/motion/Reveal';
import { StaggerGroup, StaggerItem } from '@/components/motion/Stagger';
import { StatTile } from '@/components/portal/StatTile';
import { ProgressRing } from '@/components/portal/ProgressRing';
import { AchievementBadge, type Achievement } from '@/components/portal/AchievementBadge';
import { useCustomerStore } from '@/store/customer-store';
import {
  useContinueWatching,
  useMyEnrollments,
  useMyNotifications,
  useUpcomingSessions,
} from '@/hooks/use-portal';
import { formatDateTime } from '@/lib/format';
import type { PortalEnrollment } from '@/types';

/** Achievements are derived entirely from the learner's real data. */
function buildAchievements(
  enrollments: PortalEnrollment[],
  watchedVideos: number,
): Achievement[] {
  const completed = enrollments.filter((item) => item.status === 'COMPLETED').length;
  const certificates = enrollments.filter((item) => item.certificate).length;
  const halfway = enrollments.filter((item) => item.progress >= 50).length;

  return [
    {
      id: 'first-course',
      title: 'First Course',
      description: 'Enrolled in your first course',
      icon: 'academic',
      earned: enrollments.length >= 1,
      gradient: 'from-brand-500 to-brand-700',
    },
    {
      id: 'quick-learner',
      title: 'Quick Learner',
      description: 'Passed halfway on a course',
      icon: 'sparkles',
      earned: halfway >= 1,
      gradient: 'from-violet-500 to-violet-700',
    },
    {
      id: 'consistent',
      title: 'Consistent Learner',
      description: 'Watched 10+ lessons',
      icon: 'video',
      earned: watchedVideos >= 10,
      gradient: 'from-cyan-500 to-sky-600',
    },
    {
      id: 'finisher',
      title: 'Course Finisher',
      description: 'Completed a full course',
      icon: 'check-circle',
      earned: completed >= 1,
      gradient: 'from-emerald-500 to-teal-600',
    },
    {
      id: 'certified',
      title: 'Certified',
      description: 'Earned a verified certificate',
      icon: 'award',
      earned: certificates >= 1,
      gradient: 'from-amber-500 to-orange-600',
    },
  ];
}

export default function PortalDashboard() {
  const { customer } = useCustomerStore();
  const enrollments = useMyEnrollments();
  const sessions = useUpcomingSessions();
  const continueWatching = useContinueWatching();
  const notifications = useMyNotifications(5);

  const list = useMemo(() => enrollments.data?.data ?? [], [enrollments.data]);
  const activeCount = list.filter((enrollment) => enrollment.status === 'ACTIVE').length;
  const completedCount = list.filter((enrollment) => enrollment.status === 'COMPLETED').length;
  const unreadCount = notifications.data?.data.filter((item) => !item.readAt).length ?? 0;
  const watchedVideos = list.reduce((total, item) => total + (item.watchedVideos ?? 0), 0);

  const overallProgress = list.length
    ? Math.round(list.reduce((total, item) => total + (item.progress ?? 0), 0) / list.length)
    : 0;

  const achievements = useMemo(
    () => buildAchievements(list, watchedVideos),
    [list, watchedVideos],
  );
  const earnedCount = achievements.filter((item) => item.earned).length;

  const upcomingSessions = sessions.data?.data ?? [];
  const resumeItems = continueWatching.data?.data ?? [];
  const recentNotifications = notifications.data?.data ?? [];

  return (
    <div className="space-y-8">
      {/* ---------------- Welcome ---------------- */}
      <Reveal distance={16}>
        <section className="relative isolate overflow-hidden rounded-surface bg-gradient-brand p-6 text-white shadow-depth sm:p-8">
          <div className="pointer-events-none absolute -right-16 -top-20 h-64 w-64 rounded-full bg-white/15 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-24 left-1/3 h-56 w-56 rounded-full bg-cyan-200/20 blur-3xl" />

          <div className="relative flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-white/70">
                Learning command center
              </p>
              <h1 className="mt-2 text-2xl font-bold tracking-tight sm:text-3xl">
                Welcome back, {customer?.name ?? 'there'}
              </h1>
              <p className="mt-2 text-sm text-white/80">
                {customer?.lastLoginAt
                  ? `Last login: ${formatDateTime(customer.lastLoginAt)}`
                  : 'This is your first visit — pick up a lesson and get started.'}
              </p>

              <div className="mt-6 flex flex-wrap gap-3">
                <Link
                  to="/portal/my-courses"
                  className="btn bg-white px-5 py-2.5 text-sm font-semibold text-brand-700 shadow-soft transition-transform hover:-translate-y-0.5"
                >
                  Continue learning
                  <Icon name="arrow-right" size={15} />
                </Link>
                <Link
                  to="/portal/available-courses"
                  className="btn border border-white/40 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-white/15"
                >
                  Browse courses
                </Link>
              </div>
            </div>

            <div className="shrink-0 rounded-panel bg-white/95 p-4 text-center shadow-lift">
              <ProgressRing value={overallProgress} size={116} thickness={9} caption="overall" />
              <p className="mt-2 text-xs font-medium text-slate-500">
                Across {list.length} {list.length === 1 ? 'course' : 'courses'}
              </p>
            </div>
          </div>
        </section>
      </Reveal>

      {/* ---------------- Stats ---------------- */}
      <StaggerGroup className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4" step={0.06}>
        <StaggerItem distance={22}>
          <StatTile
            label="Enrolled courses"
            value={enrollments.data?.meta.total ?? 0}
            icon="book"
            tone="brand"
            isLoading={enrollments.isLoading}
          />
        </StaggerItem>
        <StaggerItem distance={22}>
          <StatTile
            label="In progress"
            value={activeCount}
            icon="play"
            tone="violet"
            isLoading={enrollments.isLoading}
          />
        </StaggerItem>
        <StaggerItem distance={22}>
          <StatTile
            label="Completed"
            value={completedCount}
            icon="check-circle"
            tone="emerald"
            isLoading={enrollments.isLoading}
          />
        </StaggerItem>
        <StaggerItem distance={22}>
          <StatTile
            label="Unread notifications"
            value={unreadCount}
            icon="bell"
            tone="amber"
            isLoading={notifications.isLoading}
          />
        </StaggerItem>
      </StaggerGroup>

      {/* ---------------- Sessions + resume ---------------- */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Reveal className="h-full">
          <section className="panel h-full p-6">
            <PanelHeader
              icon="calendar"
              title="Upcoming live sessions"
              action={
                <Link to="/portal/my-courses" className="link-arrow text-xs">
                  View courses
                </Link>
              }
            />

            {sessions.isLoading ? (
              <div className="mt-5 space-y-3">
                <Skeleton className="h-20 w-full rounded-panel" variant="rectangular" />
                <Skeleton className="h-20 w-full rounded-panel" variant="rectangular" />
              </div>
            ) : upcomingSessions.length > 0 ? (
              <ul className="mt-5 space-y-3">
                {upcomingSessions.slice(0, 3).map((session) => (
                  <li
                    key={session.id}
                    className="flex items-center justify-between gap-4 rounded-panel border border-slate-200/80 bg-white p-4 transition-all duration-300 hover:border-brand-200 hover:shadow-soft"
                  >
                    <div className="min-w-0">
                      <p className="flex items-center gap-2 truncate font-medium text-slate-900">
                        <span className="relative flex h-2 w-2 shrink-0">
                          <span className="absolute inline-flex h-full w-full animate-pulse-ring rounded-full bg-red-400" />
                          <span className="relative inline-flex h-2 w-2 rounded-full bg-red-500" />
                        </span>
                        {session.title}
                      </p>
                      <p className="mt-1 truncate text-sm text-slate-500">
                        {formatDateTime(session.scheduledAt)}
                        {session.trainer ? ` · ${session.trainer.name}` : ''}
                      </p>
                    </div>
                    <a
                      href={session.meetingLink}
                      target="_blank"
                      rel="noreferrer"
                      className="btn-primary shrink-0 px-4 py-2 text-xs"
                    >
                      Join
                    </a>
                  </li>
                ))}
              </ul>
            ) : (
              <EmptyHint icon="calendar" text="No upcoming live sessions." />
            )}
          </section>
        </Reveal>

        <Reveal className="h-full" delay={0.06}>
          <section className="panel h-full p-6">
            <PanelHeader icon="play" title="Continue watching" />

            {continueWatching.isLoading ? (
              <div className="mt-5 space-y-3">
                <Skeleton className="h-20 w-full rounded-panel" variant="rectangular" />
                <Skeleton className="h-20 w-full rounded-panel" variant="rectangular" />
              </div>
            ) : resumeItems.length > 0 ? (
              <ul className="mt-5 space-y-3">
                {resumeItems.slice(0, 3).map((item) => (
                  <li key={item.video.id}>
                    <Link
                      to={`/portal/my-courses/${item.course.id}`}
                      className="group flex items-center gap-4 rounded-panel border border-slate-200/80 bg-white p-4 transition-all duration-300 hover:border-brand-200 hover:shadow-soft"
                    >
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-soft bg-brand-50 text-brand-600 transition-colors group-hover:bg-brand-600 group-hover:text-white">
                        <Icon name="play" size={16} />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium text-slate-900">
                          {item.video.title}
                        </p>
                        <p className="truncate text-xs text-slate-500">{item.course.title}</p>
                        <p className="mt-1 text-xs font-medium text-brand-600">
                          {Math.floor(item.secondsWatched / 60)} min watched · Resume
                        </p>
                      </div>
                      <Icon
                        name="arrow-right"
                        size={16}
                        className="shrink-0 text-slate-300 transition-transform group-hover:translate-x-0.5 group-hover:text-brand-500"
                      />
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <EmptyHint icon="video" text="No videos watched yet." />
            )}
          </section>
        </Reveal>
      </div>

      {/* ---------------- Achievements ---------------- */}
      <Reveal>
        <section className="panel p-6">
          <PanelHeader
            icon="award"
            title="Achievements"
            action={
              <span className="text-xs font-medium text-slate-400">
                {earnedCount} of {achievements.length} earned
              </span>
            }
          />
          <div className="mt-7 grid grid-cols-2 gap-6 sm:grid-cols-3 lg:grid-cols-5">
            {achievements.map((achievement) => (
              <AchievementBadge key={achievement.id} achievement={achievement} />
            ))}
          </div>
        </section>
      </Reveal>

      {/* ---------------- Course progress ---------------- */}
      {list.length > 0 && (
        <Reveal>
          <section className="panel p-6">
            <PanelHeader
              icon="chart"
              title="Course progress"
              action={
                <Link to="/portal/my-courses" className="link-arrow text-xs">
                  View all
                </Link>
              }
            />
            <ul className="mt-5 space-y-4">
              {list.slice(0, 4).map((enrollment) => (
                <li key={enrollment.id}>
                  <Link
                    to={`/portal/my-courses/${enrollment.courseId}`}
                    className="block rounded-panel px-1 py-1 transition-colors hover:bg-slate-50"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <p className="truncate text-sm font-medium text-slate-900">
                        {enrollment.course.title}
                      </p>
                      <span className="shrink-0 text-xs font-semibold tabular-nums text-slate-500">
                        {enrollment.progress}%
                      </span>
                    </div>
                    <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="h-full rounded-full bg-gradient-brand transition-[width] duration-700 ease-emphasized"
                        style={{ width: `${Math.max(2, enrollment.progress)}%` }}
                      />
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        </Reveal>
      )}

      {/* ---------------- Recent activity ---------------- */}
      <Reveal>
        <section className="panel p-6">
          <PanelHeader
            icon="bell"
            title="Recent activity"
            action={
              <Link to="/portal/notifications" className="link-arrow text-xs">
                View all
              </Link>
            }
          />

          {notifications.isLoading ? (
            <div className="mt-5 space-y-3">
              <Skeleton className="h-14 w-full rounded-panel" variant="rectangular" />
              <Skeleton className="h-14 w-full rounded-panel" variant="rectangular" />
            </div>
          ) : recentNotifications.length > 0 ? (
            <ol className="mt-5 space-y-0">
              {recentNotifications.slice(0, 5).map((notification, index, all) => (
                <li key={notification.id} className="relative flex gap-4 pb-5 last:pb-0">
                  {index < all.length - 1 && (
                    <span className="absolute left-[11px] top-6 h-full w-px bg-slate-200" />
                  )}
                  <span
                    className={`relative z-10 mt-1.5 h-[22px] w-[22px] shrink-0 rounded-full border-4 border-white ${
                      notification.readAt ? 'bg-slate-300' : 'bg-brand-500'
                    }`}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <p className="truncate text-sm font-medium text-slate-900">
                        {notification.title}
                      </p>
                      <span className="shrink-0 text-xs text-slate-400">
                        {formatDateTime(notification.createdAt)}
                      </span>
                    </div>
                    {notification.message && (
                      <p className="mt-0.5 line-clamp-2 text-xs leading-5 text-slate-500">
                        {notification.message}
                      </p>
                    )}
                  </div>
                </li>
              ))}
            </ol>
          ) : (
            <EmptyHint icon="bell" text="No notifications yet." />
          )}
        </section>
      </Reveal>
    </div>
  );
}

function PanelHeader({
  icon,
  title,
  action,
}: {
  icon: Parameters<typeof Icon>[0]['name'];
  title: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex items-center justify-between gap-3">
      <h2 className="flex items-center gap-2.5 text-base font-semibold text-slate-900">
        <span className="flex h-8 w-8 items-center justify-center rounded-soft bg-brand-50 text-brand-600">
          <Icon name={icon} size={16} />
        </span>
        {title}
      </h2>
      {action}
    </div>
  );
}

function EmptyHint({
  icon,
  text,
}: {
  icon: Parameters<typeof Icon>[0]['name'];
  text: string;
}) {
  return (
    <div className="mt-5 flex flex-col items-center justify-center rounded-panel border border-dashed border-slate-200 py-10 text-center">
      <span className="flex h-11 w-11 items-center justify-center rounded-panel bg-slate-50 text-slate-300">
        <Icon name={icon} size={20} />
      </span>
      <p className="mt-3 text-sm text-slate-500">{text}</p>
    </div>
  );
}
