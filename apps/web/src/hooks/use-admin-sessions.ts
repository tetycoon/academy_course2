import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { httpGet, httpPost, httpPatch, httpDelete } from '@/lib/axios';
import type {
  CreateSessionInput,
  Paginated,
  SessionListItem,
  SessionStatusType,
  UpdateSessionInput,
} from '@/types';

const SESSIONS_ADMIN_KEY = ['admin', 'sessions'];

export interface SessionListParams {
  page?: number;
  pageSize?: number;
  courseId?: string;
  trainerId?: string;
  batchId?: string;
  status?: SessionStatusType;
  search?: string;
}

export function useAdminSessions(params: SessionListParams) {
  return useQuery({
    queryKey: [...SESSIONS_ADMIN_KEY, params],
    queryFn: () => httpGet<Paginated<SessionListItem>>('/sessions', { params }),
    placeholderData: (previous) => previous,
  });
}

export function useAdminSessionMutations() {
  const queryClient = useQueryClient();
  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: SESSIONS_ADMIN_KEY });
    queryClient.invalidateQueries({ queryKey: ['portal', 'sessions'] });
  };

  const createSession = useMutation({
    mutationFn: (input: CreateSessionInput) => httpPost('/sessions', input),
    onSuccess: invalidate,
  });

  const updateSession = useMutation({
    mutationFn: ({ id, input }: { id: string; input: UpdateSessionInput }) =>
      httpPatch(`/sessions/${id}`, input),
    onSuccess: invalidate,
  });

  const deleteSession = useMutation({
    mutationFn: (id: string) => httpDelete(`/sessions/${id}`),
    onSuccess: invalidate,
  });

  const sendReminder = useMutation({
    mutationFn: (id: string) => httpPost(`/sessions/${id}/remind`),
    onSuccess: invalidate,
  });

  return { createSession, updateSession, deleteSession, sendReminder };
}
