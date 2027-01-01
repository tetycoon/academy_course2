import { useState } from 'react';
import { Icon } from '@/components/ui/Icon';
import { useToast } from '@/components/ui/Toast';
import { useRequestDeviceAccess } from '@/hooks/use-device-access';
import { getApiError } from '@/lib/api-error';
import { FormErrorSummary } from '@/components/ui/FormErrorSummary';

interface DeviceLockedNoticeProps {
  enrollmentId: string;
  courseTitle?: string;
}

/**
 * Shown when a finished course is opened from a device it was not completed on.
 *
 * Deliberately explains *why* access is restricted and offers the next step in
 * one click, rather than presenting a bare error — the student has paid for
 * this course and is far more likely to be on a replacement phone than to be
 * sharing an account.
 */
export function DeviceLockedNotice({ enrollmentId, courseTitle }: DeviceLockedNoticeProps) {
  const toast = useToast();
  const requestAccess = useRequestDeviceAccess();
  const [requested, setRequested] = useState(false);

  const submit = async () => {
    try {
      const result = await requestAccess.mutateAsync(enrollmentId);
      setRequested(true);
      toast.success(
        result.status === 'PENDING'
          ? 'Request sent. Our team will review it shortly.'
          : 'Your request has been recorded.',
      );
    } catch (error) {
      toast.error(getApiError(error) ?? 'Could not send the request. Please try again.');
    }
  };

  return (
    <div className="card-surface p-6 sm:p-8">
      <div className="flex flex-col items-center gap-4 text-center">
        <span className="flex h-14 w-14 items-center justify-center rounded-full bg-amber-50 text-amber-600">
          <Icon name="lock" size={26} />
        </span>

        <div className="space-y-2">
          <h2 className="text-lg font-bold text-slate-900">
            This course is locked to your registered device
          </h2>
          <p className="mx-auto max-w-md text-sm leading-6 text-slate-600">
            {courseTitle ? <strong>{courseTitle}</strong> : 'This course'} was completed on a
            different device. To keep your certificate and completion secure, replaying it is
            limited to that device.
          </p>
          <p className="mx-auto max-w-md text-sm leading-6 text-slate-600">
            Changed or replaced your device? Request access below and our support team will
            review it. Your progress, completion and certificate stay exactly as they are.
          </p>
        </div>

        {requestAccess.error && (
          <FormErrorSummary
            error={requestAccess.error}
            onDismiss={() => requestAccess.reset()}
            className="w-full max-w-md"
          />
        )}

        {requested ? (
          <div className="rounded-panel border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800">
            Request sent — we will email you once it has been reviewed.
          </div>
        ) : (
          <button
            type="button"
            onClick={submit}
            disabled={requestAccess.isPending}
            className="btn-primary px-5 py-2.5"
          >
            {requestAccess.isPending ? 'Sending…' : 'Request New Device Access'}
          </button>
        )}
      </div>
    </div>
  );
}
