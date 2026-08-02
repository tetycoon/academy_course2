import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { httpGet, httpPost, httpPatch, httpDelete } from '@/lib/axios';
import type {
  AdminMaterial,
  CreateMaterialInput,
  UpdateMaterialInput,
} from '@/types';

const MATERIALS_ADMIN_KEY = ['admin', 'materials'];

export function useAdminCourseMaterials(courseId: string | undefined) {
  return useQuery({
    queryKey: [MATERIALS_ADMIN_KEY, courseId],
    queryFn: () => httpGet<AdminMaterial[]>(`/materials/course/${courseId}`),
    enabled: !!courseId,
  });
}

export function useAdminMaterialMutations() {
  const queryClient = useQueryClient();
  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: MATERIALS_ADMIN_KEY });
  };

  const createMaterial = useMutation({
    mutationFn: (input: CreateMaterialInput) => httpPost('/materials', input),
    onSuccess: invalidate,
  });

  const updateMaterial = useMutation({
    mutationFn: ({
      id,
      input,
    }: {
      id: string;
      input: UpdateMaterialInput;
    }) => httpPatch(`/materials/${id}`, input),
    onSuccess: invalidate,
  });

  const deleteMaterial = useMutation({
    mutationFn: (id: string) => httpDelete(`/materials/${id}`),
    onSuccess: invalidate,
  });

  return { createMaterial, updateMaterial, deleteMaterial };
}
