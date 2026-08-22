import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { PaymentResultShell } from '@/components/payment/PaymentResultShell';
import { Icon } from '@/components/ui/Icon';
import { Seo } from '@/components/ui/Seo';

const formatAmount = (paise: number) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(Number(paise) / 100);

export default function PaymentSuccess() {
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const enrollmentId = searchParams.get('enrollmentId');
  const state = location.state as
    | { courseTitle?: string; amount?: number; orderId?: string }
    | null;

  return (
    <>
      <Seo title="Payment Successful — Antony Online Courses" />

      <PaymentResultShell
        tone="success"
        title="Payment successful!"
        description={
          <>
            Your payment was confirmed. You are now enrolled in{' '}
            <span className="font-semibold text-slate-900">
              {state?.courseTitle ?? 'the course'}
            </span>
            .
          </>
        }
        actions={
          <>
            <Link to="/portal/login" className="btn-primary w-full py-3">
              Go to My Courses
              <Icon name="arrow-right" size={16} />
            </Link>
            <Link to="/" className="btn-ghost w-full">
              Return to Home
            </Link>
          </>
        }
        footer={
          <span className="inline-flex items-center gap-1.5">
            <Icon name="check-circle" size={13} className="text-emerald-500" />
            A receipt has been sent to your email
          </span>
        }
      >
        {state?.amount ? (
          <dl className="space-y-2.5 rounded-panel border border-slate-200/70 bg-white/70 p-4 text-sm">
            <div className="flex items-center justify-between gap-3">
              <dt className="text-slate-500">Amount paid</dt>
              <dd className="font-semibold text-slate-900">{formatAmount(state.amount)}</dd>
            </div>
            {state.orderId && (
              <div className="flex items-center justify-between gap-3">
                <dt className="text-slate-500">Order ID</dt>
                <dd className="truncate font-mono text-xs text-slate-600">{state.orderId}</dd>
              </div>
            )}
            {enrollmentId && (
              <div className="flex items-center justify-between gap-3">
                <dt className="text-slate-500">Enrollment ID</dt>
                <dd className="truncate font-mono text-xs text-slate-600">{enrollmentId}</dd>
              </div>
            )}
          </dl>
        ) : null}
      </PaymentResultShell>
    </>
  );
}
