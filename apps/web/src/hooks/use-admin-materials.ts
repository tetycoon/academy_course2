import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { httpDelete, httpGet, httpPatch, httpPost } from '@/lib/axios';
import type {
  AdminMaterial,
  CreateMaterialInput,
  UpdateMaterialInput,
} from '@/types';

const MATERIALS_ADMIN_KEY = ['admin', 'materials'];

export interface R2MaterialUploadOperation {
  materialId: string;
  uploadUrl: string;
}

export function useAdminCourseMaterials(courseId: string | undefined) {
  return useQuery({
    queryKey: [...MATERIALS_ADMIN_KEY, courseId],
    queryFn: () => httpGet<AdminMaterial[]>(`/materials/course/${courseId}`),
    enabled: !!courseId,
  });
}

export function useAdminMaterialMutations() {
  const queryClient = useQueryClient();
  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: MATERIALS_ADMIN_KEY });
    void queryClient.invalidateQueries({ queryKey: ['portal', 'materials'] });
    void queryClient.invalidateQueries({ queryKey: ['courses'] });
    void queryClient.invalidateQueries({ queryKey: ['course'] });
    void queryClient.invalidateQueries({ queryKey: ['admin', 'courses'] });
  };

  const createMaterial = useMutation({
    mutationFn: (input: CreateMaterialInput) => httpPost('/materials', input),
    onSuccess: invalidate,
  });
  const updateMaterial = useMutation({
    mutationFn: ({ id, input }: { id: string; input: UpdateMaterialInput }) =>
      httpPatch(`/materials/${id}`, input),
    onSuccess: invalidate,
  });
  const deleteMaterial = useMutation({
    mutationFn: (id: string) => httpDelete(`/materials/${id}`),
    onSuccess: invalidate,
  });

  return { createMaterial, updateMaterial, deleteMaterial, invalidate };
}

export async function initiateMaterialR2Upload(input: Record<string, unknown>) {
  return httpPost<R2MaterialUploadOperation>('/materials/upload/initiate', input);
}

export async function retryMaterialR2Upload(materialId: string) {
  const result = await httpPost<
    R2MaterialUploadOperation | { status: 'READY'; materialId: string }
  >(`/materials/${materialId}/upload/retry`);
  if (!('uploadUrl' in result)) {
    throw new Error('This material upload has already completed.');
  }
  return result;
}

export function putMaterialToR2(
  uploadUrl: string,
  file: File,
  onProgress: (value: number) => void,
) {
  return putPresigned(uploadUrl, file, onProgress);
}

export async function completeMaterialR2Upload(materialId: string) {
  return httpPost(`/materials/${materialId}/upload/complete`);
}

/** Convenience lifecycle retained for callers that do not need retry state. */
export async function uploadMaterialToR2(
  input: Record<string, unknown>,
  file: File,
  onProgress: (value: number) => void,
) {
  const operation = await initiateMaterialR2Upload(input);
  await putMaterialToR2(operation.uploadUrl, file, onProgress);
  await completeMaterialR2Upload(operation.materialId);
  return operation.materialId;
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
