import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { httpDelete, httpGet, httpPatch, httpPost } from '@/lib/axios';
import type { Category } from '@/types';

interface CategoriesResult {
  data: Category[];
  meta: { total: number };
}

export interface CreateCategoryInput {
  name: string;
  slug?: string;
  description?: string;
  icon?: string;
}

export type UpdateCategoryInput = CreateCategoryInput;

const CATEGORIES_KEY = ['categories'];

export function useCategories() {
  return useQuery({
    queryKey: CATEGORIES_KEY,
    queryFn: () => httpGet<CategoriesResult>('/categories'),
  });
}

export function useAdminCategoryMutations() {
  const queryClient = useQueryClient();

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: CATEGORIES_KEY });
  };

  const createCategory = useMutation({
    mutationFn: (input: CreateCategoryInput) =>
      httpPost<Category>('/categories', input),
    onSuccess: invalidate,
  });

  const updateCategory = useMutation({
    mutationFn: ({ id, input }: { id: string; input: UpdateCategoryInput }) =>
      httpPatch<Category>(`/categories/${id}`, input),
    onSuccess: invalidate,
  });

  const deleteCategory = useMutation({
    mutationFn: (id: string) => httpDelete(`/categories/${id}`),
    onSuccess: invalidate,
  });

  return {
    createCategory,
    updateCategory,
    deleteCategory,
  };
}
