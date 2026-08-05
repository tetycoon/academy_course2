import { Link, useNavigate } from 'react-router-dom';

export default function PaymentFailed() {
  const navigate = useNavigate();

  return (
    <div className="container-page flex min-h-[60vh] items-center justify-center py-16">
      <div className="max-w-md rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-card">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-red-100">
          <svg className="h-9 w-9 text-red-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
          </svg>
        </div>

        <h1 className="mt-5 text-2xl font-bold text-slate-900">Payment Failed</h1>
        <p className="mt-2 text-sm text-slate-600">
          We could not process your payment. The payment may have been declined, timed out,
          or a network error may have occurred. No amount has been deducted.
        </p>

        <div className="mt-7 space-y-3">
          <button
            type="button"
            onClick={() => navigate(-1)}
            className="btn w-full bg-brand-600 py-3 text-sm font-semibold text-white transition-colors hover:bg-brand-700"
          >
            Try Again
          </button>
          <Link to="/" className="block w-full text-sm text-brand-600 hover:underline">
            Return to Home
          </Link>
        </div>

        <p className="mt-6 text-xs text-slate-400">
          Need help? Contact support at{' '}
          <a href="mailto:support@antonycourses.com" className="text-brand-600 hover:underline">
            support@antonycourses.com
          </a>
        </p>
      </div>
    </div>
  );
}
