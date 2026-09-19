import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { httpDelete, httpGet, httpPatch, httpPost } from '@/lib/axios';
import type {
  AdminQuiz,
  AdminQuizQuestion,
  CreateQuizInput,
  UpdateQuizInput,
  CreateQuizQuestionInput,
  UpdateQuizQuestionInput,
} from '@/types';

const QUIZZES_ADMIN_KEY = ['admin', 'quizzes'];
const QUESTIONS_ADMIN_KEY = ['admin', 'quiz-questions'];

export function useAdminCourseQuizzes(courseId: string | undefined) {
  return useQuery({
    queryKey: [...QUIZZES_ADMIN_KEY, courseId],
    queryFn: () => httpGet<AdminQuiz[]>(`/quizzes/course/${courseId}`),
    enabled: !!courseId,
  });
}

export function useAdminQuizQuestions(quizId: string | undefined) {
  return useQuery({
    queryKey: [...QUESTIONS_ADMIN_KEY, quizId],
    queryFn: () => httpGet<AdminQuizQuestion[]>(`/quizzes/${quizId}/questions`),
    enabled: !!quizId,
  });
}

export function useAdminQuizMutations() {
  const queryClient = useQueryClient();
  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: QUIZZES_ADMIN_KEY });
    void queryClient.invalidateQueries({ queryKey: ['portal', 'quizzes'] });
    void queryClient.invalidateQueries({ queryKey: ['portal', 'certificates'] });
    void queryClient.invalidateQueries({ queryKey: ['courses'] });
    void queryClient.invalidateQueries({ queryKey: ['course'] });
    void queryClient.invalidateQueries({ queryKey: ['admin', 'courses'] });
  };

  const createQuiz = useMutation({
    mutationFn: (input: CreateQuizInput) => httpPost<AdminQuiz>('/quizzes', input),
    onSuccess: invalidate,
  });

  const updateQuiz = useMutation({
    mutationFn: ({ id, input }: { id: string; input: UpdateQuizInput }) =>
      httpPatch<AdminQuiz>(`/quizzes/${id}`, input),
    onSuccess: invalidate,
  });

  const deleteQuiz = useMutation({
    mutationFn: (id: string) => httpDelete(`/quizzes/${id}`),
    onSuccess: invalidate,
  });

  return { createQuiz, updateQuiz, deleteQuiz, invalidate };
}

export function useAdminQuestionMutations() {
  const queryClient = useQueryClient();
  const invalidate = (quizId?: string) => {
    void queryClient.invalidateQueries({ queryKey: QUIZZES_ADMIN_KEY });
    if (quizId) {
      void queryClient.invalidateQueries({ queryKey: [...QUESTIONS_ADMIN_KEY, quizId] });
    } else {
      void queryClient.invalidateQueries({ queryKey: QUESTIONS_ADMIN_KEY });
    }
    void queryClient.invalidateQueries({ queryKey: ['portal', 'quizzes'] });
  };

  const createQuestion = useMutation({
    mutationFn: ({ quizId, input }: { quizId: string; input: CreateQuizQuestionInput }) =>
      httpPost<AdminQuizQuestion>(`/quizzes/${quizId}/questions`, input),
    onSuccess: (_data, variables) => invalidate(variables.quizId),
  });

  const updateQuestion = useMutation({
    mutationFn: ({
      questionId,
      input,
    }: {
      questionId: string;
      quizId?: string;
      input: UpdateQuizQuestionInput;
    }) => httpPatch<AdminQuizQuestion>(`/quizzes/questions/${questionId}`, input),
    onSuccess: (_data, variables) => invalidate(variables.quizId),
  });

  const deleteQuestion = useMutation({
    mutationFn: ({ questionId }: { questionId: string; quizId?: string }) =>
      httpDelete(`/quizzes/questions/${questionId}`),
    onSuccess: (_data, variables) => invalidate(variables.quizId),
  });

  return { createQuestion, updateQuestion, deleteQuestion, invalidate };
}
