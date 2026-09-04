import { useQuery } from '@tanstack/react-query';
import { httpGet } from '@/lib/axios';
import type { AuditLogEntry, Paginated } from '@/types';

const AUDIT_LOG_KEY = ['admin', 'audit-log'];

export interface AuditLogListParams {
  page?: number;
  pageSize?: number;
  actorRole?: 'ADMIN' | 'CUSTOMER';
  action?: string;
  success?: boolean;
  search?: string;
  from?: string;
  to?: string;
}

export function useAdminAuditLog(params: AuditLogListParams) {
  return useQuery({
    queryKey: [...AUDIT_LOG_KEY, params],
    queryFn: () => httpGet<Paginated<AuditLogEntry>>('/audit-log', { params }),
    placeholderData: (previous) => previous,
  });
}

export function useAdminAuditLogActions() {
  return useQuery({
    queryKey: [...AUDIT_LOG_KEY, 'actions'],
    queryFn: () => httpGet<string[]>('/audit-log/actions'),
    staleTime: 5 * 60 * 1000,
  });
}
