import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { httpGet, httpPatch, httpPost, httpDelete } from '@/lib/axios';
import type {
  CreateTrainerInput,
  Paginated,
  Trainer,
  UpdateTrainerInput,
} from '@/types';

const TRAINERS_ADMIN_KEY = ['admin', 'trainers'];

export function useAdminTrainers() {
  return useQuery({
    queryKey: TRAINERS_ADMIN_KEY,
    queryFn: () => httpGet<Paginated<Trainer>>('/trainers'),
  });
}

export function useAdminTrainerMutations() {
  const queryClient = useQueryClient();
  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: TRAINERS_ADMIN_KEY });
    queryClient.invalidateQueries({ queryKey: ['trainers'] });
  };

  const createTrainer = useMutation({
    mutationFn: (input: CreateTrainerInput) => httpPost('/trainers', input),
    onSuccess: invalidate,
  });

  const updateTrainer = useMutation({
    mutationFn: ({ id, input }: { id: string; input: UpdateTrainerInput }) =>
      httpPatch(`/trainers/${id}`, input),
    onSuccess: invalidate,
  });

  const deleteTrainer = useMutation({
    mutationFn: (id: string) => httpDelete(`/trainers/${id}`),
    onSuccess: invalidate,
  });

  return { createTrainer, updateTrainer, deleteTrainer };
}
