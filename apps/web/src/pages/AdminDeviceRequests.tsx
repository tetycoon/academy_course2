import { useState } from 'react';
import { AdminPageHeader } from '@/components/admin/AdminPageHeader';
import { EmptyState } from '@/components/admin/EmptyState';
import { Pagination } from '@/components/admin/Pagination';
import { Select } from '@/components/admin/Select';
import { StatusBadge } from '@/components/admin/StatusBadge';
import { Icon } from '@/components/ui/Icon';
import { Modal } from '@/components/ui/Modal';
import { Skeleton } from '@/components/ui/Skeleton';
import { useToast } from '@/components/ui/Toast';
import {
  useAdminDeviceAccessRequests,
  useDeviceAccessDecisions,
} from '@/hooks/use-device-access';
import { getApiError } from '@/lib/api-error';
import { formatDateTime } from '@/lib/format';
import type { DeviceAccessRequest, DeviceAccessRequestStatus } from '@/types';

const PAGE_SIZE = 20;

const STATUS_OPTIONS: { value: '' | DeviceAccessRequestStatus; label: string }[] = [
  { value: 'PENDING', label: 'Pending' },
  { value: '', label: 'All requests' },
  { value: 'APPROVED', label: 'Approved' },
  { value: 'REJECTED', label: 'Rejected' },
];

type Decision = { request: DeviceAccessRequest; action: 'approve' | 'reject' };

