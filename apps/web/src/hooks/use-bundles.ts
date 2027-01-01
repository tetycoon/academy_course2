import { useQuery } from '@tanstack/react-query';
import { httpGet } from '@/lib/axios';
import type { CourseBundle } from '@/types';

export function useBundles() {
  return useQuery({
    queryKey: ['bundles', 'published'],
    queryFn: () => httpGet<CourseBundle[]>('/bundles'),
  });
}

export function useBundleBySlug(slug: string | undefined) {
  return useQuery({
    queryKey: ['bundle', slug],
    queryFn: () => httpGet<CourseBundle>(`/bundles/${slug}`),
    enabled: !!slug,
    retry: false,
  });
}