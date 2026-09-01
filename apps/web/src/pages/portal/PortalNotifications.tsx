import { StatusBadge } from '@/components/admin/StatusBadge';
import { Skeleton } from '@/components/ui/Skeleton';
import { useToast } from '@/components/ui/Toast';
import { Icon, type IconName } from '@/components/ui/Icon';
import { PortalPageHeader } from '@/components/portal/PortalPageHeader';
import { useMarkNotificationRead, useMyNotifications } from '@/hooks/use-portal';
import { formatDateTime } from '@/lib/format';

/** Notification type → icon + tint, so the feed is scannable at a glance. */
const TYPE_STYLES: Record<string, { icon: IconName; tint: string; text: string }> = {
  OTP: { icon: 'shield', tint: 'bg-slate-100', text: 'text-slate-600' },
  PAYMENT: { icon: 'briefcase', tint: 'bg-emerald-50', text: 'text-emerald-600' },
  ENROLLMENT: { icon: 'book', tint: 'bg-surface-brand', text: 'text-brand-600' },
  SESSION: { icon: 'calendar', tint: 'bg-surface-violet', text: 'text-violet-600' },
  CERTIFICATE: { icon: 'award', tint: 'bg-amber-50', text: 'text-amber-600' },
  NEW_COURSE: { icon: 'sparkles', tint: 'bg-surface-cyan', text: 'text-cyan-600' },
};

function styleFor(type: string) {
  return TYPE_STYLES[type] ?? { icon: 'bell' as IconName, tint: 'bg-slate-100', text: 'text-slate-500' };
}

export default function PortalNotifications() {
  const toast = useToast();
  const notifications = useMyNotifications(50);
  const markRead = useMarkNotificationRead();

  const list = notifications.data?.data ?? [];
  const unreadCount = list.filter((notification) => !notification.readAt).length;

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
      <PortalPageHeader
        title="Notifications"
        description="Updates about your courses, sessions and certificates."
        action={
          unreadCount > 0 ? (
            <button
              type="button"
              onClick={markAllRead}
              disabled={markRead.isPending}
              className="btn-secondary px-4 py-2.5 text-sm"
            >
              <Icon name="check" size={15} />
              Mark all as read
              <span className="ml-1 rounded-full bg-brand-100 px-1.5 text-[11px] font-semibold tabular-nums text-brand-700">
                {unreadCount}
              </span>
            </button>
          ) : undefined
        }
      />

      {notifications.isLoading ? (
        <div className="space-y-3">
          <Skeleton className="h-20 w-full rounded-panel" variant="rectangular" />
          <Skeleton className="h-20 w-full rounded-panel" variant="rectangular" />
        </div>
      ) : list.length > 0 ? (
        <ul className="table-shell divide-y divide-slate-100">
          {list.map((notification) => {
            const style = styleFor(notification.type);
            const isUnread = !notification.readAt;

            return (
              <li
                key={notification.id}
                className={`flex items-start gap-4 px-5 py-4 transition-colors ${
                  isUnread ? 'bg-brand-50/40' : 'bg-white hover:bg-slate-50/60'
                }`}
              >
                <span
                  className={`relative mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-panel ${style.tint} ${style.text}`}
                >
                  <Icon name={style.icon} size={18} />
                  {isUnread && (
                    <span className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full border-2 border-white bg-brand-500" />
                  )}
                </span>

                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p
                      className={`text-sm ${
                        isUnread ? 'font-semibold text-slate-900' : 'font-medium text-slate-700'
                      }`}
                    >
                      {notification.title}
                    </p>
                    <StatusBadge status={notification.type} />
                  </div>
                  {notification.message && (
                    <p className="mt-1 text-sm leading-6 text-slate-500">{notification.message}</p>
                  )}
                  <p className="mt-1 text-xs text-slate-400">
                    {formatDateTime(notification.sentAt ?? notification.createdAt)}
                  </p>
                </div>

                {isUnread && (
                  <button
                    type="button"
                    onClick={() => handleMarkRead(notification.id)}
                    disabled={markRead.isPending}
                    className="btn-ghost shrink-0 px-3 py-1.5 text-xs"
                  >
                    Mark read
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      ) : (
        <div className="card-surface p-14 text-center">
          <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-panel bg-slate-50 text-slate-300">
            <Icon name="bell" size={26} />
          </span>
          <p className="mt-5 text-lg font-semibold text-slate-900">No notifications yet</p>
          <p className="mt-1.5 text-sm text-slate-500">
            We&apos;ll let you know when something happens with your courses.
          </p>
        </div>
      )}
    </div>
  );
}
