import { useEffect, useState } from 'react';
import { Modal } from '@/components/ui/Modal';
import { OtpInput } from '@/components/ui/OtpInput';
import { useToast } from '@/components/ui/Toast';
import { useSendOtp, useVerifyOtp } from '@/hooks/use-auth';
import { useOtpStore } from '@/store/auth-store';

interface EnrollOtpModalProps {
  open: boolean;
  onClose: () => void;
  courseTitle: string;
}

type Step = 'email' | 'otp' | 'done';

export function EnrollOtpModal({
  open,
  onClose,
  courseTitle,
}: EnrollOtpModalProps) {
  const toast = useToast();
  const { start, reset } = useOtpStore();
  const [step, setStep] = useState<Step>('email');
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const sendOtp = useSendOtp();
  const verifyOtp = useVerifyOtp();

  useEffect(() => {
    if (open) {
      setStep('email');
      setEmail('');
      setOtp('');
      reset();
    }
  }, [open, reset]);

  const handleSendOtp = async (event: React.FormEvent) => {
    event.preventDefault();
    sendOtp.mutate(
      { email },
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
    verifyOtp.mutate(
      { email, otp },
      {
        onSuccess: () => {
          setStep('done');
          toast.success('Email verified successfully!');
        },
        onError: () => {
          toast.error('Invalid or expired OTP. Please try again.');
        },
      },
    );
  };

  const handleClose = () => {
    if (verifyOtp.isPending) {
      return;
    }
    reset();
    onClose();
  };

  return (
    <Modal open={open} onClose={handleClose} title="Enroll in Course">
      <div className="space-y-5">
        <p className="text-sm text-slate-600">
          {step === 'email' &&
            `Enter your email to enroll in "${courseTitle}". We will send you a one-time password (OTP) to verify.`}
          {step === 'otp' &&
            `Enter the 6-digit OTP sent to ${email}. It expires shortly.`}
          {step === 'done' &&
            'Your email has been verified. Our team will contact you shortly with enrollment and payment details.'}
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
              className="btn w-full bg-brand-600 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-brand-700 disabled:opacity-50"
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
              disabled={verifyOtp.isPending}
            />
            <button
              type="submit"
              disabled={verifyOtp.isPending || otp.length !== 6}
              className="btn w-full bg-brand-600 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-brand-700 disabled:opacity-50"
            >
              {verifyOtp.isPending ? 'Verifying...' : 'Verify OTP'}
            </button>
            <div className="flex items-center justify-between text-sm">
              <button
                type="button"
                onClick={() => {
                  setOtp('');
                  setStep('email');
                }}
                className="text-brand-600 hover:underline"
              >
                Change email
              </button>
              <button
                type="button"
                onClick={handleSendOtp}
                disabled={sendOtp.isPending}
                className="text-brand-600 hover:underline disabled:opacity-50"
              >
                Resend OTP
              </button>
            </div>
          </form>
        )}

        {step === 'done' && (
          <button
            type="button"
            onClick={handleClose}
            className="btn w-full bg-brand-600 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-brand-700"
          >
            Done
          </button>
        )}
      </div>
    </Modal>
  );
}
