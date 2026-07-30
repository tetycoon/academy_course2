import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/axios';
import type { Course, PaginatedResponse } from '@/types';

interface UseCoursesParams {
  page?: number;
  limit?: number;
  category?: string;
  search?: string;
}

export function useCourses(params: UseCoursesParams = {}) {
  return useQuery({
    queryKey: ['courses', params],
    queryFn: async () => {
      const { data } = await api.get<PaginatedResponse<Course>>('/courses', { params });
      return data;
    },
  });
}

export function useCourse(slug: string) {
  return useQuery({
    queryKey: ['course', slug],
    queryFn: async () => {
      const { data } = await api.get<Course>(`/courses/${slug}`);
      return data;
    },
    enabled: !!slug,
  });
}

export function useCreateCourse() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (courseData: Partial<Course>) => {
      const { data } = await api.post<Course>('/courses', courseData);
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['courses'] });
    },
  });
}

export function useUpdateCourse(slug: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (courseData: Partial<Course>) => {
      const { data } = await api.put<Course>(`/courses/${slug}`, courseData);
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['courses'] });
      queryClient.invalidateQueries({ queryKey: ['course', slug] });
    },
  });
}

export function useDeleteCourse() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (slug: string) => {
      await api.delete(`/courses/${slug}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['courses'] });
    },
  });
}
