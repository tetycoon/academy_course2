import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAdminLogin } from '@/hooks/use-auth';
import { useToast } from '@/components/ui/Toast';
import { Seo } from '@/components/ui/Seo';
import { AuthShell } from '@/components/layout/AuthShell';
import { Icon } from '@/components/ui/Icon';

export default function Login() {
  const navigate = useNavigate();
  const location = useLocation();
  const toast = useToast();
  const login = useAdminLogin();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const from = (location.state as { from?: { pathname?: string } } | null)?.from?.pathname;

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

      <AuthShell
        badge="Administrator"
        title="Admin login"
        subtitle="Sign in to manage courses, learners, batches and payments."
        highlights={[
          { icon: 'chart', text: 'Live revenue and enrolment analytics' },
          { icon: 'users', text: 'Learner, trainer and batch management' },
          { icon: 'award', text: 'Certificate issuing and verification' },
        ]}
        footer={
          <>
            Are you a student?{' '}
            <Link to="/portal/login" className="font-medium text-brand-600 hover:underline">
              Student login
            </Link>
          </>
        }
      >
        <form onSubmit={handleSubmit} className="space-y-5">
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
              className="input-base py-3"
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
              className="input-base py-3"
            />
          </div>

          <button type="submit" disabled={login.isPending} className="btn-primary w-full py-3">
            {login.isPending ? 'Signing in…' : 'Sign In'}
            {!login.isPending && <Icon name="arrow-right" size={16} />}
          </button>
        </form>
      </AuthShell>
    </>
  );
}
