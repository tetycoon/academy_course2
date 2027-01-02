import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { OtpInput, OTP_SUCCESS_HOLD_MS } from '@/components/ui/OtpInput';
import { useAdminLoginOtp, useSendOtp } from '@/hooks/use-auth';
import { useOtpCooldown } from '@/hooks/use-otp-cooldown';
import { useToast } from '@/components/ui/Toast';
import { getApiError } from '@/lib/api-error';
import { Seo } from '@/components/ui/Seo';
import { AuthShell } from '@/components/layout/AuthShell';
import { Icon } from '@/components/ui/Icon';
import { IconField } from '@/components/ui/IconField';
import { useReducedMotion } from '@/hooks/use-reduced-motion';
import { FormErrorSummary } from '@/components/ui/FormErrorSummary';
import { isAxiosError } from 'axios';

// Matches the API's OTP_RESEND_COOLDOWN_MS.
const RESEND_SECONDS = 60;

/** Plain-language messages for the Send OTP failures an admin can actually hit. */
function sendOtpErrorMessage(error: unknown): string | null {
  if (!isAxiosError(error)) return null;
  if (!error.response) return 'Unable to connect to the server. Please try again.';
  switch (error.response.status) {
    case 400:
      return 'Please enter a valid admin email.';
    case 401:
    case 403:
      return 'This email is not authorized for admin access.';
    case 503:
      return 'Unable to send OTP. Please try again later.';
    case 502:
    case 504:
      return 'Unable to connect to the server. Please try again.';
    default:
      return null;
  }
}

export default function Login() {
  const navigate = useNavigate();
  const location = useLocation();
  const toast = useToast();
  const sendOtp = useSendOtp();
  const login = useAdminLoginOtp();
  const reducedMotion = useReducedMotion();

  // Production builds pre-fill the admin mailbox (VITE_ADMIN_EMAIL in vercel.json).
  // Access is still decided by the API's admin table and ADMIN_ALLOWLIST.
  const [email, setEmail] = useState<string>(import.meta.env.VITE_ADMIN_EMAIL ?? '');
  const [otp, setOtp] = useState('');
  const [otpStep, setOtpStep] = useState(false);
  const [formError, setFormError] = useState<unknown>(null);
  // Server-anchored: a refresh, a new tab or cleared storage cannot restart it.
  const cooldown = useOtpCooldown(email);
  const countdown = cooldown.secondsLeft;

  const from = (location.state as { from?: { pathname?: string } } | null)?.from?.pathname;

  const sendOtpForEmail = () => {
    if (!email || cooldown.isLocked) {
      return;
    }
    setFormError(null);
    sendOtp.mutate(
      { email, purpose: 'ADMIN_LOGIN' },
      {
        onSuccess: () => {
          setOtpStep(true);
          cooldown.start(RESEND_SECONDS);
          toast.success('OTP sent successfully. Please check your inbox.');
        },
        onError: (error) => {
          const locked = cooldown.adoptFromError(error);
          const msg =
            sendOtpErrorMessage(error) ??
            getApiError(error) ??
            (locked
              ? 'Too many attempts. Please wait before trying again.'
              : 'Failed to send OTP. Please try again.');
          setFormError(msg);
          toast.error(msg);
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
    setFormError(null);
    login.mutate(
      { email, otp },
      {
        onSuccess: () => {
          toast.success('Logged in successfully');
          window.setTimeout(() => navigate(from ?? '/admin', { replace: true }), OTP_SUCCESS_HOLD_MS);
        },
        onError: (error) => {
          // Mirror a server-side lockout so the send button stays disabled
          // through a refresh rather than inviting another attempt.
          cooldown.adoptFromError(error);
          const msg = getApiError(error) ?? 'Invalid or expired OTP. Please try again.';
          setFormError(msg);
          toast.error(msg);
        },
      },
    );
  };

  const hasOtp = otpStep;
  const stepTransition = {
    duration: reducedMotion ? 0 : 0.32,
    ease: [0.16, 1, 0.3, 1] as const,
  };

  const activeError = formError || sendOtp.error || login.error;

  return (
    <>
      <Seo
        title="Admin Login — Tech Tycoon Academy"
        description="Admin login for the Tech Tycoon Academy platform."
      />

      <AuthShell
        badge="Administrator"
        title={hasOtp ? 'Check your inbox' : 'Admin login'}
        subtitle={
          hasOtp
            ? `Enter the 6-digit code we sent to ${email}.`
            : 'Enter your registered admin email and we will send you a one-time password.'
        }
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

        {activeError && (
          <FormErrorSummary
            error={activeError}
            onDismiss={() => {
              setFormError(null);
              sendOtp.reset();
              login.reset();
            }}
            className="mb-6"
          />
        )}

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
                disabled={sendOtp.isPending}
              />

              <button type="submit" disabled={sendOtp.isPending || cooldown.isLocked} className="btn-primary w-full py-3">
                {sendOtp.isPending
                  ? 'Sending…'
                  : cooldown.isLocked
                    ? `Try again in ${countdown}s`
                    : 'Send OTP'}
                {!sendOtp.isPending && !cooldown.isLocked && <Icon name="arrow-right" size={16} />}
              </button>

              {cooldown.isLocked && (
                <p className="text-center text-sm text-slate-500">
                  Too many attempts. Please wait {countdown}s before requesting another code.
                </p>
              )}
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
              <OtpInput
                value={otp}
                onChange={setOtp}
                disabled={login.isPending}
                error={login.isError}
                success={login.isSuccess}
              />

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
                    // The cooldown belongs to the address, not to this step.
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
