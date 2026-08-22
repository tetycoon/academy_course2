import { Link } from 'react-router-dom';
import { PaymentResultShell } from '@/components/payment/PaymentResultShell';
import { Seo } from '@/components/ui/Seo';

export default function PaymentCancelled() {
  return (
    <>
      <Seo title="Payment Cancelled — Antony Online Courses" />

      <PaymentResultShell
        tone="neutral"
        title="Payment cancelled"
        description="The payment window was closed before the payment was completed. You have not been charged."
        actions={
          <>
            <Link to=".." className="btn-primary w-full py-3">
              Return to Course
            </Link>
            <Link to="/" className="btn-ghost w-full">
              Return to Home
            </Link>
          </>
        }
      />
    </>
  );
}
