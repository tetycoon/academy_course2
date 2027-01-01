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

interface PaymentSuccessState {
  courseTitle?: string;
  amount?: number;
  orderId?: string;
  customerEmail?: string;
}

export default function PaymentSuccess() {
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const enrollmentId = searchParams.get('enrollmentId');
  const state = location.state as PaymentSuccessState | null;

  const isConfirmed = Boolean(enrollmentId || state?.orderId);

  return (
    <>
      <Seo title="Payment Successful — Tech Tycoon Academy" />

      <PaymentResultShell
        tone="success"
        title="Payment & Enrollment Successful!"
        description={
          isConfirmed ? (
            <>
              Your payment was verified and your enrollment is confirmed for{' '}
              <span className="font-semibold text-slate-900">
                {state?.courseTitle ?? 'your course'}
              </span>
              .
            </>
          ) : (
            <>
              Your payment was processed. Please check your email for confirmation details.
            </>
          )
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
          <div className="space-y-1.5 text-center">
            <span className="inline-flex items-center gap-1.5 text-xs text-slate-600">
              <Icon name="check-circle" size={13} className="text-emerald-500" />
              A receipt has been sent to your email
            </span>
            <p className="text-xs text-slate-500">
              Course not visible after logging in? Contact support at{' '}
              <a
                href="mailto:support@techtycoon.in"
                className="font-medium text-brand-600 hover:underline"
              >
                support@techtycoon.in
              </a>
            </p>
          </div>
        }
      >
        <div className="space-y-4">
          {state?.customerEmail && (
            <div className="rounded-panel border border-emerald-200/80 bg-emerald-50/70 p-4 text-left text-sm text-emerald-950">
              <p className="font-semibold text-emerald-950">
                Access with your registered email
              </p>
              <p className="mt-1 text-xs leading-relaxed text-emerald-800">
                Your enrollment is linked to{' '}
                <strong className="font-semibold text-emerald-950">{state.customerEmail}</strong>.
                When you click &ldquo;Go to My Courses&rdquo;, please sign in to the Student Portal using this email address.
              </p>
            </div>
          )}

          {(state?.amount || state?.orderId || enrollmentId || state?.customerEmail) && (
            <dl className="space-y-2.5 rounded-panel border border-slate-200/70 bg-white/70 p-4 text-sm">
              {state?.customerEmail && (
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-slate-500">Registered email</dt>
                  <dd className="truncate font-medium text-slate-900">{state.customerEmail}</dd>
                </div>
              )}
              {state?.amount ? (
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-slate-500">Amount paid</dt>
                  <dd className="font-semibold text-slate-900">{formatAmount(state.amount)}</dd>
                </div>
              ) : null}
              {state?.orderId && (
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
          )}
        </div>
      </PaymentResultShell>
    </>
  );
}
