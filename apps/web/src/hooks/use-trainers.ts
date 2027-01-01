import { useQuery } from '@tanstack/react-query';
import { httpGet } from '@/lib/axios';
import type { Trainer } from '@/types';

interface TrainersResult {
  data: Trainer[];
  meta: { total: number };
}

export function useTrainers() {
  return useQuery({
    queryKey: ['trainers'],
    queryFn: () => httpGet<TrainersResult>('/trainers'),
  });
}
