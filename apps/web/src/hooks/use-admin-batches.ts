import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { httpGet, httpPost, httpPatch, httpDelete } from '@/lib/axios';
import type {
  AssignBatchCustomersInput,
  BatchListItem,
  CreateBatchInput,
  UpdateBatchInput,
} from '@/types';

const BATCHES_ADMIN_KEY = ['admin', 'batches'];

export interface BatchListParams {
  courseId?: string;
  search?: string;
}

export function useAdminBatches(params: BatchListParams = {}) {
  return useQuery({
    queryKey: [...BATCHES_ADMIN_KEY, params],
    queryFn: () =>
      httpGet<{ data: BatchListItem[]; meta: { total: number } }>('/batches', {
        params,
      }),
    placeholderData: (previous) => previous,
  });
}

export function useAdminBatchMutations() {
  const queryClient = useQueryClient();
  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: BATCHES_ADMIN_KEY });
  };

  const createBatch = useMutation({
    mutationFn: (input: CreateBatchInput) => httpPost('/batches', input),
    onSuccess: invalidate,
  });

  const updateBatch = useMutation({
    mutationFn: ({ id, input }: { id: string; input: UpdateBatchInput }) =>
      httpPatch(`/batches/${id}`, input),
    onSuccess: invalidate,
  });

  const deleteBatch = useMutation({
    mutationFn: (id: string) => httpDelete(`/batches/${id}`),
    onSuccess: invalidate,
  });

  const assignCustomers = useMutation({
    mutationFn: ({ id, input }: { id: string; input: AssignBatchCustomersInput }) =>
      httpPost(`/batches/${id}/assign`, input),
    onSuccess: invalidate,
  });

  return { createBatch, updateBatch, deleteBatch, assignCustomers };
}
