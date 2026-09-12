import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Modal } from '@/components/ui/Modal';
import { OtpInput, OTP_SUCCESS_HOLD_MS } from '@/components/ui/OtpInput';
import { useToast } from '@/components/ui/Toast';
import { useSendOtp } from '@/hooks/use-auth';
import { useCustomerLogin, useEnrollFree } from '@/hooks/use-portal';
import { useOtpStore } from '@/store/auth-store';
import { getApiError } from '@/lib/api-error';

interface EnrollOtpModalProps {
  open: boolean;
  onClose: () => void;
  courseTitle: string;
  courseId: string;
}

type Step = 'email' | 'otp' | 'done';

export function EnrollOtpModal({
  open,
  onClose,
  courseTitle,
  courseId,
}: EnrollOtpModalProps) {
  const toast = useToast();
  const navigate = useNavigate();
  const { start, reset } = useOtpStore();
  const [step, setStep] = useState<Step>('email');
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [enrollmentId, setEnrollmentId] = useState<string | null>(null);
  const sendOtp = useSendOtp();
  const customerLogin = useCustomerLogin();
  const enrollFree = useEnrollFree();

  const isVerifying = customerLogin.isPending || enrollFree.isPending;
  const isVerifyError = customerLogin.isError || enrollFree.isError;
  const isVerifySuccess = enrollFree.isSuccess;

  useEffect(() => {
    if (open) {
      setStep('email');
      setEmail('');
      setOtp('');
      setEnrollmentId(null);
      customerLogin.reset();
      enrollFree.reset();
      reset();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, reset]);

  const handleSendOtp = async (event: React.FormEvent) => {
    event.preventDefault();
    sendOtp.mutate(
      // Free enrolment also accepts brand-new addresses.
      { email, purpose: 'REGISTRATION' },
      {
        onSuccess: () => {
          start(email);
          setStep('otp');
          toast.success(`OTP sent to ${email}`);
        },
        onError: () => {
          toast.error('Failed to send OTP. Please try again.');
        },
      },
    );
  };

  const handleVerifyOtp = async (event: React.FormEvent) => {
    event.preventDefault();
    customerLogin.mutate(
      { email, otp },
      {
        onSuccess: () => {
          enrollFree.mutate(
            { courseId },
            {
              onSuccess: (enrollment) => {
                setEnrollmentId(enrollment.id);
                toast.success('You are enrolled!');
                window.setTimeout(() => setStep('done'), OTP_SUCCESS_HOLD_MS);
              },
              onError: (error) => {
                toast.error(getApiError(error) ?? 'Could not complete enrollment. Please try again.');
              },
            },
          );
        },
        onError: (error) => {
          toast.error(getApiError(error) ?? 'Invalid or expired OTP. Please try again.');
        },
      },
    );
  };

  const handleClose = () => {
    if (isVerifying) {
      return;
    }
    reset();
    onClose();
  };

  const handleStartLearning = () => {
    reset();
    onClose();
    if (enrollmentId) {
      navigate(`/portal/my-courses/${enrollmentId}`);
    }
  };

  const activeError = sendOtp.error || customerLogin.error || enrollFree.error;
  const handleClearError = () => {
    sendOtp.reset();
    customerLogin.reset();
    enrollFree.reset();
  };

  return (
    <Modal
      open={open}
      onClose={handleClose}
      title="Enroll in Course"
      error={activeError}
      onClearError={handleClearError}
    >
      <div className="space-y-5">
        <p className="text-sm text-slate-600">
          {step === 'email' &&
            `Enter your email to enroll in "${courseTitle}". We will send you a one-time password (OTP) to verify.`}
          {step === 'otp' &&
            `Enter the 6-digit OTP sent to ${email}. It expires shortly.`}
          {step === 'done' && `You're enrolled in "${courseTitle}". Let's get started.`}
        </p>

        {step === 'email' && (
          <form onSubmit={handleSendOtp} className="space-y-4">
            <label htmlFor="enroll-email" className="sr-only">
              Email address
            </label>
            <input
              id="enroll-email"
              type="email"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="you@example.com"
              disabled={sendOtp.isPending}
              className="input-base"
            />
            <button
              type="submit"
              disabled={sendOtp.isPending}
              className="btn-primary w-full py-3"
            >
              {sendOtp.isPending ? 'Sending...' : 'Send OTP'}
            </button>
          </form>
        )}

        {step === 'otp' && (
          <form onSubmit={handleVerifyOtp} className="space-y-4">
            <OtpInput
              value={otp}
              onChange={setOtp}
              disabled={isVerifying}
              error={isVerifyError}
              success={isVerifySuccess}
            />
            <button
              type="submit"
              disabled={isVerifying || otp.length !== 6}
              className="btn-primary w-full py-3"
            >
              {isVerifying ? 'Verifying...' : 'Verify OTP'}
            </button>
            <div className="flex items-center justify-between text-sm">
              <button
                type="button"
                onClick={() => {
                  setOtp('');
                  setStep('email');
                }}
                className="font-medium text-brand-600 hover:underline"
              >
                Change email
              </button>
              <button
                type="button"
                onClick={handleSendOtp}
                disabled={sendOtp.isPending}
                className="font-medium text-brand-600 hover:underline disabled:opacity-50"
              >
                Resend OTP
              </button>
            </div>
          </form>
        )}

        {step === 'done' && (
          <button
            type="button"
            onClick={handleStartLearning}
            className="btn-primary w-full py-3"
          >
            Start learning
          </button>
        )}
      </div>
    </Modal>
  );
}
