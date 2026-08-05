import { Link } from 'react-router-dom';
import { Skeleton } from '@/components/ui/Skeleton';
import { StatusBadge } from '@/components/admin/StatusBadge';
import { useCustomerStore } from '@/store/customer-store';
import {
  useContinueWatching,
  useMyEnrollments,
  useMyNotifications,
  useUpcomingSessions,
} from '@/hooks/use-portal';
import { formatDateTime } from '@/lib/format';

export default function PortalDashboard() {
  const { customer } = useCustomerStore();
  const enrollments = useMyEnrollments();
  const sessions = useUpcomingSessions();
  const continueWatching = useContinueWatching();
  const notifications = useMyNotifications(5);

  const list = enrollments.data?.data ?? [];
  const activeCount = list.filter((enrollment) => enrollment.status === 'ACTIVE')
    .length;
  const completedCount = list.filter(
    (enrollment) => enrollment.status === 'COMPLETED',
  ).length;

  return (
    <div className="space-y-6">
      <section>
        <h1 className="text-2xl font-bold text-slate-900">
          Welcome back, {customer?.name ?? 'there'}
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Last login:{' '}
          {customer?.lastLoginAt
            ? formatDateTime(customer.lastLoginAt)
            : 'First time here'}
        </p>
      </section>

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { label: 'Enrolled Courses', value: enrollments.data?.meta.total },
          { label: 'Active', value: activeCount },
          { label: 'Completed', value: completedCount },
          {
            label: 'Unread Notifications',
            value:
              notifications.data?.data.filter((item) => !item.readAt).length ?? 0,
          },
        ].map((stat) => (
          <div
            key={stat.label}
            className="rounded-2xl border border-slate-200 bg-white p-5 shadow-card"
          >
            {enrollments.isLoading ? (
              <Skeleton className="h-8 w-12" />
            ) : (
              <p className="text-3xl font-bold text-slate-900">
                {stat.value ?? 0}
              </p>
            )}
            <p className="mt-1 text-sm text-slate-500">{stat.label}</p>
          </div>
        ))}
      </section>

      <section className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-card">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-semibold text-slate-900">Upcoming Live Sessions</h2>
            <Link
              to="/portal/my-courses"
              className="text-sm font-medium text-brand-600 hover:underline"
            >
              View courses
            </Link>
          </div>

          {sessions.isLoading ? (
            <div className="space-y-3">
              <Skeleton className="h-20 w-full" />
              <Skeleton className="h-20 w-full" />
            </div>
          ) : sessions.data && sessions.data.data.length > 0 ? (
            <ul className="space-y-3">
              {sessions.data.data.slice(0, 3).map((session) => (
                <li
                  key={session.id}
                  className="flex items-center justify-between gap-4 rounded-xl border border-slate-100 p-4"
                >
                  <div className="min-w-0">
                    <p className="truncate font-medium text-slate-900">
                      {session.title}
                    </p>
                    <p className="text-sm text-slate-500">
                      {formatDateTime(session.scheduledAt)}
                      {session.trainer ? ` · ${session.trainer.name}` : ''}
                    </p>
                  </div>
                  <a
                    href={session.meetingLink}
                    target="_blank"
                    rel="noreferrer"
                    className="btn shrink-0 bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700"
                  >
                    Join
                  </a>
                </li>
              ))}
            </ul>
          ) : (
            <p className="py-8 text-center text-sm text-slate-500">
              No upcoming live sessions.
            </p>
          )}
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-card">
          <h2 className="mb-4 font-semibold text-slate-900">Continue Watching</h2>

          {continueWatching.isLoading ? (
            <div className="space-y-3">
              <Skeleton className="h-20 w-full" />
              <Skeleton className="h-20 w-full" />
            </div>
          ) : continueWatching.data &&
            continueWatching.data.data.length > 0 ? (
            <ul className="space-y-3">
              {continueWatching.data.data.slice(0, 3).map((item) => (
                <li key={item.video.id}>
                  <Link
                    to={`/portal/my-courses/${item.course.id}`}
                    className="block rounded-xl border border-slate-100 p-4 transition-colors hover:bg-slate-50"
                  >
                    <p className="truncate text-sm font-medium text-slate-900">
                      {item.video.title}
                    </p>
                    <p className="truncate text-xs text-slate-500">
                      {item.course.title}
                    </p>
                    <p className="mt-1 text-xs text-brand-600">
                      {Math.floor(item.secondsWatched / 60)} min watched · Resume
                    </p>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="py-8 text-center text-sm text-slate-500">
              No videos watched yet.
            </p>
          )}
        </div>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-card">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-semibold text-slate-900">Recent Notifications</h2>
          <Link
            to="/portal/notifications"
            className="text-sm font-medium text-brand-600 hover:underline"
          >
            View all
          </Link>
        </div>

        {notifications.isLoading ? (
          <div className="space-y-3">
            <Skeleton className="h-14 w-full" />
            <Skeleton className="h-14 w-full" />
          </div>
        ) : notifications.data && notifications.data.data.length > 0 ? (
          <ul className="divide-y divide-slate-100">
            {notifications.data.data.slice(0, 5).map((notification) => (
              <li key={notification.id} className="flex items-center gap-3 py-3">
                <span
                  className={`h-2 w-2 shrink-0 rounded-full ${
                    notification.readAt ? 'bg-slate-200' : 'bg-brand-500'
                  }`}
                />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-slate-900">
                    {notification.title}
                  </p>
                  {notification.message && (
                    <p className="line-clamp-1 text-xs text-slate-500">
                      {notification.message}
                    </p>
                  )}
                </div>
                <StatusBadge status={notification.type} />
                <span className="shrink-0 text-xs text-slate-400">
                  {formatDateTime(notification.createdAt)}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="py-8 text-center text-sm text-slate-500">
            No notifications yet.
          </p>
        )}
      </section>

      <section className="flex flex-wrap gap-3">
        <Link
          to="/portal/available-courses"
          className="btn bg-brand-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-brand-700"
        >
          Browse Courses
        </Link>
        <Link
          to="/portal/certificates"
          className="btn border border-slate-300 px-5 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          My Certificates
        </Link>
      </section>
    </div>
  );
}
