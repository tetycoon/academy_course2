import { Link, useLocation, useNavigate } from 'react-router-dom';
import { PaymentResultShell } from '@/components/payment/PaymentResultShell';
import { Seo } from '@/components/ui/Seo';

interface PaymentFailedState {
  error?: string;
  orderId?: string;
  paymentId?: string;
  customerEmail?: string;
  courseTitle?: string;
  amount?: number;
  paymentCompleted?: boolean;
}

export default function PaymentFailed() {
  const navigate = useNavigate();
  const location = useLocation();
  const state = location.state as PaymentFailedState | null;

  const isVerificationFailure = Boolean(state?.paymentCompleted);

  const title = isVerificationFailure
    ? 'Verification Incomplete'
    : 'Payment could not be completed';

  const description = isVerificationFailure
    ? 'Your payment may have been processed, but enrollment verification could not be completed. Please do not pay again immediately. Contact support with your order details so the payment can be checked.'
    : (state?.error ??
      'We could not complete your payment. The transaction may have timed out or been declined. Please try again.');

  const mailtoSubject = encodeURIComponent(
    `Payment Verification Assistance — Order ${state?.orderId ?? 'Unknown'}`,
  );
  const mailtoBody = encodeURIComponent(
    `Hello Support Team,\n\nI completed a payment but enrollment verification could not be completed.\n\nOrder ID: ${state?.orderId ?? 'N/A'}\nPayment ID: ${state?.paymentId ?? 'N/A'}\nEmail: ${state?.customerEmail ?? 'N/A'}\nCourse: ${state?.courseTitle ?? 'N/A'}\n\nPlease help activate my enrollment.\n\nThank you!`,
  );

  return (
    <>
      <Seo title="Payment Status — Tech Tycoon Academy" />

      <PaymentResultShell
        tone="error"
        title={title}
        description={description}
        actions={
          isVerificationFailure ? (
            <>
              <a
                href={`mailto:support@techtycoon.in?subject=${mailtoSubject}&body=${mailtoBody}`}
                className="btn-primary w-full py-3"
              >
                Contact Support with Order Details
              </a>
              <Link to="/" className="btn-ghost w-full">
                Return to Home
              </Link>
            </>
          ) : (
            <>
              <button type="button" onClick={() => navigate(-1)} className="btn-primary w-full py-3">
                Try Again
              </button>
              <Link to="/courses" className="btn-secondary w-full py-3">
                Browse Courses
              </Link>
              <Link to="/" className="btn-ghost w-full">
                Return to Home
              </Link>
            </>
          )
        }
        footer={
          <>
            Need help? Contact support at{' '}
            <a
              href="mailto:support@techtycoon.in"
              className="font-medium text-brand-600 hover:underline"
            >
              support@techtycoon.in
            </a>
          </>
        }
      >
        {isVerificationFailure && (state?.orderId || state?.paymentId || state?.customerEmail) && (
          <div className="space-y-3">
            <dl className="space-y-2 rounded-panel border border-slate-200/70 bg-white/70 p-4 text-left text-xs sm:text-sm">
              {state?.orderId && (
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-slate-500">Order ID</dt>
                  <dd className="truncate font-mono font-medium text-slate-800">{state.orderId}</dd>
                </div>
              )}
              {state?.paymentId && (
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-slate-500">Payment ID</dt>
                  <dd className="truncate font-mono font-medium text-slate-800">{state.paymentId}</dd>
                </div>
              )}
              {state?.customerEmail && (
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-slate-500">Customer Email</dt>
                  <dd className="truncate font-medium text-slate-800">{state.customerEmail}</dd>
                </div>
              )}
            </dl>
          </div>
        )}
      </PaymentResultShell>
    </>
  );
}
