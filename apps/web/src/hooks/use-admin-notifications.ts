import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { httpGet, httpPost } from '@/lib/axios';
import type {
  NotificationChannelType,
  NotificationListItem,
  NotificationStatusType,
  NotificationTypeType,
  Paginated,
  SendNotificationInput,
} from '@/types';

const NOTIFICATIONS_ADMIN_KEY = ['admin', 'notifications'];

export interface NotificationListParams {
  page?: number;
  pageSize?: number;
  type?: NotificationTypeType;
  channel?: NotificationChannelType;
  status?: NotificationStatusType;
  search?: string;
}

export function useAdminNotifications(params: NotificationListParams) {
  return useQuery({
    queryKey: [...NOTIFICATIONS_ADMIN_KEY, params],
    queryFn: () =>
      httpGet<Paginated<NotificationListItem>>('/notifications', { params }),
    placeholderData: (previous) => previous,
  });
}

export function useAdminNotificationMutations() {
  const queryClient = useQueryClient();
  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: NOTIFICATIONS_ADMIN_KEY });
  };

  const sendNotification = useMutation({
    mutationFn: (input: SendNotificationInput) =>
      httpPost('/notifications/send', input),
    onSuccess: invalidate,
  });

  return { sendNotification };
}
