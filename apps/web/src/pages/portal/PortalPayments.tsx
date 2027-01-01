import { useState } from 'react';
import { useMyInvoice, useMyPayments } from '@/hooks/use-checkout';
import { Price } from '@/components/ui/Price';
import { Skeleton } from '@/components/ui/Skeleton';
import { Modal } from '@/components/ui/Modal';
import { Icon } from '@/components/ui/Icon';
import { PortalPageHeader } from '@/components/portal/PortalPageHeader';
import type { InvoiceData, MyPaymentListItem } from '@/types';

const STATUS_STYLES: Record<MyPaymentListItem['status'], string> = {
  CREATED: 'bg-slate-100 text-slate-600',
  CAPTURED: 'bg-emerald-50 text-emerald-700',
  FAILED: 'bg-red-50 text-red-700',
  REFUNDED: 'bg-amber-50 text-amber-700',
};

export default function PortalPayments() {
  const { data, isLoading } = useMyPayments();
  const [invoiceId, setInvoiceId] = useState<string | null>(null);
  const invoice = useMyInvoice(invoiceId);

  if (isLoading) {
    return (
      <div className="space-y-5">
        <Skeleton className="h-9 w-56" />
        <Skeleton className="h-64 w-full rounded-surface" variant="rectangular" />
      </div>
    );
  }

  const payments = data?.data ?? [];

  return (
    <div className="space-y-6">
      <PortalPageHeader
        title="Payment history"
        description="Your past payments and downloadable receipts."
      />

      {payments.length === 0 ? (
        <div className="card-surface p-14 text-center">
          <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-panel bg-slate-50 text-slate-300">
            <Icon name="briefcase" size={26} />
          </span>
          <p className="mt-5 text-lg font-semibold text-slate-900">No payments yet</p>
          <p className="mt-1.5 text-sm text-slate-500">
            Your receipts will appear here after your first purchase.
          </p>
        </div>
      ) : (
        <>
          {/* Table on wide screens */}
          <div className="table-shell hidden md:block">
            <div className="scroll-x">
              <table className="w-full text-sm">
                <thead>
                  <tr className="table-head">
                    <th className="px-5 py-3.5">Course</th>
                    <th className="px-5 py-3.5">Order ID</th>
                    <th className="px-5 py-3.5">Amount</th>
                    <th className="px-5 py-3.5">Status</th>
                    <th className="px-5 py-3.5">Date</th>
                    <th className="px-5 py-3.5 text-right">Invoice</th>
                  </tr>
                </thead>
                <tbody>
                  {payments.map((payment) => (
                    <tr key={payment.id} className="table-row">
                      <td className="px-5 py-4 font-medium text-slate-900">
                        {payment.course?.title ?? payment.bundle?.name ?? '—'}
                      </td>
                      <td className="px-5 py-4 font-mono text-xs text-slate-500">
                        {payment.razorpayOrderId}
                      </td>
                      <td className="px-5 py-4">
                        <Price value={payment.amount} />
                      </td>
                      <td className="px-5 py-4">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${STATUS_STYLES[payment.status]}`}
                        >
                          {payment.status}
                        </span>
                      </td>
                      <td className="px-5 py-4 text-slate-500">
                        {new Date(payment.createdAt).toLocaleDateString()}
                      </td>
                      <td className="px-5 py-4 text-right">
                        <button
                          type="button"
                          onClick={() => setInvoiceId(payment.id)}
                          className="link-arrow text-xs"
                        >
                          View
                          <Icon name="arrow-right" size={13} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Cards on phones — a 6-column table is unusable at 375px */}
          <ul className="space-y-3 md:hidden">
            {payments.map((payment) => (
              <li key={payment.id} className="panel p-4">
                <div className="flex items-start justify-between gap-3">
                  <p className="min-w-0 flex-1 font-medium text-slate-900">
                    {payment.course?.title ?? payment.bundle?.name ?? '—'}
                  </p>
                  <span
                    className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ${STATUS_STYLES[payment.status]}`}
                  >
                    {payment.status}
                  </span>
                </div>
                <div className="mt-3 flex items-center justify-between">
                  <Price value={payment.amount} className="text-lg" />
                  <span className="text-xs text-slate-400">
                    {new Date(payment.createdAt).toLocaleDateString()}
                  </span>
                </div>
                <p className="mt-2 truncate font-mono text-[11px] text-slate-400">
                  {payment.razorpayOrderId}
                </p>
                <button
                  type="button"
                  onClick={() => setInvoiceId(payment.id)}
                  className="btn-soft mt-3 w-full"
                >
                  View invoice
                </button>
              </li>
            ))}
          </ul>
        </>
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
      {isLoading && <p className="text-sm text-slate-500">Loading invoice…</p>}
      {!isLoading && data && (
        <div className="space-y-5 text-sm">
          <div>
            <p className="text-xs uppercase tracking-wider text-slate-400">Billed to</p>
            <p className="mt-1.5 font-semibold text-slate-900">{data.customer.name}</p>
            <p className="text-slate-600">{data.customer.email}</p>
            {data.customer.mobile && <p className="text-slate-600">{data.customer.mobile}</p>}
            {data.customer.city && (
              <p className="text-slate-600">
                {[data.customer.city, data.customer.state].filter(Boolean).join(', ')}
              </p>
            )}
          </div>

          <div className="rounded-panel border border-slate-200/80 bg-slate-50/70 p-4">
            <div className="flex items-center justify-between gap-3">
              <span className="min-w-0 truncate text-slate-700">
                {data.course?.title ?? data.bundle?.name ?? '—'}
              </span>
              <span className="shrink-0 text-xs text-slate-500">
                {data.plan?.planName ?? 'Course plan'}
              </span>
            </div>
            <div className="mt-3 flex items-center justify-between border-t border-slate-200 pt-3">
              <span className="font-semibold text-slate-900">Total ({data.currency})</span>
              <Price value={data.amount} className="text-lg" />
            </div>
          </div>

          <dl className="space-y-2 text-xs text-slate-500">
            <div className="flex justify-between gap-3">
              <dt>Order ID</dt>
              <dd className="truncate font-mono">{data.razorpayOrderId}</dd>
            </div>
            {data.razorpayPaymentId && (
              <div className="flex justify-between gap-3">
                <dt>Payment ID</dt>
                <dd className="truncate font-mono">{data.razorpayPaymentId}</dd>
              </div>
            )}
            <div className="flex justify-between gap-3">
              <dt>Status</dt>
              <dd className="font-medium text-slate-700">{data.status}</dd>
            </div>
            {data.paidAt && (
              <div className="flex justify-between gap-3">
                <dt>Paid on</dt>
                <dd>{new Date(data.paidAt).toLocaleString()}</dd>
              </div>
            )}
            {data.refundedAt && (
              <div className="flex justify-between gap-3">
                <dt>Refunded on</dt>
                <dd>{new Date(data.refundedAt).toLocaleString()}</dd>
              </div>
            )}
          </dl>

          <button type="button" onClick={() => window.print()} className="btn-primary w-full py-3">
            <Icon name="download" size={16} />
            Print Receipt
          </button>
        </div>
      )}
    </Modal>
  );
}
