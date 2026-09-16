import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { httpGet, httpPatch } from '@/lib/axios';
import type {
  EnrollmentDetail,
  EnrollmentListItem,
  EnrollmentStatusType,
  Paginated,
  UpdateEnrollmentBatchInput,
  UpdateEnrollmentProgressInput,
  UpdateEnrollmentTrainerInput,
} from '@/types';

const ENROLLMENTS_ADMIN_KEY = ['admin', 'enrollments'];

export interface EnrollmentListParams {
  page?: number;
  pageSize?: number;
  search?: string;
  status?: EnrollmentStatusType;
  courseId?: string;
  trainerId?: string;
  batchId?: string;
}

export function useAdminEnrollments(params: EnrollmentListParams) {
  return useQuery({
    queryKey: [...ENROLLMENTS_ADMIN_KEY, params],
    queryFn: () =>
      httpGet<Paginated<EnrollmentListItem>>('/enrollments', { params }),
    placeholderData: (previous) => previous,
  });
}

export function useAdminEnrollment(id: string | undefined) {
  return useQuery({
    queryKey: ['admin', 'enrollment', id],
    queryFn: () => httpGet<EnrollmentDetail>(`/enrollments/${id}`),
    enabled: !!id,
  });
}

export function useAdminEnrollmentMutations() {
  const queryClient = useQueryClient();
  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ENROLLMENTS_ADMIN_KEY });
    queryClient.invalidateQueries({ queryKey: ['admin', 'enrollment'] });
    queryClient.invalidateQueries({ queryKey: ['portal', 'enrollments'] });
    queryClient.invalidateQueries({ queryKey: ['portal', 'batches'] });
  };

  const assignTrainer = useMutation({
    mutationFn: ({
      id,
      input,
    }: {
      id: string;
      input: UpdateEnrollmentTrainerInput;
    }) => httpPatch(`/enrollments/${id}/trainer`, input),
    onSuccess: invalidate,
  });

  const assignBatch = useMutation({
    mutationFn: ({
      id,
      input,
    }: {
      id: string;
      input: UpdateEnrollmentBatchInput;
    }) => httpPatch(`/enrollments/${id}/batch`, input),
    onSuccess: invalidate,
  });

  const updateProgress = useMutation({
    mutationFn: ({
      id,
      input,
    }: {
      id: string;
      input: UpdateEnrollmentProgressInput;
    }) => httpPatch(`/enrollments/${id}/progress`, input),
    onSuccess: invalidate,
  });

  const completeEnrollment = useMutation({
    mutationFn: (id: string) => httpPatch(`/enrollments/${id}/complete`),
    onSuccess: invalidate,
  });

  return { assignTrainer, assignBatch, updateProgress, completeEnrollment };
}
