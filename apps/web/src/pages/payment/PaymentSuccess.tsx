import { Link, useLocation, useSearchParams } from 'react-router-dom';

export default function PaymentSuccess() {
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const enrollmentId = searchParams.get('enrollmentId');
  const state = location.state as
    | { courseTitle?: string; amount?: number; orderId?: string }
    | null;

  return (
    <div className="container-page flex min-h-[60vh] items-center justify-center py-16">
      <div className="max-w-md rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-card">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-100">
          <svg className="h-9 w-9 text-emerald-600" fill="currentColor" viewBox="0 0 20 20">
            <path
              fillRule="evenodd"
              d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
              clipRule="evenodd"
            />
          </svg>
        </div>

        <h1 className="mt-5 text-2xl font-bold text-slate-900">Payment Successful!</h1>
        <p className="mt-2 text-sm text-slate-600">
          Your payment was confirmed. You are now enrolled in{' '}
          <span className="font-semibold text-slate-900">
            {state?.courseTitle ?? 'the course'}
          </span>
          .
        </p>

        {state?.amount ? (
          <dl className="mt-6 space-y-2 rounded-xl bg-slate-50 p-4 text-left text-sm">
            <div className="flex items-center justify-between">
              <dt className="text-slate-500">Amount paid</dt>
              <dd className="font-semibold text-slate-900">
                {new Intl.NumberFormat('en-IN', {
                  style: 'currency',
                  currency: 'INR',
                  maximumFractionDigits: 0,
                }).format(Number(state.amount) / 100)}
              </dd>
            </div>
            {state.orderId && (
              <div className="flex items-center justify-between">
                <dt className="text-slate-500">Order ID</dt>
                <dd className="font-mono text-xs text-slate-600">{state.orderId}</dd>
              </div>
            )}
            {enrollmentId && (
              <div className="flex items-center justify-between">
                <dt className="text-slate-500">Enrollment ID</dt>
                <dd className="font-mono text-xs text-slate-600">{enrollmentId}</dd>
              </div>
            )}
          </dl>
        ) : null}

        <div className="mt-7 space-y-3">
          <Link
            to="/portal/login"
            className="btn w-full bg-brand-600 py-3 text-sm font-semibold text-white transition-colors hover:bg-brand-700"
          >
            Go to My Courses
          </Link>
          <Link
            to="/"
            className="block w-full text-sm text-brand-600 hover:underline"
          >
            Return to Home
          </Link>
        </div>
      </div>
    </div>
  );
}
