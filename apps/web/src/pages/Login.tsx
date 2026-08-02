import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAdminLogin } from '@/hooks/use-auth';
import { useToast } from '@/components/ui/Toast';
import { Seo } from '@/components/ui/Seo';

export default function Login() {
  const navigate = useNavigate();
  const location = useLocation();
  const toast = useToast();
  const login = useAdminLogin();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const from = (location.state as { from?: { pathname?: string } } | null)
    ?.from?.pathname;

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    login.mutate(
      { email, password },
      {
        onSuccess: () => {
          toast.success('Logged in successfully');
          navigate(from ?? '/dashboard', { replace: true });
        },
        onError: () => {
          toast.error('Invalid email or password');
        },
      },
    );
  };

  return (
    <>
      <Seo
        title="Admin Login — Antony Online Courses"
        description="Admin login for the Antony online course platform."
      />
      <div className="flex min-h-[calc(100vh-4rem)] items-center justify-center px-4 py-12">
        <div className="w-full max-w-md">
          <div className="rounded-2xl border border-slate-200 bg-white p-8 shadow-card">
            <h1 className="text-2xl font-bold text-slate-900">Admin Login</h1>
            <p className="mt-1 text-sm text-slate-500">
              Sign in to manage your courses.
            </p>

            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              <div>
                <label htmlFor="login-email" className="input-label">
                  Email
                </label>
                <input
                  id="login-email"
                  type="email"
                  required
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="admin@example.com"
                  autoComplete="email"
                  disabled={login.isPending}
                  className="input-base"
                />
              </div>

              <div>
                <label htmlFor="login-password" className="input-label">
                  Password
                </label>
                <input
                  id="login-password"
                  type="password"
                  required
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder="Enter your password"
                  autoComplete="current-password"
                  disabled={login.isPending}
                  className="input-base"
                />
              </div>

              <button
                type="submit"
                disabled={login.isPending}
                className="btn w-full bg-brand-600 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-brand-700 disabled:opacity-50"
              >
                {login.isPending ? 'Signing in...' : 'Sign In'}
              </button>
            </form>
          </div>
        </div>
      </div>
    </>
  );
}
