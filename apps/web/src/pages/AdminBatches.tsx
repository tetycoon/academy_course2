import { useEffect, useState } from 'react';
import { AdminPageHeader } from '@/components/admin/AdminPageHeader';
import { Select } from '@/components/admin/Select';
import { Modal } from '@/components/ui/Modal';
import { ConfirmDialog } from '@/components/admin/ConfirmDialog';
import { Skeleton } from '@/components/ui/Skeleton';
import { useToast } from '@/components/ui/Toast';
import { useAdminBatches, useAdminBatchMutations } from '@/hooks/use-admin-batches';
import { useAdminCourses } from '@/hooks/use-admin-courses';
import { useAdminTrainers } from '@/hooks/use-admin-trainers';
import { useAdminCustomers } from '@/hooks/use-admin-customers';
import { formatDate } from '@/lib/format';
import type {
  AdminCourseListItem,
  BatchListItem,
  CreateBatchInput,
  Trainer,
} from '@/types';

export default function AdminBatches() {
  const toast = useToast();
  const [courseId, setCourseId] = useState('');

  const courses = useAdminCourses({ page: 1, pageSize: 100 });
  const trainers = useAdminTrainers();
  const batches = useAdminBatches({ courseId: courseId || undefined });
  const mutations = useAdminBatchMutations();

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<BatchListItem | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<BatchListItem | null>(null);
  const [assignTarget, setAssignTarget] = useState<BatchListItem | null>(null);

  const handleDelete = () => {
    if (!deleteTarget) {
      return;
    }
    mutations.deleteBatch.mutate(deleteTarget.id, {
      onSuccess: () => {
        toast.success(`Deleted "${deleteTarget.name}"`);
        setDeleteTarget(null);
      },
      onError: () => toast.error('Failed to delete batch'),
    });
  };

  return (
    <div>
      <AdminPageHeader
        title="Batches"
        subtitle="Create and manage course batches, assign trainers and students."
        actions={
          <div className="flex flex-wrap items-center gap-3">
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
            <button
              type="button"
              onClick={() => {
                setEditing(null);
                setFormOpen(true);
              }}
              className="btn bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700"
            >
              Add Batch
            </button>
          </div>
        }
      />

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-card">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50">
              <tr>
                <th className="px-5 py-3 font-medium text-slate-600">Batch</th>
                <th className="px-5 py-3 font-medium text-slate-600">Course</th>
                <th className="px-5 py-3 font-medium text-slate-600">Trainer</th>
                <th className="px-5 py-3 font-medium text-slate-600">Slot</th>
                <th className="px-5 py-3 font-medium text-slate-600">Duration</th>
                <th className="px-5 py-3 font-medium text-slate-600">Students</th>
                <th className="px-5 py-3 text-right font-medium text-slate-600">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {batches.isLoading &&
                Array.from({ length: 4 }).map((_, index) => (
                  <tr key={index}>
                    <td colSpan={7} className="px-5 py-4">
                      <Skeleton className="h-5 w-full" />
                    </td>
                  </tr>
                ))}

              {batches.isError && (
                <tr>
                  <td colSpan={7} className="px-5 py-10 text-center text-slate-500">
                    Failed to load batches.
                  </td>
                </tr>
              )}

              {!batches.isLoading &&
                !batches.isError &&
                batches.data &&
                batches.data.data.length === 0 && (
                  <tr>
                    <td colSpan={7} className="px-5 py-10 text-center text-slate-500">
                      No batches found.
                    </td>
                  </tr>
                )}

              {!batches.isLoading &&
                batches.data?.data.map((batch) => (
                  <tr key={batch.id} className="hover:bg-slate-50">
                    <td className="px-5 py-4">
                      <p className="font-medium text-slate-900">{batch.name}</p>
                      {batch.meetingLink && (
                        <p className="truncate text-xs text-slate-500">{batch.meetingLink}</p>
                      )}
                    </td>
                    <td className="px-5 py-4 text-slate-600">
                      {batch.course?.title ?? '—'}
                    </td>
                    <td className="px-5 py-4 text-slate-600">
                      {batch.trainer?.name ?? '—'}
                    </td>
                    <td className="px-5 py-4 text-slate-600">{batch.slotTime ?? '—'}</td>
                    <td className="px-5 py-4 text-slate-600">
                      {batch.startDate || batch.endDate
                        ? `${formatDate(batch.startDate)} → ${formatDate(batch.endDate)}`
                        : '—'}
                    </td>
                    <td className="px-5 py-4 text-slate-600">
                      {batch._count?.enrollments ?? 0}
                    </td>
                    <td className="px-5 py-4">
                      <div className="flex items-center justify-end gap-3">
                        <button
                          type="button"
                          onClick={() => setAssignTarget(batch)}
                          className="text-xs font-medium text-brand-600 hover:underline"
                        >
                          Assign
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditing(batch);
                            setFormOpen(true);
                          }}
                          className="text-xs font-medium text-brand-600 hover:underline"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(batch)}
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

      <BatchFormModal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        batch={editing}
        courses={courses.data?.data ?? []}
        trainers={trainers.data?.data ?? []}
      />

      {assignTarget && (
        <AssignCustomersModal batch={assignTarget} onClose={() => setAssignTarget(null)} />
      )}

      <ConfirmDialog
        open={deleteTarget !== null}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="Delete Batch"
        message={`Delete "${deleteTarget?.name}"?`}
        isPending={mutations.deleteBatch.isPending}
      />
    </div>
  );
}

