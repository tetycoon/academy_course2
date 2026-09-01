import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { StatusBadge } from '@/components/admin/StatusBadge';
import { Skeleton } from '@/components/ui/Skeleton';
import { Icon } from '@/components/ui/Icon';
import { useToast } from '@/components/ui/Toast';
import { useMarkNotificationRead, useMyNotifications } from '@/hooks/use-portal';
import { useReducedMotion } from '@/hooks/use-reduced-motion';
import { formatDateTime } from '@/lib/format';

export function NotificationDropdown() {
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const notifications = useMyNotifications(5);
  const markRead = useMarkNotificationRead();
  const reducedMotion = useReducedMotion();

  const list = notifications.data?.data ?? [];
  const unreadCount = list.filter((notification) => !notification.readAt).length;

  useEffect(() => {
    if (!open) {
      return;
    }

    function handleClickOutside(event: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    }

    function handleEscape(event: KeyboardEvent) {
      if (event.key === 'Escape') setOpen(false);
    }

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [open]);

  const handleMarkRead = (id: string) => {
    markRead.mutate(id, {
      onError: () => toast.error('Failed to mark notification as read'),
    });
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((current) => !current)}
        className="relative flex h-10 w-10 items-center justify-center rounded-soft border border-slate-200 bg-white text-slate-600 transition-colors hover:border-brand-200 hover:text-brand-700"
        aria-label={
          unreadCount > 0 ? `Notifications, ${unreadCount} unread` : 'Notifications'
        }
        aria-expanded={open}
        aria-haspopup="true"
      >
        <Icon name="bell" size={18} />
        {unreadCount > 0 && (
          <span className="absolute -right-1 -top-1 flex h-[1.125rem] min-w-[1.125rem] items-center justify-center rounded-full bg-brand-600 px-1 text-[10px] font-bold text-white ring-2 ring-white">
            {unreadCount}
          </span>
        )}
      </button>

      <AnimatePresence>
        {open && (
        <motion.div
          initial={reducedMotion ? false : { opacity: 0, y: -8, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={reducedMotion ? undefined : { opacity: 0, y: -6, scale: 0.98 }}
          transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
          className="absolute right-0 z-50 mt-2 w-80 max-w-[calc(100vw-2rem)] overflow-hidden rounded-surface border border-slate-200/70 bg-white shadow-depth"
        >
          <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
            <p className="text-sm font-semibold text-slate-900">
              Notifications
            </p>
            <Link
              to="/portal/notifications"
              onClick={() => setOpen(false)}
              className="text-xs font-medium text-brand-600 hover:underline"
            >
              View all
            </Link>
          </div>

          <div className="max-h-80 overflow-y-auto">
            {notifications.isLoading ? (
              <div className="space-y-3 p-4">
                <Skeleton className="h-12 w-full rounded-panel" variant="rectangular" />
                <Skeleton className="h-12 w-full rounded-panel" variant="rectangular" />
              </div>
            ) : list.length > 0 ? (
              <ul className="divide-y divide-slate-100">
                {list.map((notification) => (
                  <li key={notification.id}>
                    <button
                      type="button"
                      onClick={() => handleMarkRead(notification.id)}
                      className={`flex w-full items-start gap-3 px-4 py-3 text-left transition-colors hover:bg-slate-50 ${
                        notification.readAt ? '' : 'bg-brand-50/50'
                      }`}
                    >
                      <span
                        className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${
                          notification.readAt ? 'bg-slate-200' : 'bg-brand-500'
                        }`}
                      />
                      <span className="min-w-0 flex-1">
                        <span className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-medium text-slate-900">
                            {notification.title}
                          </span>
                          <StatusBadge status={notification.type} />
                        </span>
                        {notification.message && (
                          <span className="mt-0.5 block text-xs text-slate-500">
                            {notification.message}
                          </span>
                        )}
                        <span className="mt-0.5 block text-[11px] text-slate-400">
                          {formatDateTime(
                            notification.sentAt ?? notification.createdAt,
                          )}
                        </span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="px-4 py-10 text-center text-sm text-slate-500">
                No notifications yet.
              </p>
            )}
          </div>
        </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
