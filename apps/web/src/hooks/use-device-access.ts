import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { customerHttpGet, customerHttpPost } from '@/lib/customer-axios';
import { httpGet, httpPost } from '@/lib/axios';
import type {
  DeviceAccessRequest,
  DeviceAccessRequestStatus,
  Paginated,
} from '@/types';

const ADMIN_KEY = ['admin', 'device-access-requests'];

/** Error code the API returns when a completed course is opened elsewhere. */
export const DEVICE_LOCKED_CODE = 'COURSE_DEVICE_LOCKED';

/**
 * Recognises the device lock in an API error so the portal can show the
 * "request access" screen instead of a generic failure. Matches on the code
 * rather than the message, which is wording and may change.
 */
export function readDeviceLock(error: unknown): { enrollmentId?: string } | null {
  if (!error || typeof error !== 'object' || !('response' in error)) return null;

  const data = (error as { response?: { status?: number; data?: Record<string, unknown> } })
    .response;

  if (data?.status !== 403 || data?.data?.code !== DEVICE_LOCKED_CODE) return null;

  return { enrollmentId: data.data.enrollmentId as string | undefined };
}

// ---------------------------------------------------------------------------
// Student
// ---------------------------------------------------------------------------

export function useRequestDeviceAccess() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (enrollmentId: string) =>
      customerHttpPost<DeviceAccessRequest>(
        `/enrollments/${enrollmentId}/device-access-requests`,
        {},
      ),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['portal', 'device-access-requests'] });
    },
  });
}

export function useMyDeviceAccessRequests() {
  return useQuery({
    queryKey: ['portal', 'device-access-requests'],
    queryFn: () =>
      customerHttpGet<{ data: DeviceAccessRequest[] }>('/device-access-requests/my'),
  });
}

// ---------------------------------------------------------------------------
// Admin
// ---------------------------------------------------------------------------

export function useAdminDeviceAccessRequests(params: {
  status?: DeviceAccessRequestStatus;
  page?: number;
  pageSize?: number;
}) {
  return useQuery({
    queryKey: [...ADMIN_KEY, params],
    queryFn: () =>
      httpGet<Paginated<DeviceAccessRequest>>('/admin/device-access-requests', { params }),
    placeholderData: (previous) => previous,
  });
}

export function useDeviceAccessDecisions() {
  const queryClient = useQueryClient();
  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ADMIN_KEY });
    // Approving rebinds an enrollment and is itself an audited action.
    void queryClient.invalidateQueries({ queryKey: ['admin', 'audit-log'] });
  };

  const approve = useMutation({
    mutationFn: ({ id, note }: { id: string; note?: string }) =>
      httpPost(`/admin/device-access-requests/${id}/approve`, { note }),
    onSuccess: invalidate,
  });

  const reject = useMutation({
    mutationFn: ({ id, note }: { id: string; note?: string }) =>
      httpPost(`/admin/device-access-requests/${id}/reject`, { note }),
    onSuccess: invalidate,
  });

  return { approve, reject };
}
