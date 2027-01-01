import { useQuery, useMutation } from '@tanstack/react-query';
import { httpGet } from '@/lib/axios';
import { customerHttpPost } from '@/lib/customer-axios';
import type {
  CourseAccessInvitationDetail,
  AcceptInvitationResult,
} from '@/types';

export function useInvitation(token: string | undefined) {
  return useQuery({
    queryKey: ['invitation', token],
    queryFn: () => httpGet<CourseAccessInvitationDetail>(`/invitations/${token}`),
    enabled: Boolean(token),
    retry: false,
  });
}

export function useAcceptInvitation() {
  return useMutation({
    mutationFn: (token: string) =>
      customerHttpPost<AcceptInvitationResult>(`/invitations/${token}/accept`, {}),
  });
}
