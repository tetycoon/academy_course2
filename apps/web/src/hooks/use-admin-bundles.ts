import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { httpDelete, httpGet, httpPatch, httpPost } from '@/lib/axios';
import type {
  AdminBundleListItem,
  CreateBundleInput,
  CourseStatus,
  Paginated,
  UpdateBundleInput,
} from '@/types';

const BUNDLES_ADMIN_KEY = ['admin', 'bundles'];

export function useAdminBundles(
  params: {
    page?: number;
    pageSize?: number;
    search?: string;
    status?: CourseStatus;
  } = {},
) {
  return useQuery({
    queryKey: [...BUNDLES_ADMIN_KEY, params],
    queryFn: () =>
      httpGet<Paginated<AdminBundleListItem>>('/bundles/admin', { params }),
    placeholderData: (previous) => previous,
  });
}

export function useAdminBundle(id: string | undefined) {
  return useQuery({
    queryKey: ['admin', 'bundle', id],
    queryFn: () => httpGet<AdminBundleListItem>(`/bundles/admin/${id}`),
    enabled: !!id,
  });
}

export function useAdminBundleMutations() {
  const queryClient = useQueryClient();
  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: BUNDLES_ADMIN_KEY });
    void queryClient.invalidateQueries({ queryKey: ['admin', 'bundle'] });
    void queryClient.invalidateQueries({ queryKey: ['bundles'] });
    void queryClient.invalidateQueries({ queryKey: ['bundle'] });
  };

  const createBundle = useMutation({
    mutationFn: (input: CreateBundleInput) => httpPost('/bundles', input),
    onSuccess: invalidate,
  });

  const updateBundle = useMutation({
    mutationFn: ({ id, input }: { id: string; input: UpdateBundleInput }) =>
      httpPatch(`/bundles/${id}`, input),
    onSuccess: invalidate,
  });

  const publishBundle = useMutation({
    mutationFn: (id: string) => httpPatch(`/bundles/${id}/publish`),
    onSuccess: invalidate,
  });

  const archiveBundle = useMutation({
    mutationFn: (id: string) => httpPatch(`/bundles/${id}/archive`),
    onSuccess: invalidate,
  });

  const deleteBundle = useMutation({
    mutationFn: (id: string) => httpDelete(`/bundles/${id}`),
    onSuccess: invalidate,
  });

  return {
    createBundle,
    updateBundle,
    publishBundle,
    archiveBundle,
    deleteBundle,
  };
}