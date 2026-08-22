import { Link, useNavigate } from 'react-router-dom';
import { PaymentResultShell } from '@/components/payment/PaymentResultShell';
import { Seo } from '@/components/ui/Seo';

export default function PaymentFailed() {
  const navigate = useNavigate();

  return (
    <>
      <Seo title="Payment Failed — Antony Online Courses" />

      <PaymentResultShell
        tone="error"
        title="Payment failed"
        description="We could not process your payment. It may have been declined, timed out, or a network error occurred. No amount has been deducted."
        actions={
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
        }
        footer={
          <>
            Need help? Contact support at{' '}
            <a
              href="mailto:support@antonycourses.com"
              className="font-medium text-brand-600 hover:underline"
            >
              support@antonycourses.com
            </a>
          </>
        }
      />
    </>
  );
}
