import { StatusBadge } from '@/components/admin/StatusBadge';
import { Skeleton } from '@/components/ui/Skeleton';
import { useToast } from '@/components/ui/Toast';
import {
  useMarkNotificationRead,
  useMyNotifications,
} from '@/hooks/use-portal';
import { formatDateTime } from '@/lib/format';

export default function PortalNotifications() {
  const toast = useToast();
  const notifications = useMyNotifications(50);
  const markRead = useMarkNotificationRead();

  const list = notifications.data?.data ?? [];

  const handleMarkRead = (id: string) => {
    markRead.mutate(id, {
      onError: () => toast.error('Failed to mark notification as read'),
    });
  };

  const markAllRead = () => {
    const unread = list.filter((notification) => !notification.readAt);
    unread.forEach((notification) => markRead.mutate(notification.id));
  };

  return (
    <div className="space-y-6">
      <section className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Notifications</h1>
          <p className="mt-1 text-sm text-slate-500">
            Updates about your courses, sessions, and certificates.
          </p>
        </div>
        {list.some((notification) => !notification.readAt) && (
          <button
            type="button"
            onClick={markAllRead}
            disabled={markRead.isPending}
            className="btn border border-slate-300 px-4 py-2 text-sm text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            Mark all as read
          </button>
        )}
      </section>

      {notifications.isLoading ? (
        <div className="space-y-3">
          <Skeleton className="h-16 w-full rounded-2xl" />
          <Skeleton className="h-16 w-full rounded-2xl" />
        </div>
      ) : list.length > 0 ? (
        <ul className="divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-card">
          {list.map((notification) => (
            <li
              key={notification.id}
              className={`flex items-center gap-4 px-5 py-4 ${
                notification.readAt ? 'bg-white' : 'bg-brand-50/50'
              }`}
            >
              <span
                className={`h-2.5 w-2.5 shrink-0 rounded-full ${
                  notification.readAt ? 'bg-slate-200' : 'bg-brand-500'
                }`}
              />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="font-medium text-slate-900">
                    {notification.title}
                  </p>
                  <StatusBadge status={notification.type} />
                </div>
                {notification.message && (
                  <p className="mt-0.5 text-sm text-slate-500">
                    {notification.message}
                  </p>
                )}
                <p className="mt-0.5 text-xs text-slate-400">
                  {formatDateTime(notification.sentAt ?? notification.createdAt)}
                </p>
              </div>
              {!notification.readAt && (
                <button
                  type="button"
                  onClick={() => handleMarkRead(notification.id)}
                  disabled={markRead.isPending}
                  className="btn border border-slate-300 px-3 py-1.5 text-xs text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                >
                  Mark read
                </button>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p className="rounded-2xl border border-slate-200 bg-white p-12 text-center text-slate-500">
          No notifications yet.
        </p>
      )}
    </div>
  );
}
