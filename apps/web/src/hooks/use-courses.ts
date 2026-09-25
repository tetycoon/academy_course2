import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { httpGet, httpPost } from '@/lib/axios';
import type {
  CourseCard,
  CourseDetail,
  CourseListParams,
  CourseNotificationSubscriptionListItem,
  Paginated,
} from '@/types';

export function useCourseList(params: CourseListParams) {
  return useQuery({
    queryKey: ['courses', params],
    queryFn: () => httpGet<Paginated<CourseCard>>('/courses', { params }),
    placeholderData: (previous) => previous,
  });
}

export function useFeaturedCourses() {
  return useQuery({
    queryKey: ['courses', 'featured'],
    queryFn: () => httpGet<CourseCard[]>('/courses/featured'),
  });
}

export function useNewCourses() {
  return useQuery({
    queryKey: ['courses', 'new'],
    queryFn: () => httpGet<CourseCard[]>('/courses/new'),
  });
}

export function usePopularCourses() {
  return useQuery({
    queryKey: ['courses', 'popular'],
    queryFn: () => httpGet<CourseCard[]>('/courses/popular'),
  });
}

export function useCourseBySlug(slug: string | undefined) {
  return useQuery({
    queryKey: ['course', slug],
    queryFn: () => httpGet<CourseDetail>(`/courses/${slug}`),
    enabled: !!slug,
    retry: false,
  });
}

export function useSubscribeCourseNotification() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (courseId: string) =>
      httpPost<{ message: string; subscribed: boolean }>(
        `/courses/${courseId}/notify`,
        {},
      ),
    onSuccess: (_data, courseId) => {
      queryClient.invalidateQueries({ queryKey: ['course-notify-status', courseId] });
      queryClient.invalidateQueries({ queryKey: ['my-subscribed-courses'] });
      queryClient.invalidateQueries({ queryKey: ['admin-course-subscriptions'] });
    },
  });
}

export function useCourseNotificationStatus(courseId: string | undefined, enabled = true) {
  return useQuery({
    queryKey: ['course-notify-status', courseId],
    queryFn: () => httpGet<{ subscribed: boolean }>(`/courses/${courseId}/notify-status`),
    enabled: Boolean(courseId && enabled),
  });
}

export function useMySubscribedCourseIds(enabled = true) {
  return useQuery({
    queryKey: ['my-subscribed-courses'],
    queryFn: () => httpGet<string[]>('/courses/subscriptions/my'),
    enabled,
  });
}

export function useAdminCourseSubscriptions(params: {
  page?: number;
  pageSize?: number;
  search?: string;
  courseId?: string;
}) {
  return useQuery({
    queryKey: ['admin-course-subscriptions', params],
    queryFn: () =>
      httpGet<Paginated<CourseNotificationSubscriptionListItem>>(
        '/courses/admin/subscriptions',
        { params },
      ),
  });
}
