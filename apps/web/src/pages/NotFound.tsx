import { Link } from 'react-router-dom';

export default function NotFound() {
  return (
    <div className="flex min-h-[calc(100vh-4rem)] flex-col items-center justify-center px-4">
      <h1 className="mb-4 text-6xl font-bold text-slate-300">404</h1>
      <h2 className="mb-2 text-2xl font-semibold text-slate-900">
        Page Not Found
      </h2>
      <p className="mb-8 max-w-md text-center text-slate-600">
        The page you are looking for does not exist or has been moved.
      </p>
      <Link
        to="/"
        className="btn bg-brand-600 px-6 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-brand-700"
      >
        Go Home
      </Link>
    </div>
  );
}
