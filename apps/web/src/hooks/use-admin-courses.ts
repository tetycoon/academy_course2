import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { httpGet, httpPatch, httpPost, httpDelete } from '@/lib/axios';
import type {
  AdminCourseListItem,
  AdminCourseListParams,
  CreateCourseInput,
  Paginated,
  UpdateCourseInput,
} from '@/types';

const COURSES_ADMIN_KEY = ['admin', 'courses'];

export function useAdminCourses(params: AdminCourseListParams) {
  return useQuery({
    queryKey: [...COURSES_ADMIN_KEY, params],
    queryFn: () =>
      httpGet<Paginated<AdminCourseListItem>>('/courses/admin', { params }),
    placeholderData: (previous) => previous,
  });
}

export function useAdminCourse(id: string | undefined) {
  return useQuery({
    queryKey: ['admin', 'course', id],
    queryFn: () => httpGet<AdminCourseListItem>(`/courses/admin/${id}`),
    enabled: !!id,
  });
}

export function useAdminCourseMutations() {
  const queryClient = useQueryClient();
  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: COURSES_ADMIN_KEY });
    void queryClient.invalidateQueries({ queryKey: ['admin', 'course'] });
    void queryClient.invalidateQueries({ queryKey: ['courses'] });
    void queryClient.invalidateQueries({ queryKey: ['course'] });
    void queryClient.invalidateQueries({ queryKey: ['portal', 'enrollments'] });
    void queryClient.invalidateQueries({ queryKey: ['bundles'] });
  };

  const createCourse = useMutation({
    mutationFn: (input: CreateCourseInput) => httpPost('/courses', input),
    onSuccess: invalidate,
  });

  const updateCourse = useMutation({
    mutationFn: ({ id, input }: { id: string; input: UpdateCourseInput }) =>
      httpPatch(`/courses/${id}`, input),
    onSuccess: invalidate,
  });

  const publishCourse = useMutation({
    mutationFn: (id: string) => httpPatch(`/courses/${id}/publish`),
    onSuccess: invalidate,
  });

  const archiveCourse = useMutation({
    mutationFn: (id: string) => httpPatch(`/courses/${id}/archive`),
    onSuccess: invalidate,
  });

  const deleteCourse = useMutation({
    mutationFn: (id: string) => httpDelete(`/courses/${id}`),
    onSuccess: invalidate,
  });

  return {
    createCourse,
    updateCourse,
    publishCourse,
    archiveCourse,
    deleteCourse,
  };
}
