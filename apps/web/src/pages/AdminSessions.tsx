import { useEffect, useState } from 'react';
import { AdminPageHeader } from '@/components/admin/AdminPageHeader';
import { SearchInput } from '@/components/admin/SearchInput';
import { Select } from '@/components/admin/Select';
import { Pagination } from '@/components/admin/Pagination';
import { EmptyState } from '@/components/admin/EmptyState';
import { StatusBadge } from '@/components/admin/StatusBadge';
import { Modal } from '@/components/ui/Modal';
import { ConfirmDialog } from '@/components/admin/ConfirmDialog';
import { Skeleton } from '@/components/ui/Skeleton';
import { useToast } from '@/components/ui/Toast';
import {
  useAdminSessions,
  useAdminSessionMutations,
} from '@/hooks/use-admin-sessions';
import { useAdminCourses } from '@/hooks/use-admin-courses';
import { useAdminTrainers } from '@/hooks/use-admin-trainers';
import { useAdminBatches } from '@/hooks/use-admin-batches';
import { formatDateTime } from '@/lib/format';
import type {
  AdminCourseListItem,
  BatchListItem,
  CreateSessionInput,
  SessionListItem,
  SessionStatusType,
  Trainer,
} from '@/types';

const PAGE_SIZE = 10;

const STATUS_OPTIONS: { value: '' | SessionStatusType; label: string }[] = [
  { value: '', label: 'All statuses' },
  { value: 'SCHEDULED', label: 'Scheduled' },
  { value: 'LIVE', label: 'Live' },
  { value: 'COMPLETED', label: 'Completed' },
  { value: 'CANCELLED', label: 'Cancelled' },
];

export default function AdminSessions() {
  const toast = useToast();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<'' | SessionStatusType>('');
  const [courseId, setCourseId] = useState('');

  const courses = useAdminCourses({ page: 1, pageSize: 100 });
  const trainers = useAdminTrainers();
  const batches = useAdminBatches();
  const sessions = useAdminSessions({
    page,
    pageSize: PAGE_SIZE,
    search: search || undefined,
    status: status || undefined,
    courseId: courseId || undefined,
  });
  const mutations = useAdminSessionMutations();

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<SessionListItem | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<SessionListItem | null>(null);

  useEffect(() => {
    setPage(1);
  }, [search, status, courseId]);

  const handleDelete = () => {
    if (!deleteTarget) {
      return;
    }
    mutations.deleteSession.mutate(deleteTarget.id, {
      onSuccess: () => {
        toast.success(`Deleted "${deleteTarget.title}"`);
        setDeleteTarget(null);
      },
      onError: () => toast.error('Failed to delete session'),
    });
  };

  const meta = sessions.data?.meta;

  return (
    <div>
      <AdminPageHeader
        title="Sessions"
        subtitle="Schedule live sessions, track status and send reminders."
        actions={
          <div className="flex flex-wrap items-center gap-3">
            <SearchInput value={search} onChange={setSearch} placeholder="Search sessions…" />
            <div className="w-40">
              <Select
                value={status}
                onChange={(event) =>
                  setStatus(event.target.value as '' | SessionStatusType)
                }
              >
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
            <button
              type="button"
              onClick={() => {
                setEditing(null);
                setFormOpen(true);
              }}
              className="btn bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700"
            >
              Add Session
            </button>
          </div>
        }
      />

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-card">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50">
              <tr>
                <th className="px-5 py-3 font-medium text-slate-600">Session</th>
                <th className="px-5 py-3 font-medium text-slate-600">Course</th>
                <th className="px-5 py-3 font-medium text-slate-600">Trainer</th>
                <th className="px-5 py-3 font-medium text-slate-600">Batch</th>
                <th className="px-5 py-3 font-medium text-slate-600">Scheduled At</th>
                <th className="px-5 py-3 font-medium text-slate-600">Status</th>
                <th className="px-5 py-3 text-right font-medium text-slate-600">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {sessions.isLoading &&
                Array.from({ length: 5 }).map((_, index) => (
                  <tr key={index}>
                    <td colSpan={7} className="px-5 py-4">
                      <Skeleton className="h-5 w-full" />
                    </td>
                  </tr>
                ))}

              {sessions.isError && (
                <tr>
                  <td colSpan={7} className="px-5 py-10 text-center text-slate-500">
                    Failed to load sessions.
                  </td>
                </tr>
              )}

              {!sessions.isLoading &&
                !sessions.isError &&
                sessions.data &&
                sessions.data.data.length === 0 && (
                  <EmptyState colSpan={7} message="No sessions found." />
                )}

              {!sessions.isLoading &&
                sessions.data?.data.map((session) => (
                  <tr key={session.id} className="hover:bg-slate-50">
                    <td className="px-5 py-4">
                      <p className="font-medium text-slate-900">{session.title}</p>
                      {session.meetingLink && (
                        <p className="truncate text-xs text-slate-500">
                          {session.meetingLink}
                        </p>
                      )}
                    </td>
                    <td className="px-5 py-4 text-slate-600">{session.course.title}</td>
                    <td className="px-5 py-4 text-slate-600">
                      {session.trainer?.name ?? '—'}
                    </td>
                    <td className="px-5 py-4 text-slate-600">
                      {session.batch?.name ?? '—'}
                    </td>
                    <td className="px-5 py-4 text-slate-600">
                      {formatDateTime(session.scheduledAt)}
                    </td>
                    <td className="px-5 py-4">
                      <StatusBadge status={session.status} />
                    </td>
                    <td className="px-5 py-4">
                      <div className="flex items-center justify-end gap-3">
                        <button
                          type="button"
                          onClick={() =>
                            mutations.sendReminder.mutate(session.id, {
                              onSuccess: () => toast.success('Reminder sent'),
                              onError: () => toast.error('Failed to send reminder'),
                            })
                          }
                          disabled={mutations.sendReminder.isPending}
                          className="text-xs font-medium text-brand-600 hover:underline disabled:opacity-50"
                        >
                          Remind
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditing(session);
                            setFormOpen(true);
                          }}
                          className="text-xs font-medium text-brand-600 hover:underline"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(session)}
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
        {meta && <Pagination meta={meta} onPageChange={setPage} />}
      </div>

      <SessionFormModal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        session={editing}
        courses={courses.data?.data ?? []}
        trainers={trainers.data?.data ?? []}
        batches={batches.data?.data ?? []}
      />

      <ConfirmDialog
        open={deleteTarget !== null}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="Delete Session"
        message={`Delete "${deleteTarget?.title}"?`}
        isPending={mutations.deleteSession.isPending}
      />
    </div>
  );
}

