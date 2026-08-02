import { useQuery } from '@tanstack/react-query';
import { httpGet } from '@/lib/axios';
import type { Category } from '@/types';

interface CategoriesResult {
  data: Category[];
  meta: { total: number };
}

export function useCategories() {
  return useQuery({
    queryKey: ['categories'],
    queryFn: () => httpGet<CategoriesResult>('/categories'),
  });
}