export default function AdminDeviceRequests() {
  const toast = useToast();
  const [page, setPage] = useState(1);
  // Pending first: this screen exists to clear a queue.
  const [status, setStatus] = useState<'' | DeviceAccessRequestStatus>('PENDING');
  const [decision, setDecision] = useState<Decision | null>(null);
  const [note, setNote] = useState('');
  const [error, setError] = useState<unknown>(null);

  const requests = useAdminDeviceAccessRequests({
    status: status || undefined,
    page,
    pageSize: PAGE_SIZE,
  });
  const { approve, reject } = useDeviceAccessDecisions();

  const isPending = approve.isPending || reject.isPending;

  const submit = async () => {
    if (!decision) return;
    const action = decision.action === 'approve' ? approve : reject;
    setError(null);

    try {
      await action.mutateAsync({ id: decision.request.id, note: note.trim() || undefined });
      toast.success(
        decision.action === 'approve'
          ? 'Approved. The student can now use the new device.'
          : 'Request rejected.',
      );
      setDecision(null);
      setNote('');
    } catch (err) {
      setError(err);
      toast.error(getApiError(err) || 'Could not record the decision. Please try again.');
    }
  };

  return (
    <div>
      <AdminPageHeader
        title="New Device Access Requests"
        subtitle="Students asking to open a completed course from a different device. Approving rebinds the course only — completion, progress and certificates are never changed."
        actions={
          <div className="w-44">
            <Select
              value={status}
              onChange={(event) => {
                setStatus(event.target.value as '' | DeviceAccessRequestStatus);
                setPage(1);
              }}
            >
              {STATUS_OPTIONS.map((option) => (
                <option key={option.label} value={option.value}>
                  {option.label}
                </option>
              ))}
            </Select>
          </div>
        }
      />

      <div className="table-shell">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="table-head">
              <tr>
                <th className="px-5 py-3.5">Student</th>
                <th className="px-5 py-3.5">Course</th>
                <th className="px-5 py-3.5">New device</th>
                <th className="px-5 py-3.5">Requested</th>
                <th className="px-5 py-3.5">Status</th>
                <th className="px-5 py-3.5 text-right">Decision</th>
              </tr>
            </thead>
            <tbody>
              {requests.isLoading &&
                Array.from({ length: 5 }).map((_, index) => (
                  <tr key={index}>
                    <td colSpan={6} className="px-5 py-4">
                      <Skeleton className="h-5 w-full" />
                    </td>
                  </tr>
                ))}

              {requests.isError && (
                <tr>
                  <td colSpan={6} className="px-5 py-10 text-center text-slate-500">
                    Failed to load requests.
                  </td>
                </tr>
              )}

              {!requests.isLoading && requests.data?.data.length === 0 && (
                <EmptyState colSpan={6} message="No device access requests to review." />
              )}

              {!requests.isLoading &&
                requests.data?.data.map((request) => (
                  <tr key={request.id} className="table-row">
                    <td className="px-5 py-4">
                      <p className="font-medium text-slate-900">
                        {request.customer?.name ?? 'Unknown student'}
                      </p>
                      <p className="text-xs text-slate-500">{request.customer?.email}</p>
                    </td>
                    <td className="px-5 py-4 text-slate-700">
                      {request.enrollment?.course.title ?? '—'}
                      {request.enrollment?.completedAt && (
                        <p className="text-xs text-slate-400">
                          Completed {formatDateTime(request.enrollment.completedAt)}
                        </p>
                      )}
                    </td>
                    <td className="px-5 py-4 text-slate-600">
                      {request.requestedDeviceLabel ?? 'Unknown device'}
                    </td>
                    <td className="px-5 py-4 text-slate-600">
                      {formatDateTime(request.createdAt)}
                    </td>
                    <td className="px-5 py-4">
                      <StatusBadge
                        status={
                          request.status === 'APPROVED'
                            ? 'active'
                            : request.status === 'REJECTED'
                              ? 'failed'
                              : 'pending'
                        }
                      />
                      {request.decidedByEmail && (
                        <p className="mt-1 text-xs text-slate-400">by {request.decidedByEmail}</p>
                      )}
                    </td>
                    <td className="px-5 py-4 text-right">
                      {request.status === 'PENDING' ? (
                        <div className="inline-flex gap-3">
                          <button
                            type="button"
                            onClick={() => {
                              setDecision({ request, action: 'approve' });
                              setNote('');
                            }}
                            className="text-sm font-medium text-emerald-600 hover:text-emerald-700"
                          >
                            Approve
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setDecision({ request, action: 'reject' });
                              setNote('');
                            }}
                            className="text-sm font-medium text-red-600 hover:text-red-700"
                          >
                            Reject
                          </button>
                        </div>
                      ) : (
                        <span className="text-xs text-slate-400">—</span>
                      )}
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
        {requests.data?.meta && <Pagination meta={requests.data.meta} onPageChange={setPage} />}
      </div>

      <Modal
        open={Boolean(decision)}
        onClose={() => {
          setDecision(null);
          setError(null);
        }}
        title={decision?.action === 'approve' ? 'Approve new device?' : 'Reject request?'}
        error={error}
        onClearError={() => setError(null)}
      >
        <div className="space-y-5">
          <div className="flex gap-4">
            <span
              className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-panel ${
                decision?.action === 'approve'
                  ? 'bg-emerald-50 text-emerald-600'
                  : 'bg-red-50 text-red-600'
              }`}
            >
              <Icon name={decision?.action === 'approve' ? 'check-circle' : 'x'} size={20} />
            </span>
            <p className="pt-1 text-sm leading-6 text-slate-600">
              {decision?.action === 'approve' ? (
                <>
                  <strong>{decision?.request.customer?.name}</strong> will be able to open{' '}
                  <strong>{decision?.request.enrollment?.course.title}</strong> on their new device,
                  and will be signed out of the old one. Their completion, progress and certificate
                  are not affected.
                </>
              ) : (
                <>
                  The request will be declined and the course will stay locked to the original
                  device. The student can ask again later.
                </>
              )}
            </p>
          </div>

          <div>
            <label htmlFor="decision-note" className="mb-1.5 block text-sm font-medium text-slate-700">
              Note (optional — kept in the audit trail)
            </label>
            <textarea
              id="decision-note"
              rows={3}
              value={note}
              onChange={(event) => setNote(event.target.value)}
              placeholder="e.g. Spoke to the student; their old laptop was replaced."
              className="w-full rounded-panel border border-slate-300 px-3.5 py-2.5 text-sm"
            />
          </div>

          <div className="flex justify-end gap-3">
            <button
              type="button"
              onClick={() => setDecision(null)}
              disabled={isPending}
              className="btn-secondary px-5 py-2.5"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={submit}
              disabled={isPending}
              className="btn-primary px-5 py-2.5"
            >
              {isPending
                ? 'Saving…'
                : decision?.action === 'approve'
                  ? 'Approve access'
                  : 'Reject request'}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
