import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { httpGet, httpPatch } from '@/lib/axios';
import type { Paginated, PaymentListItem, PaymentStatusType } from '@/types';

const PAYMENTS_ADMIN_KEY = ['admin', 'payments'];

export interface PaymentListParams {
  page?: number;
  pageSize?: number;
  status?: PaymentStatusType;
  search?: string;
}

export function useAdminPayments(params: PaymentListParams) {
  return useQuery({
    queryKey: [...PAYMENTS_ADMIN_KEY, params],
    queryFn: () =>
      httpGet<Paginated<PaymentListItem>>('/payments', { params }),
    placeholderData: (previous) => previous,
  });
}

export function useAdminPaymentMutations() {
  const queryClient = useQueryClient();
  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: PAYMENTS_ADMIN_KEY });
  };

  const refundPayment = useMutation({
    mutationFn: (id: string) => httpPatch(`/payments/${id}/refund`),
    onSuccess: invalidate,
  });

  return { refundPayment };
}
