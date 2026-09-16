import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { httpGet, httpPost, httpPatch, httpDelete } from '@/lib/axios';
import type {
  CustomerListItem,
  CustomerDetail,
  Paginated,
  UpdateCustomerInput,
  CreateInviteCustomerInput,
  ImportCustomersInput,
  ImportCustomersResult,
} from '@/types';

const CUSTOMERS_ADMIN_KEY = ['admin', 'customers'];
const ENROLLMENTS_ADMIN_KEY = ['admin', 'enrollments'];

export interface CustomerListParams {
  page?: number;
  pageSize?: number;
  search?: string;
}

export function useAdminCustomers(params: CustomerListParams) {
  return useQuery({
    queryKey: [...CUSTOMERS_ADMIN_KEY, params],
    queryFn: () =>
      httpGet<Paginated<CustomerListItem>>('/customers', { params }),
    placeholderData: (previous) => previous,
  });
}

export function useAdminCustomer(id: string | undefined) {
  return useQuery({
    queryKey: ['admin', 'customer', id],
    queryFn: () => httpGet<CustomerDetail>(`/customers/${id}`),
    enabled: !!id,
  });
}

export function useAdminCustomerMutations() {
  const queryClient = useQueryClient();
  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: CUSTOMERS_ADMIN_KEY });
    queryClient.invalidateQueries({ queryKey: ['admin', 'customer'] });
    queryClient.invalidateQueries({ queryKey: ENROLLMENTS_ADMIN_KEY });
  };

  const updateCustomer = useMutation({
    mutationFn: ({ id, input }: { id: string; input: UpdateCustomerInput }) =>
      httpPatch(`/customers/${id}`, input),
    onSuccess: invalidate,
  });

  const deleteCustomer = useMutation({
    mutationFn: (id: string) => httpDelete(`/customers/${id}`),
    onSuccess: invalidate,
  });

  const inviteCustomer = useMutation({
    mutationFn: (input: CreateInviteCustomerInput) =>
      httpPost<{ customer: CustomerListItem; enrollment: unknown; isNewCustomer: boolean; isNewEnrollment: boolean; invitationSent: boolean }>(
        '/customers/invite',
        input,
      ),
    onSuccess: invalidate,
  });

  const importCustomers = useMutation({
    mutationFn: (input: ImportCustomersInput) =>
      httpPost<ImportCustomersResult>('/customers/import', input),
    onSuccess: invalidate,
  });

  return { updateCustomer, deleteCustomer, inviteCustomer, importCustomers };
}
