import { useState } from 'react';
import { useMyInvoice, useMyPayments } from '@/hooks/use-checkout';
import { Price } from '@/components/ui/Price';
import { Skeleton } from '@/components/ui/Skeleton';
import { Modal } from '@/components/ui/Modal';
import type { InvoiceData, MyPaymentListItem } from '@/types';

const STATUS_STYLES: Record<MyPaymentListItem['status'], string> = {
  CREATED: 'bg-slate-100 text-slate-600',
  CAPTURED: 'bg-emerald-100 text-emerald-700',
  FAILED: 'bg-red-100 text-red-700',
  REFUNDED: 'bg-amber-100 text-amber-700',
};

export default function PortalPayments() {
  const { data, isLoading } = useMyPayments();
  const [invoiceId, setInvoiceId] = useState<string | null>(null);
  const invoice = useMyInvoice(invoiceId);

  if (isLoading) {
    return <Skeleton className="h-64 w-full" variant="rectangular" />;
  }

  const payments = data?.data ?? [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Payment History</h1>
        <p className="mt-1 text-sm text-slate-500">
          Your past payments and receipts.
        </p>
      </div>

      {payments.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center">
          <p className="text-sm text-slate-500">No payments yet.</p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-100 text-left text-xs uppercase text-slate-400">
                  <th className="px-5 py-3 font-medium">Course</th>
                  <th className="px-5 py-3 font-medium">Order ID</th>
                  <th className="px-5 py-3 font-medium">Amount</th>
                  <th className="px-5 py-3 font-medium">Status</th>
                  <th className="px-5 py-3 font-medium">Date</th>
                  <th className="px-5 py-3 font-medium">Invoice</th>
                </tr>
              </thead>
              <tbody>
                {payments.map((payment) => (
                  <tr
                    key={payment.id}
                    className="border-b border-slate-50 last:border-0"
                  >
                    <td className="px-5 py-4 font-medium text-slate-900">
                      {payment.course.title}
                    </td>
                    <td className="px-5 py-4 font-mono text-xs text-slate-500">
                      {payment.razorpayOrderId}
                    </td>
                    <td className="px-5 py-4">
                      <Price value={payment.amount} />
                    </td>
                    <td className="px-5 py-4">
                      <span
                        className={`rounded-full px-2 py-0.5 text-xs font-medium ${STATUS_STYLES[payment.status]}`}
                      >
                        {payment.status}
                      </span>
                    </td>
                    <td className="px-5 py-4 text-slate-500">
                      {new Date(payment.createdAt).toLocaleDateString()}
                    </td>
                    <td className="px-5 py-4">
                      <button
                        type="button"
                        onClick={() => setInvoiceId(payment.id)}
                        className="text-brand-600 hover:underline"
                      >
                        View
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <InvoiceModal
        open={invoiceId !== null}
        onClose={() => setInvoiceId(null)}
        data={invoice.data}
        isLoading={invoice.isLoading}
      />
    </div>
  );
}

function InvoiceModal({
  open,
  onClose,
  data,
  isLoading,
}: {
  open: boolean;
  onClose: () => void;
  data: InvoiceData | undefined;
  isLoading: boolean;
}) {
  return (
    <Modal open={open} onClose={onClose} title={data?.invoiceNumber ?? 'Invoice'}>
      {isLoading && <p className="text-sm text-slate-500">Loading invoice...</p>}
      {!isLoading && data && (
        <div className="space-y-5 text-sm">
          <div>
            <p className="text-xs uppercase tracking-wide text-slate-400">Billed to</p>
            <p className="mt-1 font-semibold text-slate-900">{data.customer.name}</p>
            <p className="text-slate-600">{data.customer.email}</p>
            {data.customer.mobile && (
              <p className="text-slate-600">{data.customer.mobile}</p>
            )}
            {data.customer.city && (
              <p className="text-slate-600">
                {[data.customer.city, data.customer.state].filter(Boolean).join(', ')}
              </p>
            )}
          </div>

          <div className="rounded-xl bg-slate-50 p-4">
            <div className="flex items-center justify-between">
              <span className="text-slate-600">{data.course.title}</span>
              <span className="text-xs text-slate-500">
                {data.plan?.planName ?? 'Course plan'}
              </span>
            </div>
            <div className="mt-2 flex items-center justify-between border-t border-slate-200 pt-2">
              <span className="font-semibold text-slate-900">Total ({data.currency})</span>
              <span className="text-lg font-bold text-slate-900">
                <Price value={data.amount} />
              </span>
            </div>
          </div>

          <dl className="space-y-1.5 text-xs text-slate-500">
            <div className="flex justify-between">
              <dt>Order ID</dt>
              <dd className="font-mono">{data.razorpayOrderId}</dd>
            </div>
            {data.razorpayPaymentId && (
              <div className="flex justify-between">
                <dt>Payment ID</dt>
                <dd className="font-mono">{data.razorpayPaymentId}</dd>
              </div>
            )}
            <div className="flex justify-between">
              <dt>Status</dt>
              <dd>{data.status}</dd>
            </div>
            {data.paidAt && (
              <div className="flex justify-between">
                <dt>Paid on</dt>
                <dd>{new Date(data.paidAt).toLocaleString()}</dd>
              </div>
            )}
            {data.refundedAt && (
              <div className="flex justify-between">
                <dt>Refunded on</dt>
                <dd>{new Date(data.refundedAt).toLocaleString()}</dd>
              </div>
            )}
          </dl>

          <button
            type="button"
            onClick={() => window.print()}
            className="btn w-full bg-brand-600 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-brand-700"
          >
            Print Receipt
          </button>
        </div>
      )}
    </Modal>
  );
}
