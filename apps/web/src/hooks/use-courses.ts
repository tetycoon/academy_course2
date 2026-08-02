import { useQuery } from '@tanstack/react-query';
import { httpGet } from '@/lib/axios';
import type {
  CourseCard,
  CourseDetail,
  CourseListParams,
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
