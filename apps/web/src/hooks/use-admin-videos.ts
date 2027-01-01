import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { httpDelete, httpGet, httpPatch, httpPost } from '@/lib/axios';
import type { AdminVideo, CreateVideoInput, UpdateVideoInput } from '@/types';

const VIDEOS_ADMIN_KEY = ['admin', 'videos'];

export interface R2VideoUploadOperation {
  videoId: string;
  uploadUrl: string;
}

export function useAdminCourseVideos(courseId: string | undefined) {
  return useQuery({
    queryKey: [...VIDEOS_ADMIN_KEY, courseId],
    queryFn: () => httpGet<AdminVideo[]>(`/admin/courses/${courseId}/videos`),
    enabled: !!courseId,
  });
}

export function useAdminVideoMutations() {
  const queryClient = useQueryClient();
  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: VIDEOS_ADMIN_KEY });
    void queryClient.invalidateQueries({ queryKey: ['portal', 'videos'] });
    void queryClient.invalidateQueries({ queryKey: ['portal', 'continue-watching'] });
    void queryClient.invalidateQueries({ queryKey: ['courses'] });
    void queryClient.invalidateQueries({ queryKey: ['course'] });
    void queryClient.invalidateQueries({ queryKey: ['admin', 'courses'] });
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

  return { createVideo, updateVideo, deleteVideo, invalidate };
}

export async function initiateVideoR2Upload(input: Record<string, unknown>) {
  return httpPost<R2VideoUploadOperation>('/recorded-videos/upload/initiate', input);
}

export async function retryVideoR2Upload(videoId: string) {
  const result = await httpPost<R2VideoUploadOperation | { status: 'READY'; videoId: string }>(
    `/recorded-videos/${videoId}/upload/retry`,
  );
  if (!('uploadUrl' in result)) {
    throw new Error('This video upload has already completed.');
  }
  return result;
}

export function putVideoToR2(
  uploadUrl: string,
  file: File,
  onProgress: (value: number) => void,
) {
  return putPresigned(uploadUrl, file, onProgress);
}

export async function completeVideoR2Upload(videoId: string) {
  return httpPost(`/recorded-videos/${videoId}/upload/complete`);
}

/** Convenience lifecycle retained for callers that do not need retry state. */
export async function uploadVideoToR2(
  input: Record<string, unknown>,
  file: File,
  onProgress: (value: number) => void,
) {
  const operation = await initiateVideoR2Upload(input);
  await putVideoToR2(operation.uploadUrl, file, onProgress);
  await completeVideoR2Upload(operation.videoId);
  return operation.videoId;
}

function putPresigned(url: string, file: File, onProgress: (value: number) => void) {
  return new Promise<void>((resolve, reject) => {
    const request = new XMLHttpRequest();
    request.open('PUT', url);
    request.setRequestHeader('Content-Type', file.type);
    request.upload.onprogress = (event) => {
      if (event.lengthComputable) {
        onProgress(Math.round((event.loaded * 100) / event.total));
      }
    };
    request.onload = () =>
      request.status >= 200 && request.status < 300
        ? resolve()
        : reject(new Error('The private upload was rejected.'));
    request.onerror = () => reject(new Error('The private upload failed.'));
    request.onabort = () => reject(new Error('The private upload was cancelled.'));
    request.send(file);
  });
}
