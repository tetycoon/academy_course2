import { Link } from 'react-router-dom';

export default function PaymentCancelled() {
  return (
    <div className="container-page flex min-h-[60vh] items-center justify-center py-16">
      <div className="max-w-md rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-card">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-slate-100">
          <svg className="h-9 w-9 text-slate-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
          </svg>
        </div>

        <h1 className="mt-5 text-2xl font-bold text-slate-900">Payment Cancelled</h1>
        <p className="mt-2 text-sm text-slate-600">
          The payment window was closed before the payment was completed. You have not been charged.
        </p>

        <div className="mt-7 space-y-3">
          <Link
            to=".."
            className="btn w-full bg-brand-600 py-3 text-sm font-semibold text-white transition-colors hover:bg-brand-700"
          >
            Return to Course
          </Link>
          <Link to="/" className="block w-full text-sm text-brand-600 hover:underline">
            Return to Home
          </Link>
        </div>
      </div>
    </div>
  );
}
