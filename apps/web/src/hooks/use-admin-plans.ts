import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { httpGet, httpPatch, httpPost, httpDelete } from '@/lib/axios';
import type {
  CoursePlan,
  CreateCoursePlanInput,
  UpdateCoursePlanInput,
} from '@/types';

const PLANS_ADMIN_KEY = ['admin', 'plans'];

export function useAdminPlans(courseId: string | undefined) {
  return useQuery({
    queryKey: [...PLANS_ADMIN_KEY, courseId],
    queryFn: () => httpGet<CoursePlan[]>(`/plans/course/${courseId}`),
    enabled: !!courseId,
  });
}

export function useAdminPlanMutations() {
  const queryClient = useQueryClient();

  const createPlan = useMutation({
    mutationFn: (input: CreateCoursePlanInput) => httpPost('/plans', input),
    onSuccess: (_data, variables) => {
      void queryClient.invalidateQueries({ queryKey: PLANS_ADMIN_KEY });
      if (variables.courseId) {
        void queryClient.invalidateQueries({
          queryKey: ['admin', 'course', variables.courseId],
        });
        void queryClient.invalidateQueries({
          queryKey: ['admin', 'courses'],
        });
      }
    },
  });

  const updatePlan = useMutation({
    mutationFn: ({
      id,
      input,
    }: {
      id: string;
      input: UpdateCoursePlanInput;
    }) => httpPatch(`/plans/${id}`, input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: PLANS_ADMIN_KEY });
      void queryClient.invalidateQueries({ queryKey: ['admin', 'courses'] });
      void queryClient.invalidateQueries({ queryKey: ['admin', 'course'] });
      void queryClient.invalidateQueries({ queryKey: ['courses'] });
      void queryClient.invalidateQueries({ queryKey: ['course'] });
    },
  });

  const deletePlan = useMutation({
    mutationFn: (id: string) => httpDelete(`/plans/${id}`),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: PLANS_ADMIN_KEY });
      void queryClient.invalidateQueries({ queryKey: ['admin', 'courses'] });
      void queryClient.invalidateQueries({ queryKey: ['admin', 'course'] });
      void queryClient.invalidateQueries({ queryKey: ['courses'] });
      void queryClient.invalidateQueries({ queryKey: ['course'] });
    },
  });

  return { createPlan, updatePlan, deletePlan };
}
