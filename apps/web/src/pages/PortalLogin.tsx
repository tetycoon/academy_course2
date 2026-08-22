import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { OtpInput } from '@/components/ui/OtpInput';
import { Seo } from '@/components/ui/Seo';
import { useToast } from '@/components/ui/Toast';
import { useSendOtp } from '@/hooks/use-auth';
import { useCustomerLogin } from '@/hooks/use-portal';
import { useCustomerStore } from '@/store/customer-store';
import { getApiError } from '@/lib/api-error';

const RESEND_SECONDS = 30;

export default function PortalLogin() {
  const navigate = useNavigate();
  const location = useLocation();
  const toast = useToast();
  const sendOtp = useSendOtp();
  const login = useCustomerLogin();
  const { isHydrated, customer } = useCustomerStore();

  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [otpStep, setOtpStep] = useState(false);
  const [countdown, setCountdown] = useState(0);

  const from = (location.state as { from?: { pathname?: string } } | null)
    ?.from?.pathname;

  useEffect(() => {
    if (isHydrated && customer) {
      navigate('/portal', { replace: true });
    }
  }, [isHydrated, customer, navigate]);

  useEffect(() => {
    if (countdown <= 0) {
      return;
    }
    const timer = window.setInterval(() => {
      setCountdown((value) => {
        if (value <= 1) {
          window.clearInterval(timer);
          return 0;
        }
        return value - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [countdown]);

  const sendOtpForEmail = () => {
    if (!email) {
      return;
    }
    sendOtp.mutate(
      { email },
      {
        onSuccess: () => {
          setOtpStep(true);
          setCountdown(RESEND_SECONDS);
          toast.success(`OTP sent to ${email}`);
        },
        onError: (error) => {
          toast.error(
            getApiError(error) ?? 'Failed to send OTP. Please try again.',
          );
        },
      },
    );
  };

  const handleSendOtp = async (event: React.FormEvent) => {
    event.preventDefault();
    sendOtpForEmail();
  };

  const handleVerifyOtp = async (event: React.FormEvent) => {
    event.preventDefault();
    login.mutate(
      { email, otp },
      {
        onSuccess: () => {
          toast.success('Logged in successfully');
          navigate(from ?? '/portal', { replace: true });
        },
        onError: (error) => {
          toast.error(
            getApiError(error) ??
              'Invalid or expired OTP. Please try again.',
          );
        },
      },
    );
  };

  const hasOtp = otpStep;

  return (
    <>
      <Seo
        title="Student Login — Antony Online Courses"
        description="Sign in to your Antony Courses learning portal with a one-time password."
      />
      <div className="relative flex min-h-[calc(100vh-4rem)] items-center justify-center overflow-hidden bg-aurora px-4 py-12">
        <div className="w-full max-w-md">
          <div className="surface-glass relative overflow-hidden rounded-2xl p-8 shadow-[0_24px_60px_rgba(15,23,42,0.10)]">
            <div className="pointer-events-none absolute -right-12 -top-12 h-32 w-32 rounded-full bg-cyan-200/50 blur-3xl" />
            <h1 className="text-2xl font-bold text-slate-900">Student Login</h1>
            <p className="mt-1 text-sm text-slate-500">
              {hasOtp
                ? `Enter the 6-digit OTP sent to ${email}.`
                : 'Enter your registered email to receive a one-time password.'}
            </p>

            {!hasOtp ? (
              <form onSubmit={handleSendOtp} className="mt-6 space-y-4">
                <div>
                  <label htmlFor="portal-email" className="input-label">
                    Email
                  </label>
                  <input
                    id="portal-email"
                    type="email"
                    required
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    placeholder="you@example.com"
                    autoComplete="email"
                    disabled={sendOtp.isPending}
                    className="input-base"
                  />
                </div>

                <button
                  type="submit"
                  disabled={sendOtp.isPending}
                  className="btn w-full bg-brand-600 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-brand-700 disabled:opacity-50"
                >
                  {sendOtp.isPending ? 'Sending…' : 'Send OTP'}
                </button>
              </form>
            ) : (
              <form onSubmit={handleVerifyOtp} className="mt-6 space-y-4">
                <OtpInput
                  value={otp}
                  onChange={setOtp}
                  disabled={login.isPending}
                />

                <button
                  type="submit"
                  disabled={login.isPending || otp.length !== 6}
                  className="btn w-full bg-brand-600 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-brand-700 disabled:opacity-50"
                >
                  {login.isPending ? 'Verifying…' : 'Verify & Login'}
                </button>

                <div className="flex items-center justify-between text-sm">
                  <button
                    type="button"
                    onClick={() => {
                      setOtp('');
                      setOtpStep(false);
                      setCountdown(0);
                    }}
                    className="text-brand-600 hover:underline"
                  >
                    Change email
                  </button>
                  <button
                    type="button"
                    onClick={sendOtpForEmail}
                    disabled={sendOtp.isPending || countdown > 0}
                    className="text-brand-600 hover:underline disabled:opacity-50"
                  >
                    {countdown > 0 ? `Resend in ${countdown}s` : 'Resend OTP'}
                  </button>
                </div>
              </form>
            )}

            <p className="mt-6 text-center text-sm text-slate-500">
              New here?{' '}
              <Link to="/courses" className="font-medium text-brand-600 hover:underline">
                Browse courses
              </Link>{' '}
              ·{' '}
              <Link to="/login" className="font-medium text-brand-600 hover:underline">
                Admin login
              </Link>
            </p>
          </div>
        </div>
      </div>
    </>
  );
}
