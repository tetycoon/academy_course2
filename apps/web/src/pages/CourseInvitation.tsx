import { useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { useInvitation, useAcceptInvitation } from '@/hooks/use-invitation';
import { useCustomerStore } from '@/store/customer-store';
import { useToast } from '@/components/ui/Toast';
import { Skeleton } from '@/components/ui/Skeleton';
import { Icon } from '@/components/ui/Icon';
import { loadRazorpayScript, openRazorpay } from '@/lib/razorpay';
import { httpPost } from '@/lib/axios';
import { getApiError } from '@/lib/api-error';
import { FormErrorSummary } from '@/components/ui/FormErrorSummary';
import type { VerifyPaymentResult } from '@/types';

export default function CourseInvitation() {
  const { token } = useParams<{ token: string }>();
  const navigate = useNavigate();
  const toast = useToast();
  const { customer, clearSession } = useCustomerStore();

  const { data: invitation, isLoading, isError, error } = useInvitation(token);
  const acceptMutation = useAcceptInvitation();

  const [isProcessingPayment, setIsProcessingPayment] = useState(false);
  const [paymentError, setPaymentError] = useState<string | null>(null);

  if (isLoading) {
    return (
      <div className="container-page py-16">
        <div className="mx-auto max-w-xl space-y-6">
          <Skeleton className="h-48 w-full rounded-2xl" />
          <Skeleton className="h-8 w-3/4" />
          <Skeleton className="h-4 w-1/2" />
          <Skeleton className="h-12 w-full rounded-xl" />
        </div>
      </div>
    );
  }

  if (isError || !invitation) {
    return (
      <div className="container-page py-20 text-center">
        <div className="mx-auto max-w-md rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-red-100 text-red-600">
            <Icon name="x" className="h-8 w-8" />
          </div>
          <h1 className="text-xl font-bold text-slate-900">Invitation Not Found</h1>
          <p className="mt-2 text-sm text-slate-600">
            {getApiError(error) || 'This invitation link is invalid, expired, or has been revoked.'}
          </p>
          <div className="mt-6 flex justify-center gap-3">
            <Link to="/courses" className="btn-secondary text-sm">
              Browse Courses
            </Link>
            <Link to="/portal/login" className="btn-primary text-sm">
              Student Login
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const isExpired = invitation.isExpired || invitation.status === 'EXPIRED';
  const isUsed = invitation.status === 'USED';
  const isAuthenticated = Boolean(customer);
  const isEmailMatch =
    customer &&
    customer.email.toLowerCase().trim() === invitation.email.toLowerCase().trim();

  const accessTypeTitle =
    invitation.accessType === 'FREE'
      ? 'Complimentary Access'
      : invitation.accessType === 'ADMIN_ACCESS'
        ? invitation.price === 0
          ? 'Admin Granted Access'
          : 'Special Approved Access'
        : 'Course Invitation';

  const handleClaimFree = () => {
    if (!token) return;
    setPaymentError(null);

    acceptMutation.mutate(token, {
      onSuccess: () => {
        toast.success('Congratulations! Your course access is activated.');
        navigate(`/portal/my-courses/${invitation.course.id}`);
      },
      onError: (err) => {
        setPaymentError(getApiError(err) || 'Failed to claim invitation');
      },
    });
  };

  const handlePayAndClaim = async () => {
    if (!token) return;
    setPaymentError(null);
    setIsProcessingPayment(true);

    acceptMutation.mutate(token, {
      onSuccess: async (order) => {
        if (!order.requiresPayment || !order.orderId || !order.keyId || !order.amount) {
          setIsProcessingPayment(false);
          toast.success('Access granted!');
          navigate(`/portal/my-courses/${invitation.course.id}`);
          return;
        }

        try {
          await loadRazorpayScript();
        } catch {
          setIsProcessingPayment(false);
          setPaymentError('Could not load the payment gateway. Please try again.');
          return;
        }

        const instance = openRazorpay({
          key: order.keyId,
          amount: order.amount,
          currency: order.currency || 'INR',
          name: 'Tech Tycoon Academy',
          description: invitation.course.title,
          order_id: order.orderId,
          prefill: {
            name: order.customerName || invitation.customerName,
            email: order.customerEmail || invitation.email,
          },
          theme: { color: '#4f46e5' },
          modal: {
            ondismiss: () => {
              setIsProcessingPayment(false);
            },
          },
          handler: async (response) => {
            try {
              await httpPost<VerifyPaymentResult>('/payments/verify', {
                razorpayOrderId: response.razorpay_order_id,
                razorpayPaymentId: response.razorpay_payment_id,
                razorpaySignature: response.razorpay_signature,
              });

              toast.success('Payment verified! Course access unlocked.');
              navigate(`/portal/my-courses/${invitation.course.id}`);
            } catch (vErr) {
              setPaymentError('Payment verification failed. Please contact support.');
            } finally {
              setIsProcessingPayment(false);
            }
          },
        });

        if (!instance) {
          setIsProcessingPayment(false);
          setPaymentError('Payment gateway unavailable. Please try again.');
        }
      },
      onError: (err) => {
        setIsProcessingPayment(false);
        setPaymentError(getApiError(err) || 'Failed to initiate checkout');
      },
    });
  };

  const handleSwitchAccount = () => {
    clearSession();
    navigate(
      `/portal/login?email=${encodeURIComponent(invitation.email)}&redirect=${encodeURIComponent(`/invite/${token}`)}`,
    );
  };

  return (
    <div className="min-h-[80vh] bg-slate-50/70 py-12 px-4 sm:px-6">
      <div className="mx-auto max-w-xl">
        {/* Course Card */}
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          {invitation.course.banner && (
            <div className="relative h-48 w-full overflow-hidden bg-slate-900">
              <img
                src={invitation.course.banner}
                alt={invitation.course.title}
                className="h-full w-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-slate-900/80 to-transparent" />
              <div className="absolute bottom-4 left-4 right-4">
                <span className="inline-flex items-center rounded-full bg-brand-500/90 px-2.5 py-0.5 text-xs font-semibold text-white backdrop-blur-sm">
                  {accessTypeTitle}
                </span>
                <h1 className="mt-1 text-xl font-bold text-white line-clamp-1">
                  {invitation.course.title}
                </h1>
              </div>
            </div>
          )}

          <div className="p-6 sm:p-8">
            {!invitation.course.banner && (
              <div className="mb-4">
                <span className="inline-flex items-center rounded-full bg-brand-100 px-2.5 py-0.5 text-xs font-semibold text-brand-800">
                  {accessTypeTitle}
                </span>
                <h1 className="mt-2 text-2xl font-bold text-slate-900">
                  {invitation.course.title}
                </h1>
              </div>
            )}

            {invitation.course.description && (
              <p className="text-sm leading-relaxed text-slate-600 line-clamp-3">
                {invitation.course.description}
              </p>
            )}

            {/* Invitation Details Pill */}
            <div className="mt-6 rounded-xl border border-slate-200 bg-slate-50/80 p-4">
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div>
                  <span className="block text-xs font-medium text-slate-500 uppercase tracking-wider">
                    Invited Student
                  </span>
                  <span className="mt-0.5 font-semibold text-slate-900 block truncate">
                    {invitation.customerName}
                  </span>
                  <span className="text-xs text-slate-500 block truncate">
                    {invitation.email}
                  </span>
                </div>
                <div>
                  <span className="block text-xs font-medium text-slate-500 uppercase tracking-wider">
                    Approved Price
                  </span>
                  <span className="mt-0.5 text-lg font-extrabold text-slate-900 block">
                    {invitation.price === 0 ? (
                      <span className="text-emerald-600">₹0 (Free)</span>
                    ) : (
                      <span>₹{invitation.price}</span>
                    )}
                  </span>
                </div>
              </div>
            </div>

            {/* Errors */}
            {paymentError && (
              <FormErrorSummary
                error={paymentError}
                onDismiss={() => setPaymentError(null)}
                className="mt-4"
              />
            )}

            {/* State Handling */}
            <div className="mt-8 space-y-4">
              {isExpired ? (
                <div className="rounded-xl bg-amber-50 p-4 border border-amber-200 text-center">
                  <p className="text-sm font-semibold text-amber-800">
                    This invitation has expired.
                  </p>
                  <p className="mt-1 text-xs text-amber-700">
                    Please contact the Academy administrator for a new invitation link.
                  </p>
                </div>
              ) : isUsed ? (
                <div className="rounded-xl bg-emerald-50 p-4 border border-emerald-200 text-center">
                  <p className="text-sm font-semibold text-emerald-800">
                    This invitation has already been claimed!
                  </p>
                  <p className="mt-1 text-xs text-emerald-700">
                    You can access your course under My Courses in the student portal.
                  </p>
                  <Link
                    to="/portal/my-courses"
                    className="btn-primary mt-4 inline-flex text-sm py-2 px-6"
                  >
                    Go to My Courses
                  </Link>
                </div>
              ) : !isAuthenticated ? (
                <div className="rounded-xl bg-indigo-50/70 p-5 border border-indigo-100 text-center">
                  <p className="text-sm font-medium text-slate-800">
                    Please log in with <strong>{invitation.email}</strong> to claim your access.
                  </p>
                  <Link
                    to={`/portal/login?email=${encodeURIComponent(invitation.email)}&redirect=${encodeURIComponent(`/invite/${token}`)}`}
                    className="btn-primary mt-4 inline-flex w-full justify-center py-2.5 text-sm font-semibold shadow-sm"
                  >
                    Log In with OTP to Continue
                  </Link>
                </div>
              ) : !isEmailMatch ? (
                <div className="rounded-xl bg-red-50 p-4 border border-red-200 text-left">
                  <p className="text-sm font-semibold text-red-800">
                    Email Account Mismatch
                  </p>
                  <p className="mt-1 text-xs text-red-700">
                    You are signed in as <strong>{customer?.email}</strong>, but this invitation was sent to <strong>{invitation.email}</strong>.
                  </p>
                  <div className="mt-4 flex gap-3">
                    <button
                      type="button"
                      onClick={handleSwitchAccount}
                      className="btn-primary text-xs py-2 px-4"
                    >
                      Switch to {invitation.email}
                    </button>
                    <Link to="/portal/my-courses" className="btn-secondary text-xs py-2 px-4">
                      My Portal
                    </Link>
                  </div>
                </div>
              ) : invitation.price === 0 ? (
                <button
                  type="button"
                  onClick={handleClaimFree}
                  disabled={acceptMutation.isPending}
                  className="btn-primary w-full py-3 text-base font-semibold shadow-md bg-emerald-600 hover:bg-emerald-700"
                >
                  {acceptMutation.isPending ? 'Activating Course Access...' : 'Claim Course Access (₹0)'}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handlePayAndClaim}
                  disabled={isProcessingPayment || acceptMutation.isPending}
                  className="btn-primary w-full py-3 text-base font-semibold shadow-md"
                >
                  {isProcessingPayment || acceptMutation.isPending
                    ? 'Preparing Secure Checkout...'
                    : `Proceed to Pay ₹${invitation.price}`}
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
