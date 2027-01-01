import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { customerHttpGet, customerHttpPost } from '@/lib/customer-axios';
import type {
  PortalQuizItem,
  PortalQuizToTake,
  QuizAttemptResult,
  QuizAttemptHistoryItem,
  QuizAttemptSubmissionInput,
  CertificateEligibility,
} from '@/types';

const PORTAL_QUIZZES_KEY = ['portal', 'quizzes'];

export function usePortalCourseQuizzes(courseId: string | undefined) {
  return useQuery({
    queryKey: [...PORTAL_QUIZZES_KEY, courseId],
    queryFn: () => customerHttpGet<PortalQuizItem[]>(`/quizzes/portal/course/${courseId}`),
    enabled: !!courseId,
  });
}

export function usePortalQuizToTake(quizId: string | undefined) {
  return useQuery({
    queryKey: ['portal', 'quiz', quizId],
    queryFn: () => customerHttpGet<PortalQuizToTake>(`/quizzes/portal/${quizId}`),
    enabled: !!quizId,
  });
}

export function usePortalQuizAttempts(quizId: string | undefined) {
  return useQuery({
    queryKey: ['portal', 'quiz-attempts', quizId],
    queryFn: () =>
      customerHttpGet<QuizAttemptHistoryItem[]>(`/quizzes/portal/${quizId}/attempts`),
    enabled: !!quizId,
  });
}

export function useSubmitQuizAttempt() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      quizId,
      input,
    }: {
      quizId: string;
      courseId?: string;
      input: QuizAttemptSubmissionInput;
    }) => customerHttpPost<QuizAttemptResult>(`/quizzes/portal/${quizId}/attempt`, input),
    onSuccess: (_data, variables) => {
      void queryClient.invalidateQueries({ queryKey: PORTAL_QUIZZES_KEY });
      void queryClient.invalidateQueries({
        queryKey: ['portal', 'quiz-attempts', variables.quizId],
      });
      void queryClient.invalidateQueries({ queryKey: ['portal', 'certificates'] });
      void queryClient.invalidateQueries({ queryKey: ['portal', 'enrollments'] });
      if (variables.courseId) {
        void queryClient.invalidateQueries({
          queryKey: ['portal', 'certificate-eligibility', variables.courseId],
        });
      }
    },
  });
}

export function useCertificateEligibility(courseId: string | undefined) {
  return useQuery({
    queryKey: ['portal', 'certificate-eligibility', courseId],
    queryFn: () =>
      customerHttpGet<CertificateEligibility>(`/certificates/course/${courseId}/eligibility`),
    enabled: !!courseId,
  });
}
