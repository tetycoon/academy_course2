import { useEffect, useState } from 'react';
import { AdminPageHeader } from '@/components/admin/AdminPageHeader';
import { SearchInput } from '@/components/admin/SearchInput';
import { Select } from '@/components/admin/Select';
import { Pagination } from '@/components/admin/Pagination';
import { EmptyState } from '@/components/admin/EmptyState';
import { StatusBadge } from '@/components/admin/StatusBadge';
import { Modal } from '@/components/ui/Modal';
import { Skeleton } from '@/components/ui/Skeleton';
import { useToast } from '@/components/ui/Toast';
import {
  useAdminEnrollments,
  useAdminEnrollment,
  useAdminEnrollmentMutations,
} from '@/hooks/use-admin-enrollments';
import { useAdminCourses } from '@/hooks/use-admin-courses';
import { useAdminTrainers } from '@/hooks/use-admin-trainers';
import { useAdminBatches } from '@/hooks/use-admin-batches';
import { formatDate } from '@/lib/format';
import type { EnrollmentStatusType } from '@/types';

const PAGE_SIZE = 10;

const STATUS_OPTIONS: { value: '' | EnrollmentStatusType; label: string }[] = [
  { value: '', label: 'All statuses' },
  { value: 'ACTIVE', label: 'Active' },
  { value: 'COMPLETED', label: 'Completed' },
  { value: 'CANCELLED', label: 'Cancelled' },
];

