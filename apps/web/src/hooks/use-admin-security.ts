import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { httpDelete, httpGet, httpPost } from '@/lib/axios';
import type { AuthSessionSummary, BlockedIp, CreateBlockedIpInput, Paginated } from '@/types';

const SESSIONS_KEY = ['admin', 'auth-sessions'];
const BLOCKED_IPS_KEY = ['admin', 'blocked-ips'];

export function useAdminAuthSessions(params: { page?: number; pageSize?: number; includeRevoked?: boolean }) {
  return useQuery({
    queryKey: [...SESSIONS_KEY, params],
    queryFn: () => httpGet<Paginated<AuthSessionSummary>>('/auth/sessions', { params }),
    placeholderData: (previous) => previous,
  });
}

export function useAdminBlockedIps(params: { page?: number; pageSize?: number; includeExpired?: boolean }) {
  return useQuery({
    queryKey: [...BLOCKED_IPS_KEY, params],
    queryFn: () => httpGet<Paginated<BlockedIp>>('/security/blocked-ips', { params }),
    placeholderData: (previous) => previous,
  });
}

export function useAdminSecurityMutations() {
  const queryClient = useQueryClient();

  const revokeSession = useMutation({
    mutationFn: (id: string) => httpDelete(`/auth/sessions/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: SESSIONS_KEY });
      // A revocation is itself an audited event.
      queryClient.invalidateQueries({ queryKey: ['admin', 'audit-log'] });
    },
  });

  const blockIp = useMutation({
    mutationFn: (input: CreateBlockedIpInput) => httpPost('/security/blocked-ips', input),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: BLOCKED_IPS_KEY });
      queryClient.invalidateQueries({ queryKey: ['admin', 'audit-log'] });
    },
  });

  const unblockIp = useMutation({
    mutationFn: (id: string) => httpDelete(`/security/blocked-ips/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: BLOCKED_IPS_KEY });
      queryClient.invalidateQueries({ queryKey: ['admin', 'audit-log'] });
    },
  });

  return { revokeSession, blockIp, unblockIp };
}