interface BatchFormModalProps {
  open: boolean;
  onClose: () => void;
  batch: BatchListItem | null;
  courses: AdminCourseListItem[];
  trainers: Trainer[];
}

interface BatchFormState {
  name: string;
  courseId: string;
  trainerId: string;
  slotTime: string;
  meetingLink: string;
  startDate: string;
  endDate: string;
}

function toForm(batch: BatchListItem | null): BatchFormState {
  if (!batch) {
    return {
      name: '',
      courseId: '',
      trainerId: '',
      slotTime: '',
      meetingLink: '',
      startDate: '',
      endDate: '',
    };
  }
  return {
    name: batch.name,
    courseId: batch.course?.id ?? '',
    trainerId: batch.trainer?.id ?? '',
    slotTime: batch.slotTime ?? '',
    meetingLink: batch.meetingLink ?? '',
    startDate: batch.startDate ? batch.startDate.slice(0, 10) : '',
    endDate: batch.endDate ? batch.endDate.slice(0, 10) : '',
  };
}

function BatchFormModal({
  open,
  onClose,
  batch,
  courses,
  trainers,
}: BatchFormModalProps) {
  const toast = useToast();
  const mutations = useAdminBatchMutations();
  const [form, setForm] = useState<BatchFormState>(() => toForm(batch));

  useEffect(() => {
    if (open) {
      setForm(toForm(batch));
    }
  }, [open, batch]);

  const isPending = mutations.createBatch.isPending || mutations.updateBatch.isPending;

  const update = <K extends keyof BatchFormState>(key: K, value: BatchFormState[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();

    const input: CreateBatchInput = {
      name: form.name,
      courseId: form.courseId || undefined,
      trainerId: form.trainerId || undefined,
      slotTime: form.slotTime || undefined,
      meetingLink: form.meetingLink || undefined,
      startDate: form.startDate || undefined,
      endDate: form.endDate || undefined,
    };

    const onSuccess = () => {
      toast.success(batch ? 'Batch updated' : 'Batch created');
      onClose();
    };
    const onError = () => toast.error('Something went wrong. Please try again.');

    if (batch) {
      mutations.updateBatch.mutate({ id: batch.id, input }, { onSuccess, onError });
    } else {
      mutations.createBatch.mutate(input, { onSuccess, onError });
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={batch ? 'Edit Batch' : 'Add Batch'}
      maxWidth="max-w-2xl"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="batch-name" className="input-label">
            Name <span className="text-red-500">*</span>
          </label>
          <input
            id="batch-name"
            required
            value={form.name}
            onChange={(event) => update('name', event.target.value)}
            className="input-base"
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="batch-course" className="input-label">
              Course
            </label>
            <Select
              id="batch-course"
              value={form.courseId}
              onChange={(event) => update('courseId', event.target.value)}
            >
              <option value="">Select course…</option>
              {courses.map((course) => (
                <option key={course.id} value={course.id}>
                  {course.title}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <label htmlFor="batch-trainer" className="input-label">
              Trainer
            </label>
            <Select
              id="batch-trainer"
              value={form.trainerId}
              onChange={(event) => update('trainerId', event.target.value)}
            >
              <option value="">Select trainer…</option>
              {trainers.map((trainer) => (
                <option key={trainer.id} value={trainer.id}>
                  {trainer.name}
                </option>
              ))}
            </Select>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="batch-slot" className="input-label">
              Slot Time
            </label>
            <input
              id="batch-slot"
              value={form.slotTime}
              onChange={(event) => update('slotTime', event.target.value)}
              placeholder="e.g. 6 PM - 8 PM"
              className="input-base"
            />
          </div>
          <div>
            <label htmlFor="batch-link" className="input-label">
              Meeting Link
            </label>
            <input
              id="batch-link"
              value={form.meetingLink}
              onChange={(event) => update('meetingLink', event.target.value)}
              placeholder="https://meet.example.com/…"
              className="input-base"
            />
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="batch-start" className="input-label">
              Start Date
            </label>
            <input
              id="batch-start"
              type="date"
              value={form.startDate}
              onChange={(event) => update('startDate', event.target.value)}
              className="input-base"
            />
          </div>
          <div>
            <label htmlFor="batch-end" className="input-label">
              End Date
            </label>
            <input
              id="batch-end"
              type="date"
              value={form.endDate}
              onChange={(event) => update('endDate', event.target.value)}
              className="input-base"
            />
          </div>
        </div>

        <div className="flex justify-end gap-3 border-t border-slate-100 pt-4">
          <button
            type="button"
            onClick={onClose}
            disabled={isPending}
            className="btn border border-slate-300 px-4 py-2 text-sm text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={isPending}
            className="btn bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700 disabled:opacity-50"
          >
            {isPending ? 'Saving…' : batch ? 'Save Changes' : 'Create Batch'}
          </button>
        </div>
      </form>
    </Modal>
  );
}

function AssignCustomersModal({
  batch,
  onClose,
}: {
  batch: BatchListItem;
  onClose: () => void;
}) {
  const toast = useToast();
  const customers = useAdminCustomers({ page: 1, pageSize: 200 });
  const mutations = useAdminBatchMutations();
  const [selected, setSelected] = useState<Record<string, boolean>>({});

  const toggle = (id: string) => {
    setSelected((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    const customerIds = Object.entries(selected)
      .filter(([, isSelected]) => isSelected)
      .map(([id]) => id);

    if (customerIds.length === 0) {
      toast.error('Select at least one customer');
      return;
    }

    mutations.assignCustomers.mutate(
      { id: batch.id, input: { customerIds } },
      {
        onSuccess: () => {
          toast.success(`Assigned ${customerIds.length} customer(s) to "${batch.name}"`);
          onClose();
        },
        onError: () => toast.error('Failed to assign customers'),
      },
    );
  };

  return (
    <Modal open onClose={onClose} title={`Assign Customers · ${batch.name}`} maxWidth="max-w-xl">
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="max-h-80 overflow-y-auto rounded-xl border border-slate-200">
          {customers.isLoading ? (
            <div className="space-y-3 p-4">
              <Skeleton className="h-6 w-full" />
              <Skeleton className="h-6 w-full" />
            </div>
          ) : customers.data && customers.data.data.length > 0 ? (
            <ul className="divide-y divide-slate-100">
              {customers.data.data.map((customer) => (
                <li key={customer.id}>
                  <label className="flex cursor-pointer items-center gap-3 px-4 py-3 hover:bg-slate-50">
                    <input
                      type="checkbox"
                      checked={selected[customer.id] ?? false}
                      onChange={() => toggle(customer.id)}
                      className="h-4 w-4 rounded border-slate-300 text-brand-600"
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium text-slate-900">
                        {customer.name}
                      </span>
                      <span className="block truncate text-xs text-slate-500">
                        {customer.email}
                      </span>
                    </span>
                  </label>
                </li>
              ))}
            </ul>
          ) : (
            <p className="px-4 py-8 text-center text-sm text-slate-500">
              No customers found.
            </p>
          )}
        </div>

        <div className="flex justify-end gap-3 border-t border-slate-100 pt-4">
          <button
            type="button"
            onClick={onClose}
            disabled={mutations.assignCustomers.isPending}
            className="btn border border-slate-300 px-4 py-2 text-sm text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={mutations.assignCustomers.isPending}
            className="btn bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700 disabled:opacity-50"
          >
            {mutations.assignCustomers.isPending ? 'Assigning…' : 'Assign Selected'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
