import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { httpGet, httpPatch, httpPost, httpDelete } from '@/lib/axios';
import type {
  CourseAnswer,
  CourseQuestion,
  CreateAnswerInput,
  Paginated,
  QuestionStatusType,
} from '@/types';

export interface AdminQuestionsParams {
  courseId?: string;
  search?: string;
  status?: QuestionStatusType;
  isFeatured?: boolean;
  page?: number;
  pageSize?: number;
}

const ADMIN_QA_KEY = ['admin', 'questions'];

export function useAdminQuestions(params: AdminQuestionsParams) {
  return useQuery({
    queryKey: [...ADMIN_QA_KEY, params],
    queryFn: () =>
      httpGet<Paginated<CourseQuestion>>('/admin/questions', { params }),
  });
}

export function useAdminAnswerQuestion() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      questionId,
      input,
    }: {
      questionId: string;
      input: CreateAnswerInput;
    }) => httpPost<CourseAnswer>(`/admin/questions/${questionId}/answers`, input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ADMIN_QA_KEY });
      void queryClient.invalidateQueries({ queryKey: ['portal', 'questions'] });
    },
  });
}

export function useAdminMarkBestAnswer() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      questionId,
      answerId,
    }: {
      questionId: string;
      answerId: string;
    }) => httpPost<CourseAnswer>(`/admin/questions/${questionId}/answers/${answerId}/best`),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ADMIN_QA_KEY });
      void queryClient.invalidateQueries({ queryKey: ['portal', 'questions'] });
    },
  });
}

export function useAdminToggleFeatured() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (questionId: string) =>
      httpPatch<CourseQuestion>(`/admin/questions/${questionId}/feature`),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ADMIN_QA_KEY });
      void queryClient.invalidateQueries({ queryKey: ['portal', 'questions'] });
    },
  });
}

export function useAdminUpdateQuestionStatus() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      questionId,
      status,
    }: {
      questionId: string;
      status: QuestionStatusType;
    }) => httpPatch<CourseQuestion>(`/admin/questions/${questionId}/status`, { status }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ADMIN_QA_KEY });
      void queryClient.invalidateQueries({ queryKey: ['portal', 'questions'] });
    },
  });
}

export function useAdminDeleteQuestion() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (questionId: string) =>
      httpDelete<{ success: boolean; message: string }>(`/admin/questions/${questionId}`),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ADMIN_QA_KEY });
      void queryClient.invalidateQueries({ queryKey: ['portal', 'questions'] });
    },
  });
}