interface SessionFormModalProps {
  open: boolean;
  onClose: () => void;
  session: SessionListItem | null;
  courses: AdminCourseListItem[];
  trainers: Trainer[];
  batches: BatchListItem[];
}

interface SessionFormState {
  title: string;
  meetingLink: string;
  scheduledAt: string;
  duration: string;
  status: SessionStatusType;
  courseId: string;
  trainerId: string;
  batchId: string;
}

function toForm(session: SessionListItem | null): SessionFormState {
  if (!session) {
    return {
      title: '',
      meetingLink: '',
      scheduledAt: '',
      duration: '',
      status: 'SCHEDULED',
      courseId: '',
      trainerId: '',
      batchId: '',
    };
  }
  return {
    title: session.title,
    meetingLink: session.meetingLink,
    scheduledAt: session.scheduledAt ? new Date(session.scheduledAt).toISOString().slice(0, 16) : '',
    duration: session.duration != null ? String(session.duration) : '',
    status: session.status,
    courseId: session.course.id,
    trainerId: session.trainer?.id ?? '',
    batchId: session.batch?.id ?? '',
  };
}

function SessionFormModal({
  open,
  onClose,
  session,
  courses,
  trainers,
  batches,
}: SessionFormModalProps) {
  const toast = useToast();
  const mutations = useAdminSessionMutations();
  const [form, setForm] = useState<SessionFormState>(() => toForm(session));

  useEffect(() => {
    if (open) {
      setForm(toForm(session));
    }
  }, [open, session]);

  const isPending =
    mutations.createSession.isPending || mutations.updateSession.isPending;

  const update = <K extends keyof SessionFormState>(
    key: K,
    value: SessionFormState[K],
  ) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();

    const input: CreateSessionInput = {
      courseId: form.courseId,
      title: form.title,
      meetingLink: form.meetingLink,
      scheduledAt: form.scheduledAt ? new Date(form.scheduledAt).toISOString() : new Date().toISOString(),
      duration: form.duration ? Number(form.duration) : undefined,
      status: form.status,
      trainerId: form.trainerId || undefined,
      batchId: form.batchId || undefined,
    };

    const onSuccess = () => {
      toast.success(session ? 'Session updated' : 'Session created');
      onClose();
    };
    const onError = () => toast.error('Something went wrong. Please try again.');

    if (session) {
      mutations.updateSession.mutate({ id: session.id, input }, { onSuccess, onError });
    } else {
      mutations.createSession.mutate(input, { onSuccess, onError });
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={session ? 'Edit Session' : 'Add Session'}
      maxWidth="max-w-2xl"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="session-title" className="input-label">
              Title <span className="text-red-500">*</span>
            </label>
            <input
              id="session-title"
              required
              value={form.title}
              onChange={(event) => update('title', event.target.value)}
              className="input-base"
            />
          </div>
          <div>
            <label htmlFor="session-course" className="input-label">
              Course <span className="text-red-500">*</span>
            </label>
            <Select
              id="session-course"
              required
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
        </div>

        <div>
          <label htmlFor="session-link" className="input-label">
            Meeting Link <span className="text-red-500">*</span>
          </label>
          <input
            id="session-link"
            required
            value={form.meetingLink}
            onChange={(event) => update('meetingLink', event.target.value)}
            placeholder="https://meet.example.com/…"
            className="input-base"
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="session-time" className="input-label">
              Scheduled At <span className="text-red-500">*</span>
            </label>
            <input
              id="session-time"
              required
              type="datetime-local"
              value={form.scheduledAt}
              onChange={(event) => update('scheduledAt', event.target.value)}
              className="input-base"
            />
          </div>
          <div>
            <label htmlFor="session-duration" className="input-label">
              Duration (minutes)
            </label>
            <input
              id="session-duration"
              type="number"
              min={1}
              value={form.duration}
              onChange={(event) => update('duration', event.target.value)}
              placeholder="e.g. 60"
              className="input-base"
            />
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label htmlFor="session-trainer" className="input-label">
              Trainer
            </label>
            <Select
              id="session-trainer"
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
          <div>
            <label htmlFor="session-batch" className="input-label">
              Batch
            </label>
            <Select
              id="session-batch"
              value={form.batchId}
              onChange={(event) => update('batchId', event.target.value)}
            >
              <option value="">Select batch…</option>
              {batches.map((batch) => (
                <option key={batch.id} value={batch.id}>
                  {batch.name}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <label htmlFor="session-status" className="input-label">
              Status
            </label>
            <Select
              id="session-status"
              value={form.status}
              onChange={(event) => update('status', event.target.value as SessionStatusType)}
            >
              {STATUS_OPTIONS.filter((option) => option.value !== '').map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </Select>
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
            {isPending ? 'Saving…' : session ? 'Save Changes' : 'Create Session'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
