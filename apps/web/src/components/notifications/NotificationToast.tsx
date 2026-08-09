import { useEffect, useRef } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useToast } from '@/components/ui/Toast';
import { customerHttpGet } from '@/lib/customer-axios';
import type { Paginated, PortalNotification } from '@/types';

const POLL_INTERVAL_MS = 30 * 1000;

export function NotificationToast() {
  const toast = useToast();
  const seenIds = useRef<Set<string> | null>(null);

  const notifications = useQuery({
    queryKey: ['portal', 'notifications', 'poll'],
    queryFn: () =>
      customerHttpGet<Paginated<PortalNotification>>('/notifications', {
        params: { pageSize: 10 },
      }),
    refetchInterval: POLL_INTERVAL_MS,
  });

  useEffect(() => {
    const list = notifications.data?.data ?? [];

    if (notifications.isLoading || list.length === 0) {
      return;
    }

    if (seenIds.current === null) {
      seenIds.current = new Set(list.map((notification) => notification.id));
      return;
    }

    const seen = seenIds.current;
    const fresh = list.filter(
      (notification) => !notification.readAt && !seen.has(notification.id),
    );

    fresh.forEach((notification) => {
      seen.add(notification.id);
      toast.info(notification.title);
    });
  }, [notifications.data, notifications.isLoading, toast]);

  return null;
}
