import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { OtpInput } from '@/components/ui/OtpInput';
import { Seo } from '@/components/ui/Seo';
import { useToast } from '@/components/ui/Toast';
import { useSendOtp } from '@/hooks/use-auth';
import { useCustomerLogin } from '@/hooks/use-portal';
import { useCustomerStore } from '@/store/customer-store';
import { getApiError } from '@/lib/api-error';
import { AuthShell } from '@/components/layout/AuthShell';
import { Icon } from '@/components/ui/Icon';
import { useReducedMotion } from '@/hooks/use-reduced-motion';

const RESEND_SECONDS = 30;

export default function PortalLogin() {
  const navigate = useNavigate();
  const location = useLocation();
  const toast = useToast();
  const sendOtp = useSendOtp();
  const login = useCustomerLogin();
  const { isHydrated, customer } = useCustomerStore();
  const reducedMotion = useReducedMotion();

  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [otpStep, setOtpStep] = useState(false);
  const [countdown, setCountdown] = useState(0);

  const from = (location.state as { from?: { pathname?: string } } | null)?.from?.pathname;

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
          toast.error(getApiError(error) ?? 'Failed to send OTP. Please try again.');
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
          toast.error(getApiError(error) ?? 'Invalid or expired OTP. Please try again.');
        },
      },
    );
  };

  const hasOtp = otpStep;
  const stepTransition = {
    duration: reducedMotion ? 0 : 0.32,
    ease: [0.16, 1, 0.3, 1] as const,
  };

  return (
    <>
      <Seo
        title="Student Login — Antony Online Courses"
        description="Sign in to your Antony Courses learning portal with a one-time password."
      />

      <AuthShell
        badge="Passwordless"
        title={hasOtp ? 'Check your inbox' : 'Student login'}
        subtitle={
          hasOtp
            ? `Enter the 6-digit code we sent to ${email}.`
            : 'Enter your email and we will send you a one-time password — no password to remember.'
        }
        footer={
          <>
            New here?{' '}
            <Link to="/courses" className="font-medium text-brand-600 hover:underline">
              Browse courses
            </Link>{' '}
            ·{' '}
            <Link to="/login" className="font-medium text-brand-600 hover:underline">
              Admin login
            </Link>
          </>
        }
      >
        {/* Two-step progress */}
        <ol className="mb-7 flex items-center gap-3" aria-label="Login steps">
          {['Email', 'Verify'].map((label, index) => {
            const isDone = index === 0 && hasOtp;
            const isCurrent = index === (hasOtp ? 1 : 0);
            return (
              <li key={label} className="flex flex-1 items-center gap-2">
                <span
                  className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold transition-colors ${
                    isDone
                      ? 'bg-emerald-500 text-white'
                      : isCurrent
                        ? 'bg-brand-600 text-white'
                        : 'bg-slate-100 text-slate-400'
                  }`}
                >
                  {isDone ? <Icon name="check" size={13} /> : index + 1}
                </span>
                <span
                  className={`text-xs font-medium ${isCurrent ? 'text-slate-900' : 'text-slate-400'}`}
                >
                  {label}
                </span>
                {index === 0 && (
                  <span
                    className={`ml-1 h-px flex-1 transition-colors ${
                      hasOtp ? 'bg-emerald-300' : 'bg-slate-200'
                    }`}
                  />
                )}
              </li>
            );
          })}
        </ol>

        <AnimatePresence mode="wait" initial={false}>
          {!hasOtp ? (
            <motion.form
              key="email-step"
              onSubmit={handleSendOtp}
              className="space-y-5"
              initial={reducedMotion ? false : { opacity: 0, x: -14 }}
              animate={{ opacity: 1, x: 0 }}
              exit={reducedMotion ? undefined : { opacity: 0, x: 14 }}
              transition={stepTransition}
            >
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
                  className="input-base py-3"
                />
              </div>

              <button
                type="submit"
                disabled={sendOtp.isPending}
                className="btn-primary w-full py-3"
              >
                {sendOtp.isPending ? 'Sending…' : 'Send OTP'}
                {!sendOtp.isPending && <Icon name="arrow-right" size={16} />}
              </button>
            </motion.form>
          ) : (
            <motion.form
              key="otp-step"
              onSubmit={handleVerifyOtp}
              className="space-y-5"
              initial={reducedMotion ? false : { opacity: 0, x: 14 }}
              animate={{ opacity: 1, x: 0 }}
              exit={reducedMotion ? undefined : { opacity: 0, x: -14 }}
              transition={stepTransition}
            >
              <OtpInput value={otp} onChange={setOtp} disabled={login.isPending} />

              <button
                type="submit"
                disabled={login.isPending || otp.length !== 6}
                className="btn-primary w-full py-3"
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
                  className="font-medium text-brand-600 hover:underline"
                >
                  Change email
                </button>
                <button
                  type="button"
                  onClick={sendOtpForEmail}
                  disabled={sendOtp.isPending || countdown > 0}
                  className="font-medium text-brand-600 hover:underline disabled:opacity-50"
                >
                  {countdown > 0 ? `Resend in ${countdown}s` : 'Resend OTP'}
                </button>
              </div>
            </motion.form>
          )}
        </AnimatePresence>
      </AuthShell>
    </>
  );
}