export default function AdminEnrollments() {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<'' | EnrollmentStatusType>('');
  const [courseId, setCourseId] = useState('');

  const courses = useAdminCourses({ page: 1, pageSize: 100 });
  const enrollments = useAdminEnrollments({
    page,
    pageSize: PAGE_SIZE,
    search: search || undefined,
    status: status || undefined,
    courseId: courseId || undefined,
  });

  const [detailId, setDetailId] = useState<string | null>(null);

  useEffect(() => {
    setPage(1);
  }, [search, status, courseId]);

  const meta = enrollments.data?.meta;

  return (
    <div>
      <AdminPageHeader
        title="Enrollments"
        subtitle="Track who enrolled, assign trainers and batches, and monitor progress."
        actions={
          <div className="flex flex-wrap items-center gap-3">
            <SearchInput value={search} onChange={setSearch} placeholder="Search customer…" />
            <div className="w-40">
              <Select value={status} onChange={(event) => setStatus(event.target.value as '' | EnrollmentStatusType)}>
                {STATUS_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </Select>
            </div>
            <div className="w-52">
              <Select value={courseId} onChange={(event) => setCourseId(event.target.value)}>
                <option value="">All courses</option>
                {courses.data?.data.map((course) => (
                  <option key={course.id} value={course.id}>
                    {course.title}
                  </option>
                ))}
              </Select>
            </div>
          </div>
        }
      />

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-card">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50">
              <tr>
                <th className="px-5 py-3 font-medium text-slate-600">Customer</th>
                <th className="px-5 py-3 font-medium text-slate-600">Course</th>
                <th className="px-5 py-3 font-medium text-slate-600">Trainer</th>
                <th className="px-5 py-3 font-medium text-slate-600">Batch</th>
                <th className="px-5 py-3 font-medium text-slate-600">Progress</th>
                <th className="px-5 py-3 font-medium text-slate-600">Status</th>
                <th className="px-5 py-3 font-medium text-slate-600">Enrolled</th>
                <th className="px-5 py-3 text-right font-medium text-slate-600">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {enrollments.isLoading &&
                Array.from({ length: 5 }).map((_, index) => (
                  <tr key={index}>
                    <td colSpan={8} className="px-5 py-4">
                      <Skeleton className="h-5 w-full" />
                    </td>
                  </tr>
                ))}

              {enrollments.isError && (
                <tr>
                  <td colSpan={8} className="px-5 py-10 text-center text-slate-500">
                    Failed to load enrollments.
                  </td>
                </tr>
              )}

              {!enrollments.isLoading &&
                !enrollments.isError &&
                enrollments.data &&
                enrollments.data.data.length === 0 && (
                  <EmptyState colSpan={8} message="No enrollments found." />
                )}

              {!enrollments.isLoading &&
                enrollments.data?.data.map((enrollment) => (
                  <tr key={enrollment.id} className="hover:bg-slate-50">
                    <td className="px-5 py-4">
                      <p className="font-medium text-slate-900">{enrollment.customer.name}</p>
                      <p className="truncate text-xs text-slate-500">{enrollment.customer.email}</p>
                    </td>
                    <td className="px-5 py-4">
                      <p className="max-w-[14rem] truncate text-slate-900">{enrollment.course.title}</p>
                      {enrollment.plan && (
                        <p className="text-xs text-slate-500">{enrollment.plan.planName}</p>
                      )}
                    </td>
                    <td className="px-5 py-4 text-slate-600">
                      {enrollment.trainer?.name ?? '—'}
                    </td>
                    <td className="px-5 py-4 text-slate-600">
                      {enrollment.batch?.name ?? '—'}
                    </td>
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-2">
                        <div className="h-1.5 w-20 overflow-hidden rounded-full bg-slate-100">
                          <div
                            className="h-full rounded-full bg-brand-500"
                            style={{ width: `${enrollment.progress}%` }}
                          />
                        </div>
                        <span className="text-xs text-slate-500">{enrollment.progress}%</span>
                      </div>
                    </td>
                    <td className="px-5 py-4">
                      <StatusBadge status={enrollment.status} />
                    </td>
                    <td className="px-5 py-4 text-slate-600">
                      {formatDate(enrollment.enrolledAt)}
                    </td>
                    <td className="px-5 py-4 text-right">
                      <button
                        type="button"
                        onClick={() => setDetailId(enrollment.id)}
                        className="text-xs font-medium text-brand-600 hover:underline"
                      >
                        Manage
                      </button>
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
        {meta && <Pagination meta={meta} onPageChange={setPage} />}
      </div>

      {detailId && (
        <EnrollmentDetailModal enrollmentId={detailId} onClose={() => setDetailId(null)} />
      )}
    </div>
  );
}

function EnrollmentDetailModal({
  enrollmentId,
  onClose,
}: {
  enrollmentId: string;
  onClose: () => void;
}) {
  const toast = useToast();
  const { data: enrollment, isLoading, isError } = useAdminEnrollment(enrollmentId);
  const mutations = useAdminEnrollmentMutations();
  const trainers = useAdminTrainers();
  const batches = useAdminBatches();

  const [trainerId, setTrainerId] = useState('');
  const [batchId, setBatchId] = useState('');
  const [progress, setProgress] = useState('');

  useEffect(() => {
    if (enrollment) {
      setTrainerId(enrollment.trainer?.id ?? '');
      setBatchId(enrollment.batch?.id ?? '');
      setProgress(String(enrollment.progress));
    }
  }, [enrollment]);

  const handleSaveTrainer = (event: React.FormEvent) => {
    event.preventDefault();
    if (!trainerId) {
      toast.error('Select a trainer');
      return;
    }
    mutations.assignTrainer.mutate(
      { id: enrollmentId, input: { trainerId } },
      {
        onSuccess: () => toast.success('Trainer assigned'),
        onError: () => toast.error('Failed to assign trainer'),
      },
    );
  };

  const handleSaveBatch = (event: React.FormEvent) => {
    event.preventDefault();
    if (!batchId) {
      toast.error('Select a batch');
      return;
    }
    mutations.assignBatch.mutate(
      { id: enrollmentId, input: { batchId } },
      {
        onSuccess: () => toast.success('Batch assigned'),
        onError: () => toast.error('Failed to assign batch'),
      },
    );
  };

  const handleSaveProgress = (event: React.FormEvent) => {
    event.preventDefault();
    const value = Number(progress);
    if (Number.isNaN(value) || value < 0 || value > 100) {
      toast.error('Progress must be between 0 and 100');
      return;
    }
    mutations.updateProgress.mutate(
      { id: enrollmentId, input: { progress: value } },
      {
        onSuccess: () => toast.success('Progress updated'),
        onError: () => toast.error('Failed to update progress'),
      },
    );
  };

  return (
    <Modal open onClose={onClose} title="Manage Enrollment" maxWidth="max-w-2xl">
      {isLoading ? (
        <Skeleton className="h-64 w-full" />
      ) : isError || !enrollment ? (
        <p className="py-8 text-center text-sm text-slate-500">
          Failed to load enrollment.
        </p>
      ) : (
        <div className="space-y-5">
          <div className="rounded-xl bg-slate-50 p-4">
            <p className="font-medium text-slate-900">{enrollment.customer.name}</p>
            <p className="mt-1 text-sm text-slate-500">{enrollment.course.title}</p>
            <div className="mt-2 flex flex-wrap items-center gap-3 text-sm">
              <StatusBadge status={enrollment.status} />
              <span className="text-slate-500">
                Enrolled {formatDate(enrollment.enrolledAt)}
              </span>
              {enrollment.payment && (
                <span className="text-slate-500">
                  Paid {enrollment.payment.amount}
                </span>
              )}
            </div>
          </div>

          <div className="grid gap-5 sm:grid-cols-2">
            <form onSubmit={handleSaveTrainer} className="space-y-2">
              <label htmlFor="assign-trainer" className="input-label">
                Assign Trainer
              </label>
              <Select
                id="assign-trainer"
                value={trainerId}
                onChange={(event) => setTrainerId(event.target.value)}
              >
                <option value="">Select trainer…</option>
                {trainers.data?.data.map((trainer) => (
                  <option key={trainer.id} value={trainer.id}>
                    {trainer.name}
                  </option>
                ))}
              </Select>
              <button
                type="submit"
                disabled={mutations.assignTrainer.isPending}
                className="btn bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700 disabled:opacity-50"
              >
                {mutations.assignTrainer.isPending ? 'Saving…' : 'Assign Trainer'}
              </button>
            </form>

            <form onSubmit={handleSaveBatch} className="space-y-2">
              <label htmlFor="assign-batch" className="input-label">
                Assign Batch
              </label>
              <Select
                id="assign-batch"
                value={batchId}
                onChange={(event) => setBatchId(event.target.value)}
              >
                <option value="">Select batch…</option>
                {batches.data?.data.map((batch) => (
                  <option key={batch.id} value={batch.id}>
                    {batch.name}
                  </option>
                ))}
              </Select>
              <button
                type="submit"
                disabled={mutations.assignBatch.isPending}
                className="btn bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700 disabled:opacity-50"
              >
                {mutations.assignBatch.isPending ? 'Saving…' : 'Assign Batch'}
              </button>
            </form>
          </div>

          <div className="grid gap-5 sm:grid-cols-2">
            <form onSubmit={handleSaveProgress} className="space-y-2">
              <label htmlFor="update-progress" className="input-label">
                Progress (%)
              </label>
              <div className="flex gap-2">
                <input
                  id="update-progress"
                  type="number"
                  min={0}
                  max={100}
                  value={progress}
                  onChange={(event) => setProgress(event.target.value)}
                  className="input-base"
                />
                <button
                  type="submit"
                  disabled={mutations.updateProgress.isPending}
                  className="btn shrink-0 bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700 disabled:opacity-50"
                >
                  Save
                </button>
              </div>
            </form>

            <div className="flex flex-col justify-end gap-2">
              {enrollment.status === 'ACTIVE' && (
                <button
                  type="button"
                  onClick={() =>
                    mutations.completeEnrollment.mutate(enrollmentId, {
                      onSuccess: () => toast.success('Enrollment completed'),
                      onError: () => toast.error('Failed to complete enrollment'),
                    })
                  }
                  disabled={mutations.completeEnrollment.isPending}
                  className="btn bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700 disabled:opacity-50"
                >
                  {mutations.completeEnrollment.isPending ? 'Completing…' : 'Mark Complete'}
                </button>
              )}
              {enrollment.certificate && (
                <p className="text-xs text-slate-500">
                  Certificate: {enrollment.certificate.certificateId} (
                  {enrollment.certificate.status})
                </p>
              )}
            </div>
          </div>

          <div className="flex justify-end border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="btn border border-slate-300 px-4 py-2 text-sm text-slate-700 hover:bg-slate-50"
            >
              Close
            </button>
          </div>
        </div>
      )}
    </Modal>
  );
}
