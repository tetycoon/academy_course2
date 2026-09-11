import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import {
  customerHttpGet,
  customerHttpPatch,
  customerHttpPost,
} from '@/lib/customer-axios';
import { useCustomerStore } from '@/store/customer-store';
import type {
  BatchListItem,
  ContinueWatchingItem,
  CourseAnswer,
  CourseQuestion,
  CreateAnswerInput,
  CreateQuestionInput,
  CustomerLoginResult,
  CustomerProfile,
  EnrollFreeResult,
  MaterialDownload,
  Paginated,
  PortalEnrollment,
  PortalMaterial,
  PortalNotification,
  PortalSession,
  PortalVideo,
  QuestionStatusType,
  UpdateCustomerProfileInput,
  WatchProgressInput,
} from '@/types';

interface OtpLoginInput {
  email: string;
  otp: string;
}

export function useCustomerLogin() {
  const setSession = useCustomerStore((state) => state.setSession);

  return useMutation({
    mutationFn: (input: OtpLoginInput) =>
      customerHttpPost<CustomerLoginResult>('/auth/verify-otp', input),
    onSuccess: (data) => {
      setSession(data.customer, data.accessToken);
    },
  });
}

export function useCustomerLogout() {
  const navigate = useNavigate();
  const clearSession = useCustomerStore((state) => state.clearSession);

  return useMutation({
    mutationFn: () => customerHttpPost<{ message: string }>('/auth/logout'),
    onSettled: () => {
      clearSession();
      navigate('/');
    },
  });
}

export function useCustomerProfile() {
  return useQuery({
    queryKey: ['portal', 'profile'],
    queryFn: () => customerHttpGet<CustomerProfile>('/customers/me'),
  });
}

export function useUpdateCustomerProfile() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: UpdateCustomerProfileInput) =>
      customerHttpPatch<CustomerProfile>('/customers/me', input),
    onSuccess: (customer) => {
      useCustomerStore.getState().setCustomer(customer);
      void queryClient.invalidateQueries({ queryKey: ['portal', 'profile'] });
    },
  });
}

export function useMyEnrollments(enabled = true) {
  return useQuery({
    queryKey: ['portal', 'enrollments'],
    queryFn: () => customerHttpGet<Paginated<PortalEnrollment>>('/enrollments/my'),
    enabled,
  });
}

export function useEnrollFree() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: { courseId: string }) =>
      customerHttpPost<EnrollFreeResult>('/enrollments/free', input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['portal', 'enrollments'] });
    },
  });
}

export function useMyBatches() {
  return useQuery({
    queryKey: ['portal', 'batches'],
    queryFn: () => customerHttpGet<Paginated<BatchListItem>>('/batches/my'),
  });
}

export function useUpcomingSessions() {
  return useQuery({
    queryKey: ['portal', 'sessions', 'upcoming'],
    queryFn: () => customerHttpGet<Paginated<PortalSession>>('/sessions/upcoming'),
  });
}

export function useCourseSessions(courseId: string | undefined) {
  return useQuery({
    queryKey: ['portal', 'sessions', 'course', courseId],
    queryFn: () =>
      customerHttpGet<Paginated<PortalSession>>(`/sessions/course/${courseId}`),
    enabled: !!courseId,
  });
}

export function useCourseVideos(courseId: string | undefined) {
  return useQuery({
    queryKey: ['portal', 'videos', courseId],
    queryFn: () =>
      customerHttpGet<Paginated<PortalVideo>>(
        `/recorded-videos/course/${courseId}`,
      ),
    enabled: !!courseId,
  });
}

export function useSaveWatchProgress() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      videoId,
      input,
    }: {
      videoId: string;
      input: WatchProgressInput;
    }) =>
      customerHttpPost<{ message: string; secondsWatched: number }>(
        `/recorded-videos/${videoId}/progress`,
        input,
      ),
    onSuccess: (_data, variables) => {
      // Invalidate queries only on video completion to prevent re-fetching the entire
      // syllabus and triggering re-renders every 10 seconds during continuous playback.
      if (variables.input.completed) {
        void queryClient.invalidateQueries({ queryKey: ['portal', 'videos'] });
        void queryClient.invalidateQueries({
          queryKey: ['portal', 'continue-watching'],
        });
        void queryClient.invalidateQueries({ queryKey: ['portal', 'enrollments'] });
      }
    },
  });
}

export function useContinueWatching() {
  return useQuery({
    queryKey: ['portal', 'continue-watching'],
    queryFn: () =>
      customerHttpGet<Paginated<ContinueWatchingItem>>(
        '/recorded-videos/continue-watching',
      ),
  });
}

export function useCourseMaterials(courseId: string | undefined) {
  return useQuery({
    queryKey: ['portal', 'materials', courseId],
    queryFn: () =>
      customerHttpGet<PortalMaterial[]>(`/materials/course/${courseId}`),
    enabled: !!courseId,
  });
}

export function useMaterialDownload() {
  return useMutation({
    mutationFn: (id: string) =>
      customerHttpGet<MaterialDownload>(`/materials/${id}/download`),
  });
}

export interface PortalCertificate {
  id: string;
  certificateId: string;
  certificateUrl: string | null;
  status: 'GENERATED' | 'SENT' | 'REVOKED';
  issuedAt: string;
  course: { id: string; title: string };
}

export function useMyCertificates() {
  return useQuery({
    queryKey: ['portal', 'certificates'],
    queryFn: () =>
      customerHttpGet<Paginated<PortalCertificate>>('/certificates'),
  });
}

export function useMyNotifications(pageSize = 20) {
  return useQuery({
    queryKey: ['portal', 'notifications', pageSize],
    queryFn: () =>
      customerHttpGet<Paginated<PortalNotification>>('/notifications', {
        params: { pageSize },
      }),
  });
}

export function useMarkNotificationRead() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      customerHttpPatch<PortalNotification>(`/notifications/${id}/read`),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['portal', 'notifications'] });
    },
  });
}

export function useCourseQuestions(
  courseId?: string,
  params?: {
    search?: string;
    status?: QuestionStatusType;
    videoId?: string;
    page?: number;
    pageSize?: number;
  },
) {
  // Results are always scoped to the authenticated student by the API; there is
  // deliberately no parameter that can widen them to the whole course.
  return useQuery({
    queryKey: ['portal', 'questions', courseId, params],
    queryFn: () =>
      customerHttpGet<Paginated<CourseQuestion>>(`/courses/${courseId}/questions`, {
        params,
      }),
    enabled: !!courseId,
  });
}

export function useCreateQuestion(courseId?: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateQuestionInput) =>
      customerHttpPost<CourseQuestion>(`/courses/${courseId}/questions`, input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['portal', 'questions', courseId] });
    },
  });
}

export function useCreateStudentAnswer(courseId?: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ questionId, input }: { questionId: string; input: CreateAnswerInput }) =>
      customerHttpPost<CourseAnswer>(`/questions/${questionId}/answers`, input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['portal', 'questions', courseId] });
    },
  });
}

