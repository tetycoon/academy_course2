import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAdminLogin } from '@/hooks/use-auth';
import { useToast } from '@/components/ui/Toast';
import { Seo } from '@/components/ui/Seo';
import { AuthShell } from '@/components/layout/AuthShell';
import { Icon } from '@/components/ui/Icon';
import { IconField } from '@/components/ui/IconField';

export default function Login() {
  const navigate = useNavigate();
  const location = useLocation();
  const toast = useToast();
  const login = useAdminLogin();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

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
        title="Admin Login — Tech Tycoon Academy"
        description="Admin login for the Tech Tycoon Academy platform."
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
          <IconField
            id="login-email"
            label="Email"
            icon="mail"
            type="email"
            required
            value={email}
            onChange={setEmail}
            placeholder="admin@example.com"
            autoComplete="email"
            disabled={login.isPending}
          />

          <IconField
            id="login-password"
            label="Password"
            icon="lock"
            type={showPassword ? 'text' : 'password'}
            required
            value={password}
            onChange={setPassword}
            placeholder="Enter your password"
            autoComplete="current-password"
            disabled={login.isPending}
            rightAction={
              <button
                type="button"
                onClick={() => setShowPassword((value) => !value)}
                className="rounded-full p-1.5 text-slate-400 transition-colors hover:text-brand-600"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                tabIndex={-1}
              >
                <Icon name={showPassword ? 'eye-off' : 'eye'} size={17} />
              </button>
            }
          />

          <button type="submit" disabled={login.isPending} className="btn-primary w-full py-3">
            {login.isPending ? 'Signing in…' : 'Sign In'}
            {!login.isPending && <Icon name="arrow-right" size={16} />}
          </button>
        </form>
      </AuthShell>
    </>
  );
}
