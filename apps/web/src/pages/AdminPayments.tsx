import { useEffect, useState } from 'react';
import { AdminPageHeader } from '@/components/admin/AdminPageHeader';
import { SearchInput } from '@/components/admin/SearchInput';
import { Select } from '@/components/admin/Select';
import { Pagination } from '@/components/admin/Pagination';
import { EmptyState } from '@/components/admin/EmptyState';
import { StatusBadge } from '@/components/admin/StatusBadge';
import { ConfirmDialog } from '@/components/admin/ConfirmDialog';
import { Skeleton } from '@/components/ui/Skeleton';
import { useToast } from '@/components/ui/Toast';
import {
  useAdminPayments,
  useAdminPaymentMutations,
} from '@/hooks/use-admin-payments';
import { formatDateTime, formatINR } from '@/lib/format';
import type { PaymentListItem, PaymentStatusType } from '@/types';

const PAGE_SIZE = 10;

const STATUS_OPTIONS: { value: '' | PaymentStatusType; label: string }[] = [
  { value: '', label: 'All statuses' },
  { value: 'CREATED', label: 'Created' },
  { value: 'CAPTURED', label: 'Captured' },
  { value: 'FAILED', label: 'Failed' },
  { value: 'REFUNDED', label: 'Refunded' },
];

export default function AdminPayments() {
  const toast = useToast();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<'' | PaymentStatusType>('');

  const payments = useAdminPayments({
    page,
    pageSize: PAGE_SIZE,
    search: search || undefined,
    status: status || undefined,
  });
  const mutations = useAdminPaymentMutations();

  const [refundTarget, setRefundTarget] = useState<PaymentListItem | null>(null);

  useEffect(() => {
    setPage(1);
  }, [search, status]);

  const handleRefund = () => {
    if (!refundTarget) {
      return;
    }
    mutations.refundPayment.mutate(refundTarget.id, {
      onSuccess: () => {
        toast.success(`Refunded ${formatINR(refundTarget.amount)}`);
        setRefundTarget(null);
      },
      onError: () => toast.error('Failed to process refund'),
    });
  };

  const meta = payments.data?.meta;

  return (
    <div>
      <AdminPageHeader
        title="Payments"
        subtitle="Monitor all transactions and process refunds."
        actions={
          <div className="flex flex-wrap items-center gap-3">
            <SearchInput value={search} onChange={setSearch} placeholder="Search customer…" />
            <div className="w-40">
              <Select
                value={status}
                onChange={(event) =>
                  setStatus(event.target.value as '' | PaymentStatusType)
                }
              >
                {STATUS_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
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
                <th className="px-5 py-3 font-medium text-slate-600">Course / Plan</th>
                <th className="px-5 py-3 font-medium text-slate-600">Order ID</th>
                <th className="px-5 py-3 font-medium text-slate-600">Amount</th>
                <th className="px-5 py-3 font-medium text-slate-600">Status</th>
                <th className="px-5 py-3 font-medium text-slate-600">Paid</th>
                <th className="px-5 py-3 text-right font-medium text-slate-600">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {payments.isLoading &&
                Array.from({ length: 5 }).map((_, index) => (
                  <tr key={index}>
                    <td colSpan={7} className="px-5 py-4">
                      <Skeleton className="h-5 w-full" />
                    </td>
                  </tr>
                ))}

              {payments.isError && (
                <tr>
                  <td colSpan={7} className="px-5 py-10 text-center text-slate-500">
                    Failed to load payments.
                  </td>
                </tr>
              )}

              {!payments.isLoading &&
                !payments.isError &&
                payments.data &&
                payments.data.data.length === 0 && (
                  <EmptyState colSpan={7} message="No payments found." />
                )}

              {!payments.isLoading &&
                payments.data?.data.map((payment) => (
                  <tr key={payment.id} className="hover:bg-slate-50">
                    <td className="px-5 py-4">
                      <p className="font-medium text-slate-900">
                        {payment.customer?.name ?? '—'}
                      </p>
                      <p className="truncate text-xs text-slate-500">
                        {payment.customer?.email}
                      </p>
                    </td>
                    <td className="px-5 py-4">
                      <p className="max-w-[14rem] truncate text-slate-900">
                        {payment.enrollment?.course.title ?? '—'}
                      </p>
                      {payment.enrollment?.plan && (
                        <p className="text-xs text-slate-500">
                          {payment.enrollment.plan.planName}
                        </p>
                      )}
                    </td>
                    <td className="px-5 py-4">
                      <p className="font-mono text-xs text-slate-600">
                        {payment.razorpayOrderId}
                      </p>
                      {payment.razorpayPaymentId && (
                        <p className="font-mono text-xs text-slate-400">
                          {payment.razorpayPaymentId}
                        </p>
                      )}
                    </td>
                    <td className="px-5 py-4 font-medium text-slate-900">
                      {formatINR(payment.amount)}
                    </td>
                    <td className="px-5 py-4">
                      <StatusBadge status={payment.status} />
                    </td>
                    <td className="px-5 py-4 text-slate-600">
                      {formatDateTime(payment.paidAt ?? payment.createdAt)}
                    </td>
                    <td className="px-5 py-4">
                      <div className="flex justify-end">
                        {payment.status === 'CAPTURED' && (
                          <button
                            type="button"
                            onClick={() => setRefundTarget(payment)}
                            className="text-xs font-medium text-red-600 hover:underline"
                          >
                            Refund
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
        {meta && <Pagination meta={meta} onPageChange={setPage} />}
      </div>

      <ConfirmDialog
        open={refundTarget !== null}
        onClose={() => setRefundTarget(null)}
        onConfirm={handleRefund}
        title="Process Refund"
        confirmLabel="Refund"
        message={
          refundTarget
            ? `Refund ${formatINR(refundTarget.amount)} to "${refundTarget.customer?.name}"? This will mark the payment as refunded.`
            : ''
        }
        isPending={mutations.refundPayment.isPending}
      />
    </div>
  );
}
