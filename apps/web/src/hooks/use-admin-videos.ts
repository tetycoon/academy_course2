import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { httpGet, httpPost, httpPatch, httpDelete } from '@/lib/axios';
import type { AdminVideo, CreateVideoInput, UpdateVideoInput } from '@/types';

const VIDEOS_ADMIN_KEY = ['admin', 'videos'];

export function useAdminCourseVideos(courseId: string | undefined) {
  return useQuery({
    queryKey: [VIDEOS_ADMIN_KEY, courseId],
    queryFn: () => httpGet<AdminVideo[]>(`/courses/${courseId}/videos`),
    enabled: !!courseId,
  });
}

export function useAdminVideoMutations() {
  const queryClient = useQueryClient();
  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: VIDEOS_ADMIN_KEY });
  };

  const createVideo = useMutation({
    mutationFn: (input: CreateVideoInput) => httpPost('/videos', input),
    onSuccess: invalidate,
  });

  const updateVideo = useMutation({
    mutationFn: ({ id, input }: { id: string; input: UpdateVideoInput }) =>
      httpPatch(`/videos/${id}`, input),
    onSuccess: invalidate,
  });

  const deleteVideo = useMutation({
    mutationFn: (id: string) => httpDelete(`/videos/${id}`),
    onSuccess: invalidate,
  });

  return { createVideo, updateVideo, deleteVideo };
}
