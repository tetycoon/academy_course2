import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { AdminPageHeader } from '@/components/admin/AdminPageHeader';
import { TrainerFormModal } from '@/components/admin/trainers/TrainerFormModal';
import { ConfirmDialog } from '@/components/admin/ConfirmDialog';
import { Skeleton } from '@/components/ui/Skeleton';
import { useToast } from '@/components/ui/Toast';
import {
  useAdminTrainers,
  useAdminTrainerMutations,
} from '@/hooks/use-admin-trainers';
import type { Trainer } from '@/types';

export default function AdminTrainers() {
  const [searchParams, setSearchParams] = useSearchParams();
  const toast = useToast();
  const trainers = useAdminTrainers();
  const mutations = useAdminTrainerMutations();

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Trainer | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Trainer | null>(null);

  useEffect(() => {
    if (searchParams.get('action') === 'new') {
      setEditing(null);
      setFormOpen(true);
      searchParams.delete('action');
      setSearchParams(searchParams, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  const handleDelete = () => {
    if (!deleteTarget) {
      return;
    }
    mutations.deleteTrainer.mutate(deleteTarget.id, {
      onSuccess: () => {
        toast.success(`Deleted "${deleteTarget.name}"`);
        setDeleteTarget(null);
      },
      onError: () => toast.error('Failed to delete trainer'),
    });
  };

  return (
    <div>
      <AdminPageHeader
        title="Trainers"
        subtitle="Manage the instructors who deliver your courses."
        actions={
          <button
            type="button"
            onClick={() => {
              setEditing(null);
              setFormOpen(true);
            }}
            className="btn bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700"
          >
            Add Trainer
          </button>
        }
      />

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-card">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50">
              <tr>
                <th className="px-5 py-3 font-medium text-slate-600">
                  Trainer
                </th>
                <th className="px-5 py-3 font-medium text-slate-600">
                  Specialization
                </th>
                <th className="px-5 py-3 font-medium text-slate-600">
                  Experience
                </th>
                <th className="px-5 py-3 font-medium text-slate-600">
                  Courses
                </th>
                <th className="px-5 py-3 text-right font-medium text-slate-600">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {trainers.isLoading &&
                Array.from({ length: 4 }).map((_, index) => (
                  <tr key={index}>
                    <td colSpan={5} className="px-5 py-4">
                      <Skeleton className="h-5 w-full" />
                    </td>
                  </tr>
                ))}

              {trainers.isError && (
                <tr>
                  <td colSpan={5} className="px-5 py-10 text-center text-slate-500">
                    Failed to load trainers.
                  </td>
                </tr>
              )}

              {!trainers.isLoading &&
                !trainers.isError &&
                trainers.data &&
                trainers.data.data.length === 0 && (
                  <tr>
                    <td colSpan={5} className="px-5 py-10 text-center text-slate-500">
                      No trainers found.
                    </td>
                  </tr>
                )}

              {!trainers.isLoading &&
                trainers.data?.data.map((trainer) => (
                  <tr key={trainer.id} className="hover:bg-slate-50">
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-3">
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-50 text-sm font-bold text-brand-700">
                          {trainer.name.charAt(0)}
                        </div>
                        <span className="font-medium text-slate-900">
                          {trainer.name}
                        </span>
                      </div>
                    </td>
                    <td className="px-5 py-4 text-slate-600">
                      {trainer.specialization ?? '—'}
                    </td>
                    <td className="px-5 py-4 text-slate-600">
                      {trainer.experience ?? '—'}
                    </td>
                    <td className="px-5 py-4 text-slate-600">
                      {trainer._count?.courses ?? 0}
                    </td>
                    <td className="px-5 py-4">
                      <div className="flex items-center justify-end gap-3">
                        <button
                          type="button"
                          onClick={() => {
                            setEditing(trainer);
                            setFormOpen(true);
                          }}
                          className="text-xs font-medium text-brand-600 hover:underline"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(trainer)}
                          className="text-xs font-medium text-red-600 hover:underline"
                        >
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      </div>

      <TrainerFormModal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        trainer={editing}
      />

      <ConfirmDialog
        open={deleteTarget !== null}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="Delete Trainer"
        message={`Delete "${deleteTarget?.name}"? This will soft-delete the trainer.`}
        isPending={mutations.deleteTrainer.isPending}
      />
    </div>
  );
}
