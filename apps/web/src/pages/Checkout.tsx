import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { useCourseBySlug } from '@/hooks/use-courses';
import { useBundleBySlug } from '@/hooks/use-bundles';
import { useSendOtp } from '@/hooks/use-auth';
import {
  useCheckoutOtpVerify,
  useCompleteTestPayment,
  useCreateOrder,
  useOrderQuote,
  useVerifyPayment,
} from '@/hooks/use-checkout';
import { useCustomerStore } from '@/store/customer-store';
import { useMyEnrollments } from '@/hooks/use-portal';
import { OtpInput, OTP_SUCCESS_HOLD_MS } from '@/components/ui/OtpInput';
import { ResultBadge } from '@/components/payment/ResultBadge';
import { Price } from '@/components/ui/Price';
import { Seo } from '@/components/ui/Seo';
import { resolveMediaUrl } from '@/lib/format';
import { Skeleton } from '@/components/ui/Skeleton';
import { Icon } from '@/components/ui/Icon';
import { useReducedMotion } from '@/hooks/use-reduced-motion';
import { loadRazorpayScript, openRazorpay } from '@/lib/razorpay';
import { getApiError } from '@/lib/api-error';
import { httpPost } from '@/lib/axios';
import { WhatsAppField } from '@/components/ui/WhatsAppField';
import { FormErrorSummary } from '@/components/ui/FormErrorSummary';
import type { CheckoutCustomerData, CourseBundle, CourseDetail, CreateOrderResult, PriceQuote } from '@/types';

type Step = 'email' | 'otp' | 'details' | 'payment';

type Purchase =
  | { kind: 'course'; course: CourseDetail }
  | { kind: 'bundle'; bundle: CourseBundle };

const TEST_KEY_ID = 'rzp_test_dummy';

interface CheckoutProps {
  purchaseKind?: Purchase['kind'];
  purchaseSlug?: string;
  embedded?: boolean;
  onClose?: () => void;
}

export default function Checkout({ purchaseKind, purchaseSlug, embedded = false, onClose }: CheckoutProps) {
  const { slug: routeSlug } = useParams<{ slug: string }>();
  const location = useLocation();
  const navigate = useNavigate();
  const profile = useCustomerStore((state) => state.customer);
  const myEnrollments = useMyEnrollments(Boolean(profile));
  const reducedMotion = useReducedMotion();

  const slug = purchaseSlug ?? routeSlug;
  const isBundlePath = purchaseKind === 'bundle' || (!purchaseKind && location.pathname.startsWith('/enroll-bundle'));

  const {
    data: course,
    isLoading: courseLoading,
    isError: courseError,
  } = useCourseBySlug(isBundlePath ? undefined : slug);
  const {
    data: bundle,
    isLoading: bundleLoading,
    isError: bundleError,
  } = useBundleBySlug(isBundlePath ? slug : undefined);

  const isLoading = isBundlePath ? bundleLoading : courseLoading;
  const isError = isBundlePath ? bundleError : courseError;

  const [step, setStep] = useState<Step>(profile ? 'details' : 'email');
  const [email, setEmail] = useState(profile?.email ?? '');
  const [otp, setOtp] = useState('');
  const [customerExists, setCustomerExists] = useState<boolean>(Boolean(profile));
  const [details, setDetails] = useState({
    name: profile?.name ?? '',
    mobile: profile?.mobile ?? '',
    country: profile?.country ?? 'IN',
    city: profile?.city ?? '',
    state: profile?.state ?? '',
  });
  const [whatsappError, setWhatsappError] = useState<string | null>(null);
  const [isValidatingContact, setIsValidatingContact] = useState(false);
  const [selectedPlanId, setSelectedPlanId] = useState('');
  const [orderError, setOrderError] = useState<string | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [testOrder, setTestOrder] = useState<CreateOrderResult | null>(null);
  const paymentHandledRef = useRef(false);

  useEffect(() => {
    if (profile) {
      setDetails((prev) => ({
        name: prev.name || profile.name || '',
        mobile: prev.mobile || profile.mobile || '',
        country: prev.country || profile.country || 'IN',
        city: prev.city || profile.city || '',
        state: prev.state || profile.state || '',
      }));
    }
  }, [profile]);

  const sendOtp = useSendOtp();
  const verifyOtp = useCheckoutOtpVerify();
  const createOrder = useCreateOrder();
  const verifyPayment = useVerifyPayment();
  const completeTestPayment = useCompleteTestPayment();

  const selectedPlan = useMemo(
    () => course?.plans.find((plan) => plan.id === selectedPlanId) ?? null,
    [course, selectedPlanId],
  );

  // The breakdown the customer sees, calculated by the server from the plan and
  // their registered country. The page never works out a total itself.
  const orderQuote = useOrderQuote({
    courseId: isBundlePath ? undefined : course?.id,
    planId: isBundlePath ? undefined : selectedPlanId || undefined,
    bundleId: isBundlePath ? bundle?.id : undefined,
    email: (profile?.email ?? email) || undefined,
    country: details.country || undefined,
  });

  /*
   * Pre-select the plan when there is nothing to choose between.
   *
   * Most courses ship a single plan, and leaving it unselected made the order
   * summary sit at "Plan price ₹0 / Total ₹0" — which reads as "this course is
   * free" — until the buyer scrolled to the plan step and clicked the only
   * option available. With one plan there is no decision to present, so it is
   * selected up front and the real price shows immediately.
   *
   * With several plans the choice is genuine and is left to the buyer; the
   * summary shows a placeholder rather than a fabricated zero until they pick.
   */
  useEffect(() => {
    const plans = course?.plans;
    if (!plans || plans.length === 0) return;

    // Drop a stale selection if the course's plans changed underneath us.
    if (selectedPlanId && !plans.some((plan) => plan.id === selectedPlanId)) {
      setSelectedPlanId(plans.length === 1 ? plans[0].id : '');
      return;
    }

    if (!selectedPlanId && plans.length === 1) {
      setSelectedPlanId(plans[0].id);
    }
  }, [course, selectedPlanId]);

  if (isLoading) {
    return (
      <div className="bg-aurora">
        <div className="container-page py-14">
          <Skeleton className="h-9 w-48" />
          <div className="mt-8 grid gap-8 lg:grid-cols-3">
            <Skeleton className="h-96 w-full rounded-surface lg:col-span-2" variant="rectangular" />
            <Skeleton className="h-80 w-full rounded-surface" variant="rectangular" />
          </div>
        </div>
      </div>
    );
  }

  if (isError || (isBundlePath ? !bundle : !course)) {
    const backPath = isBundlePath ? '/bundles' : '/courses';
    const backLabel = isBundlePath ? 'Browse Bundles' : 'Browse Courses';
    return (
      <div className="container-page py-24 text-center">
        <h1 className="text-2xl font-bold text-slate-900">
          {isBundlePath ? 'Bundle not found' : 'Course not found'}
        </h1>
        <p className="mt-2 text-slate-500">
          The {isBundlePath ? 'bundle' : 'course'} you are looking for does not exist or has been removed.
        </p>
        <Link to={backPath} className="btn-primary mt-8 px-6 py-3">
          {backLabel}
        </Link>
      </div>
    );
  }

  const purchase: Purchase = isBundlePath
    ? { kind: 'bundle', bundle: bundle as CourseBundle }
    : { kind: 'course', course: course as CourseDetail };

  const purchaseTitle =
    purchase.kind === 'course' ? purchase.course.title : purchase.bundle.name;
  const purchaseDescription =
    purchase.kind === 'course' ? purchase.course.description : purchase.bundle.description;
  const backLink =
    purchase.kind === 'course'
      ? `/courses/${purchase.course.slug}`
      : `/bundles/${purchase.bundle.slug}`;

  if (purchase.kind === 'course' && purchase.course.isFree) {
    const card = (
      <div className="card-glass w-full max-w-md overflow-hidden p-8 text-center sm:p-10">
        <ResultBadge tone="success" />
        <h1 className="mt-7 text-2xl font-bold tracking-tight text-slate-900">This course is free</h1>
        <p className="mt-3 text-sm leading-6 text-slate-600">
          You can enroll in this course without payment.
        </p>
        <div className="mt-8">
          {embedded ? (
            <button type="button" onClick={onClose} className="btn-primary w-full py-3">
              Back to Course
            </button>
          ) : (
            <Link to={`/courses/${purchase.course.slug}`} className="btn-primary w-full py-3">
              Back to Course
            </Link>
          )}
        </div>
      </div>
    );

    if (embedded) {
      return <div className="flex items-center justify-center py-10">{card}</div>;
    }

    return (
      <div className="bg-hero-light">
        <div className="container-page flex min-h-[calc(100vh-4rem)] items-center justify-center py-16">
          {card}
        </div>
      </div>
    );
  }

  const activeEnrollment =
    purchase.kind === 'course'
      ? myEnrollments.data?.data.find((e) => e.course.id === purchase.course.id)
      : undefined;

  if (activeEnrollment && purchase.kind === 'course') {
    const card = (
      <div className="card-glass w-full max-w-md overflow-hidden p-8 text-center sm:p-10">
        <ResultBadge tone="success" />
        <h1 className="mt-7 text-2xl font-bold tracking-tight text-slate-900">Already Enrolled</h1>
        <p className="mt-3 text-sm leading-6 text-slate-600">
          You are already enrolled in this course. You can access all lessons and materials directly from your learning portal.
        </p>
        <div className="mt-8 flex flex-col gap-3">
          <Link
            to={`/portal/my-courses/${activeEnrollment.id}`}
            onClick={onClose}
            className="btn-primary w-full py-3"
          >
            Continue Learning
          </Link>
          {embedded ? (
            <button type="button" onClick={onClose} className="btn-secondary w-full py-2.5 text-sm">
              Close
            </button>
          ) : (
            <Link to={`/courses/${purchase.course.slug}`} className="btn-secondary w-full py-2.5 text-sm">
              Back to Course
            </Link>
          )}
        </div>
      </div>
    );

    if (embedded) {
      return <div className="flex items-center justify-center py-10">{card}</div>;
    }

    return (
      <div className="bg-hero-light">
        <div className="container-page flex min-h-[calc(100vh-4rem)] items-center justify-center py-16">
          {card}
        </div>
      </div>
    );
  }

  const customerData: CheckoutCustomerData = {
    name: details.name.trim(),
    email: (email || profile?.email || '').toLowerCase().trim(),
    mobile: details.mobile.trim(),
    country: details.country,
    ...(details.city?.trim() ? { city: details.city.trim() } : {}),
    ...(details.state?.trim() ? { state: details.state.trim() } : {}),
  };

  const handleSendOtp = (event: React.FormEvent) => {
    event.preventDefault();
    sendOtp.mutate(
      // Checkout intentionally onboards addresses that have no account yet.
      { email, purpose: 'REGISTRATION' },
      {
        onSuccess: () => {
          setOtp('');
          setOrderError(null);
          setStep('otp');
        },
        onError: (error) =>
          setOrderError(getApiError(error) ?? 'Could not send OTP. Please check your email.'),
      },
    );
  };

  const handleVerifyOtp = (event: React.FormEvent) => {
    event.preventDefault();
    verifyOtp.mutate(
      { email, otp },
      {
        onSuccess: (data) => {
          setCustomerExists(data.customerExists);
          window.setTimeout(() => setStep('details'), OTP_SUCCESS_HOLD_MS);
        },
        onError: (error) =>
          setOrderError(getApiError(error) ?? 'Invalid or expired OTP. Please try again.'),
      },
    );
  };

  const handleDetailsSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setOrderError(null);
    setWhatsappError(null);

    const name = details.name.trim();
    if (!name || name.length < 2) {
      setOrderError('Please enter your full name.');
      return;
    }

    if (!details.country.trim()) {
      setOrderError('Please select your country.');
      return;
    }

    const mobile = details.mobile.trim();
    if (!mobile) {
      setWhatsappError('WhatsApp number is required.');
      setOrderError('Please enter your WhatsApp number.');
      return;
    }

    setIsValidatingContact(true);
    try {
      await httpPost('/customers/validate-contact', {
        country: details.country,
        mobile,
      });
      setWhatsappError(null);
      setOrderError(null);
      setStep('payment');
    } catch (err) {
      const msg = getApiError(err) ?? 'Enter a valid WhatsApp number for the selected country.';
      setWhatsappError(msg);
      setOrderError(msg);
    } finally {
      setIsValidatingContact(false);
    }
  };

  const handlePayNow = () => {
    if (isProcessing || createOrder.isPending) {
      return;
    }
    if (activeEnrollment) {
      setOrderError('You are already enrolled in this course.');
      return;
    }
    setOrderError(null);

    if (purchase.kind === 'course') {
      if (!selectedPlanId) {
        setOrderError('Please select a plan to continue.');
        return;
      }

      createOrder.mutate(
        {
          courseId: purchase.course.id,
          planId: selectedPlanId,
          customerData,
        },
        {
          onSuccess: async (order) => {
            if (order.keyId === TEST_KEY_ID) {
              setTestOrder(order);
              return;
            }

            try {
              await loadRazorpayScript();
            } catch {
              setOrderError('Could not load the payment gateway. Please try again.');
              return;
            }

            // Reset flag when opening a new Razorpay checkout modal
            paymentHandledRef.current = false;

            const instance = openRazorpay({
              key: order.keyId,
              amount: order.amount,
              currency: order.currency,
              name: 'Tech Tycoon Academy',
              description: purchase.course.title,
              order_id: order.orderId,
              prefill: {
                name: customerData.name,
                email: customerData.email,
                contact: customerData.mobile ?? '',
              },
              theme: { color: '#2563eb' },
              modal: {
                ondismiss: () => {
                  // Only treat ondismiss as cancellation if payment processing has not started
                  if (!paymentHandledRef.current) {
                    onClose?.();
                    navigate('/payment/cancelled');
                  }
                },
              },
              handler: async (response) => {
                // Prevent duplicate verification submissions
                if (paymentHandledRef.current) {
                  return;
                }
                paymentHandledRef.current = true;
                setIsProcessing(true);
                setOrderError(null);

                try {
                  const result = await verifyPayment.mutateAsync({
                    razorpayOrderId: response.razorpay_order_id,
                    razorpayPaymentId: response.razorpay_payment_id,
                    razorpaySignature: response.razorpay_signature,
                  });

                  onClose?.();

                  navigate(
                    `/payment/success?enrollmentId=${result.enrollmentId ?? ''}${
                      result.bundleId ? `&bundleId=${result.bundleId}` : ''
                    }`,
                    {
                      state: {
                        courseTitle: purchase.course.title,
                        amount: order.amount,
                        orderId: order.orderId,
                        customerEmail: customerData.email,
                      },
                    },
                  );
                } catch (error) {
                  const apiError = getApiError(error);

                  onClose?.();

                  navigate('/payment/failed', {
                    state: {
                      error:
                        apiError ??
                        'Payment verification could not be completed. If money was debited from your account, please contact support with your order details.',
                      orderId: order.orderId,
                      paymentId: response.razorpay_payment_id,
                      customerEmail: customerData.email,
                      courseTitle: purchase.course.title,
                      amount: order.amount,
                      paymentCompleted: true,
                    },
                  });
                } finally {
                  setIsProcessing(false);
                }
              },
            });

            if (!instance) {
              setOrderError('Payment gateway is not available. Please try again.');
            }
          },
          onError: (error) =>
            setOrderError(
              getApiError(error) ?? 'Could not create the order. Please try again.',
            ),
        },
      );
      return;
    }

    createOrder.mutate(
      {
        bundleId: purchase.bundle.id,
        customerData,
      },
      {
        onSuccess: async (order) => {
          if (order.keyId === TEST_KEY_ID) {
            setTestOrder(order);
            return;
          }

          try {
            await loadRazorpayScript();
          } catch {
            setOrderError('Could not load the payment gateway. Please try again.');
            return;
          }

          // Reset flag when opening a new Razorpay checkout modal
          paymentHandledRef.current = false;

          const instance = openRazorpay({
            key: order.keyId,
            amount: order.amount,
            currency: order.currency,
            name: 'Tech Tycoon Academy',
            description: purchase.bundle.name,
            order_id: order.orderId,
            prefill: {
              name: customerData.name,
              email: customerData.email,
              contact: customerData.mobile ?? '',
            },
            theme: { color: '#2563eb' },
            modal: {
              ondismiss: () => {
                // Only treat ondismiss as cancellation if payment processing has not started
                if (!paymentHandledRef.current) {
                  onClose?.();
                  navigate('/payment/cancelled');
                }
              },
            },
            handler: async (response) => {
              // Prevent duplicate verification submissions
              if (paymentHandledRef.current) {
                return;
              }
              paymentHandledRef.current = true;
              setIsProcessing(true);
              setOrderError(null);

              try {
                const result = await verifyPayment.mutateAsync({
                  razorpayOrderId: response.razorpay_order_id,
                  razorpayPaymentId: response.razorpay_payment_id,
                  razorpaySignature: response.razorpay_signature,
                });

                onClose?.();

                navigate(
                  `/payment/success?enrollmentId=${result.enrollmentId ?? ''}&bundleId=${
                    result.bundleId ?? ''
                  }`,
                  {
                    state: {
                      courseTitle: purchase.bundle.name,
                      amount: order.amount,
                      orderId: order.orderId,
                      customerEmail: customerData.email,
                    },
                  },
                );
              } catch (error) {
                const apiError = getApiError(error);

                onClose?.();

                navigate('/payment/failed', {
                  state: {
                    error:
                      apiError ??
                      'Payment verification could not be completed. If money was debited from your account, please contact support with your order details.',
                    orderId: order.orderId,
                    paymentId: response.razorpay_payment_id,
                    customerEmail: customerData.email,
                    courseTitle: purchase.bundle.name,
                    amount: order.amount,
                    paymentCompleted: true,
                  },
                });
              } finally {
                setIsProcessing(false);
              }
            },
          });

          if (!instance) {
            setOrderError('Payment gateway is not available. Please try again.');
          }
        },
        onError: (error) =>
          setOrderError(
            getApiError(error) ?? 'Could not create the order. Please try again.',
          ),
      },
    );
  };

  const handleTestSuccess = () => {
    if (!testOrder) {
      return;
    }
    setIsProcessing(true);
    setOrderError(null);
    completeTestPayment.mutate(
      { razorpayOrderId: testOrder.orderId },
      {
        onSuccess: (result) => {
          onClose?.();
          navigate(
            `/payment/success?enrollmentId=${result.enrollmentId ?? ''}&bundleId=${
              result.bundleId ?? ''
            }`,
            {
              state: {
                courseTitle: purchaseTitle,
                amount: testOrder.amount,
                orderId: testOrder.orderId,
                customerEmail: customerData.email,
              },
            },
          );
        },
        onError: (err) => {
          setIsProcessing(false);
          setOrderError(getApiError(err) ?? 'Simulated payment failed. Please try again.');
        },
      },
    );
  };

  const handleTestFailure = () => {
    onClose?.();
    navigate('/payment/failed', {
      state: {
        error: 'Simulated payment was marked as failed.',
        orderId: testOrder?.orderId,
        customerEmail: customerData.email,
        courseTitle: purchaseTitle,
        amount: testOrder?.amount,
        paymentCompleted: false,
      },
    });
  };

  const stepMotion = {
    initial: reducedMotion ? false : { opacity: 0, y: 16 },
    animate: { opacity: 1, y: 0 },
    exit: reducedMotion ? undefined : { opacity: 0, y: -12 },
    transition: { duration: reducedMotion ? 0 : 0.32, ease: [0.16, 1, 0.3, 1] as const },
  };

  return (
    <>
      <Seo
        title={`Checkout — ${purchaseTitle}`}
        description={purchaseDescription ?? undefined}
      />

      {/* ---------------- Header ---------------- */}
      <section className="relative isolate overflow-hidden border-b border-slate-200/70 bg-hero-light">
        {/* One small decorative object — checkout stays calm and legible */}
        <div className="pointer-events-none absolute -right-10 top-1/2 hidden h-40 w-40 -translate-y-1/2 rotate-12 rounded-hero border border-brand-100 bg-white/60 shadow-soft backdrop-blur sm:block" />
        <div className="pointer-events-none absolute right-16 top-6 hidden h-16 w-16 rounded-full bg-cyan-200/40 blur-2xl sm:block" />

        <div className="container-page relative py-9">
          {embedded ? (
            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 transition-colors hover:text-brand-700"
            >
              <Icon name="arrow-right" size={15} className="rotate-180" />
              Continue browsing
            </button>
          ) : (
            <Link
              to={backLink}
              className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 transition-colors hover:text-brand-700"
            >
            <Icon name="arrow-right" size={15} className="rotate-180" />
            {purchase.kind === 'course' ? 'Back to course' : 'Back to bundle'}
            </Link>
          )}
          <h1 className="mt-3 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            Secure checkout
          </h1>
          <p className="mt-1.5 flex items-center gap-2 text-sm text-slate-500">
            <Icon name="shield" size={15} className="text-emerald-500" />
            Payments are processed securely by Razorpay
          </p>
        </div>
      </section>

      <div className="bg-aurora pb-20">
        <div className="container-page grid gap-8 pt-10 lg:grid-cols-[minmax(0,1fr)_22rem]">
          <div className="min-w-0">
            <StepIndicator step={step} loggedIn={Boolean(profile)} />

            {isProcessing && (
              <div className="mb-6 flex items-start gap-3 rounded-panel border border-amber-200 bg-amber-50 px-5 py-4 text-sm text-amber-800">
                <span className="mt-0.5 h-4 w-4 shrink-0 animate-spin rounded-full border-2 border-amber-300 border-t-amber-600" />
                Verifying your payment. Please do not close this page.
              </div>
            )}

            {orderError && (
              <FormErrorSummary
                error={orderError}
                onDismiss={() => setOrderError(null)}
                className="mb-6"
              />
            )}

            <AnimatePresence mode="wait" initial={false}>
              {step === 'email' && (
                <motion.div key="email" {...stepMotion}>
                  <CheckoutCard
                    icon="check-circle"
                    title="Verify your email"
                    description="We'll send a one-time password to confirm it's really you."
                  >
                    <form onSubmit={handleSendOtp} className="space-y-5">
                      <div>
                        <label htmlFor="checkout-email" className="input-label">
                          Email address
                        </label>
                        <input
                          id="checkout-email"
                          type="email"
                          required
                          value={email}
                          onChange={(event) => setEmail(event.target.value)}
                          placeholder="you@example.com"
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
                      </button>
                    </form>
                  </CheckoutCard>
                </motion.div>
              )}

              {step === 'otp' && (
                <motion.div key="otp" {...stepMotion}>
                  <CheckoutCard
                    icon="shield"
                    title="Enter the OTP"
                    description={
                      <>
                        Enter the 6-digit code sent to{' '}
                        <span className="font-medium text-slate-900">{email}</span>.
                      </>
                    }
                  >
                    <form onSubmit={handleVerifyOtp} className="space-y-5">
                      <OtpInput
                        value={otp}
                        onChange={setOtp}
                        disabled={verifyOtp.isPending}
                        error={verifyOtp.isError}
                        success={verifyOtp.isSuccess}
                      />
                      <button
                        type="submit"
                        disabled={verifyOtp.isPending || otp.length !== 6}
                        className="btn-primary w-full py-3"
                      >
                        {verifyOtp.isPending ? 'Verifying…' : 'Verify OTP'}
                      </button>
                      <div className="flex items-center justify-between text-sm">
                        <button
                          type="button"
                          onClick={() => {
                            setOtp('');
                            setOrderError(null);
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
                  </CheckoutCard>
                </motion.div>
              )}

              {step === 'details' && (
                <motion.div key="details" {...stepMotion}>
                  <CheckoutCard
                    icon="users"
                    title={customerExists ? 'Confirm your details' : 'Tell us about yourself'}
                    description="These details appear on your invoice and certificate."
                  >
                    <form onSubmit={handleDetailsSubmit} className="space-y-5">
                      <div>
                        <label htmlFor="checkout-name" className="input-label">
                          Full Name <span className="text-red-500">*</span>
                        </label>
                        <input
                          id="checkout-name"
                          type="text"
                          required
                          value={details.name}
                          onChange={(event) => setDetails({ ...details, name: event.target.value })}
                          placeholder="Rahul Sharma"
                          className="input-base py-3"
                        />
                      </div>
                      <div>
                        <label htmlFor="checkout-email-details" className="input-label">
                          Email
                        </label>
                        <input
                          id="checkout-email-details"
                          type="email"
                          value={customerData.email}
                          readOnly
                          className="input-base bg-slate-50 py-3 text-slate-500"
                        />
                      </div>

                      <WhatsAppField
                        country={details.country}
                        whatsappNumber={details.mobile}
                        onCountryChange={(country) => {
                          setDetails((prev) => ({ ...prev, country }));
                          setWhatsappError(null);
                        }}
                        onNumberChange={(mobile) => {
                          setDetails((prev) => ({ ...prev, mobile }));
                          setWhatsappError(null);
                        }}
                        required
                        error={whatsappError}
                      />

                      <div className="grid gap-5 sm:grid-cols-2">
                        <div>
                          <label htmlFor="checkout-city" className="input-label">
                            City <span className="text-slate-400">(optional)</span>
                          </label>
                          <input
                            id="checkout-city"
                            type="text"
                            value={details.city}
                            onChange={(event) =>
                              setDetails({ ...details, city: event.target.value })
                            }
                            placeholder="Mumbai"
                            className="input-base py-3"
                          />
                        </div>
                        <div>
                          <label htmlFor="checkout-state" className="input-label">
                            State <span className="text-slate-400">(optional)</span>
                          </label>
                          <input
                            id="checkout-state"
                            type="text"
                            value={details.state}
                            onChange={(event) => setDetails({ ...details, state: event.target.value })}
                            placeholder="Maharashtra"
                            className="input-base py-3"
                          />
                        </div>
                      </div>
                      <button
                        type="submit"
                        disabled={isValidatingContact}
                        className="btn-primary w-full py-3"
                      >
                        {isValidatingContact ? 'Validating details…' : 'Continue to Payment'}
                        <Icon name="arrow-right" size={16} />
                      </button>
                    </form>
                  </CheckoutCard>
                </motion.div>
              )}

              {step === 'payment' && !testOrder && (
                <motion.div key="payment" {...stepMotion}>
                  {purchase.kind === 'course' ? (
                    <PlanSelector
                      course={purchase.course}
                      selectedPlanId={selectedPlanId}
                      onSelect={setSelectedPlanId}
                      onPay={handlePayNow}
                      isCreating={createOrder.isPending}
                      disabled={isProcessing}
                    />
                  ) : (
                    <BundlePaymentCard
                      bundle={purchase.bundle}
                      onPay={handlePayNow}
                      isCreating={createOrder.isPending}
                      disabled={isProcessing}
                    />
                  )}
                </motion.div>
              )}

              {step === 'payment' && testOrder && (
                <motion.div key="test-payment" {...stepMotion}>
                  <TestPaymentCard
                    order={testOrder}
                    isProcessing={isProcessing}
                    onSuccess={handleTestSuccess}
                    onFailure={handleTestFailure}
                  />
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          <aside>
            {purchase.kind === 'course' ? (
              <OrderSummary
                course={purchase.course}
                plan={selectedPlan}
                quote={orderQuote.data}
                isProcessing={isProcessing}
              />
            ) : (
              <BundleOrderSummary bundle={purchase.bundle} isProcessing={isProcessing} />
            )}
          </aside>
        </div>
      </div>
    </>
  );
}

function StepIndicator({ step, loggedIn }: { step: Step; loggedIn: boolean }) {
  const steps: { key: Step; label: string }[] = [
    ...(loggedIn ? [] : [{ key: 'email' as Step, label: 'Email' }]),
    ...(loggedIn ? [] : [{ key: 'otp' as Step, label: 'OTP' }]),
    { key: 'details' as Step, label: 'Details' },
    { key: 'payment' as Step, label: 'Payment' },
  ];

  const activeIndex = steps.findIndex((s) => s.key === step);

  return (
    <ol className="mb-8 flex items-center gap-2" aria-label="Checkout progress">
      {steps.map((s, index) => {
        const isDone = index < activeIndex;
        const isCurrent = index === activeIndex;

        return (
          <li key={s.key} className="flex flex-1 items-center gap-2">
            <span
              className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold transition-all duration-300 ${
                isDone
                  ? 'bg-emerald-500 text-white'
                  : isCurrent
                    ? 'bg-brand-600 text-white shadow-[0_6px_16px_rgba(37,99,235,0.3)]'
                    : 'bg-slate-100 text-slate-400'
              }`}
              aria-current={isCurrent ? 'step' : undefined}
            >
              {isDone ? <Icon name="check" size={14} /> : index + 1}
            </span>
            <span
              className={`hidden text-xs font-medium sm:block ${
                index <= activeIndex ? 'text-slate-900' : 'text-slate-400'
              }`}
            >
              {s.label}
            </span>
            {index < steps.length - 1 && (
              <span
                className={`h-0.5 flex-1 rounded-full transition-colors duration-300 ${
                  isDone ? 'bg-emerald-400' : 'bg-slate-200'
                }`}
              />
            )}
          </li>
        );
      })}
    </ol>
  );
}

function CheckoutCard({
  icon,
  title,
  description,
  children,
}: {
  icon: Parameters<typeof Icon>[0]['name'];
  title: string;
  description?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="card-elevated p-6 sm:p-7">
      <div className="flex items-start gap-3.5">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-panel bg-brand-50 text-brand-600">
          <Icon name={icon} size={19} />
        </span>
        <div className="min-w-0">
          <h2 className="text-lg font-semibold text-slate-900">{title}</h2>
          {description && <p className="mt-1 text-sm leading-6 text-slate-500">{description}</p>}
        </div>
      </div>
      <div className="mt-6">{children}</div>
    </div>
  );
}

function PlanSelector({
  course,
  selectedPlanId,
  onSelect,
  onPay,
  isCreating,
  disabled,
}: {
  course: CourseDetail;
  selectedPlanId: string;
  onSelect: (planId: string) => void;
  onPay: () => void;
  isCreating: boolean;
  disabled: boolean;
}) {
  const selected = course.plans.find((plan) => plan.id === selectedPlanId);

  return (
    <CheckoutCard
      icon="layers"
      title="Choose your plan"
      description="Pick the level of access that suits you. You can upgrade later."
    >
      <div className="space-y-3">
        {course.plans.map((plan) => {
          const isSelected = selectedPlanId === plan.id;
          return (
            <label
              key={plan.id}
              className={`relative block cursor-pointer rounded-panel border p-5 transition-all duration-300 ${
                isSelected
                  ? 'border-brand-500 bg-brand-50/60 shadow-[0_0_0_3px_rgba(37,99,235,0.10)]'
                  : 'border-slate-200 bg-white hover:border-brand-300 hover:shadow-soft'
              }`}
            >
              <input
                type="radio"
                name="plan"
                value={plan.id}
                checked={isSelected}
                onChange={() => onSelect(plan.id)}
                className="sr-only"
              />
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-start gap-3">
                  <span
                    className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 transition-colors ${
                      isSelected ? 'border-brand-600 bg-brand-600' : 'border-slate-300 bg-white'
                    }`}
                  >
                    {isSelected && <span className="h-1.5 w-1.5 rounded-full bg-white" />}
                  </span>
                  <div>
                    <p className="font-semibold text-slate-900">{plan.planName}</p>
                    {plan.duration && <p className="text-xs text-slate-500">{plan.duration}</p>}
                  </div>
                </div>
                <div className="text-right">
                  <Price value={plan.price} className="text-lg" />
                  {plan.certAvailable && (
                    <p className="mt-0.5 inline-flex items-center gap-1 text-xs text-emerald-600">
                      <Icon name="award" size={12} />
                      Certificate
                    </p>
                  )}
                </div>
              </div>

              {plan.features && plan.features.length > 0 && (
                <ul className="mt-4 grid gap-1.5 pl-8 sm:grid-cols-2">
                  {plan.features.slice(0, 4).map((feature) => (
                    <li key={feature} className="flex items-center gap-2 text-xs text-slate-600">
                      <Icon name="check" size={12} className="shrink-0 text-emerald-500" />
                      {feature}
                    </li>
                  ))}
                </ul>
              )}
            </label>
          );
        })}
      </div>

      <button
        type="button"
        onClick={onPay}
        disabled={disabled || isCreating || !selectedPlanId}
        className="btn-primary mt-6 w-full py-3.5 text-base"
      >
        {isCreating ? (
          'Creating order…'
        ) : selected ? (
          <>
            Pay <Price value={selected.price} className="!text-white" />
          </>
        ) : (
          'Select a plan to continue'
        )}
      </button>

      <p className="mt-4 flex items-center justify-center gap-2 text-xs text-slate-400">
        <Icon name="shield" size={13} />
        256-bit encrypted · You will be redirected to Razorpay
      </p>
    </CheckoutCard>
  );
}

function TestPaymentCard({
  order,
  isProcessing,
  onSuccess,
  onFailure,
}: {
  order: CreateOrderResult;
  isProcessing: boolean;
  onSuccess: () => void;
  onFailure: () => void;
}) {
  return (
    <CheckoutCard icon="support" title="Test payment">
      <p className="mb-5 rounded-panel border border-amber-200 bg-amber-50 px-4 py-3.5 text-sm leading-6 text-amber-800">
        This installation is running with placeholder Razorpay keys, so the real payment gateway is
        disabled. Use the buttons below to simulate a payment result and complete the order locally.
      </p>
      <div className="space-y-3">
        <button
          type="button"
          onClick={onSuccess}
          disabled={isProcessing}
          className="btn w-full bg-emerald-600 py-3 text-sm font-semibold text-white shadow-[0_10px_24px_rgba(16,185,129,0.24)] transition-all hover:-translate-y-0.5 hover:bg-emerald-700 disabled:opacity-50"
        >
          {isProcessing ? 'Completing…' : 'Simulate Successful Payment'}
        </button>
        <button
          type="button"
          onClick={onFailure}
          disabled={isProcessing}
          className="btn-secondary w-full py-3"
        >
          Simulate Failed Payment
        </button>
      </div>
      <p className="mt-5 text-xs text-slate-500">
        Order reference: <span className="font-mono text-slate-700">{order.orderId}</span>
      </p>
    </CheckoutCard>
  );
}

function BundlePaymentCard({
  bundle,
  onPay,
  isCreating,
  disabled,
}: {
  bundle: CourseBundle;
  onPay: () => void;
  isCreating: boolean;
  disabled: boolean;
}) {
  const savings = Number(bundle.originalPrice) - Number(bundle.offerPrice);

  return (
    <CheckoutCard
      icon="layers"
      title={`${bundle.name} — bundle offer`}
      description="One payment unlocks plan-level access to every course in this bundle."
    >
      <ul className="space-y-2.5">
        {bundle.items.map((item) => (
          <li
            key={item.id}
            className="flex items-center gap-2.5 rounded-soft border border-slate-200/70 bg-slate-50/50 px-3.5 py-2.5 text-sm text-slate-700"
          >
            <Icon name="check-circle" size={15} className="shrink-0 text-emerald-500" />
            <span className="min-w-0 flex-1 truncate">{item.course.title}</span>
            <span className="shrink-0 text-xs text-slate-400">{item.plan.planName}</span>
          </li>
        ))}
      </ul>

      <div className="mt-5 flex flex-wrap items-baseline gap-3 rounded-panel border border-slate-200/70 px-4 py-3.5">
        <span className="text-sm text-slate-500">Offer price</span>
        <Price value={bundle.offerPrice} className="text-2xl font-extrabold text-brand-700" />
        <Price value={bundle.originalPrice} className="text-sm text-slate-400 line-through" />
        {savings > 0 && (
          <span className="ml-auto inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-700">
            You save <Price value={savings} />
          </span>
        )}
      </div>

      <button
        type="button"
        onClick={onPay}
        disabled={disabled || isCreating}
        className="btn-primary mt-6 w-full py-3.5 text-base"
      >
        {isCreating ? (
          'Creating order…'
        ) : (
          <>
            Pay <Price value={bundle.offerPrice} className="!text-white" />
          </>
        )}
      </button>

      <p className="mt-4 flex items-center justify-center gap-2 text-xs text-slate-400">
        <Icon name="shield" size={13} />
        256-bit encrypted · You will be redirected to Razorpay
      </p>
    </CheckoutCard>
  );
}

function BundleOrderSummary({
  bundle,
  isProcessing,
}: {
  bundle: CourseBundle;
  isProcessing: boolean;
}) {
  return (
    <div className="card-glass sticky top-24 overflow-hidden">
      {bundle.banner ? (
        <img src={resolveMediaUrl(bundle.banner)} alt="" className="h-32 w-full object-cover" />
      ) : (
        <div className="h-24 w-full bg-gradient-brand" />
      )}

      <div className="p-6">
        <h3 className="text-sm font-semibold uppercase tracking-wider text-slate-400">
          Order summary
        </h3>
        <p className="mt-3 font-semibold leading-6 text-slate-900">{bundle.name}</p>
        <p className="mt-1 text-sm text-slate-500">
          {bundle.items.length} {bundle.items.length === 1 ? 'course' : 'courses'} included
        </p>

        <dl className="mt-5 space-y-2.5 border-t border-slate-200/70 pt-4 text-sm">
          <div className="flex items-center justify-between">
            <dt className="text-slate-500">Combined value</dt>
            <dd className="font-medium text-slate-900">
              <Price value={bundle.originalPrice} />
            </dd>
          </div>
          <div className="flex items-center justify-between">
            <dt className="text-slate-500">Offer price</dt>
            <dd className="font-medium text-brand-700">
              <Price value={bundle.offerPrice} />
            </dd>
          </div>
          <div className="flex items-center justify-between">
            <dt className="text-slate-500">Tax</dt>
            <dd className="text-slate-500">Included</dd>
          </div>
          <div className="mt-2 flex items-center justify-between border-t border-slate-200/70 pt-3">
            <dt className="font-semibold text-slate-900">Total</dt>
            <dd className="text-xl font-bold text-slate-900">
              <Price value={bundle.offerPrice} className="text-xl" />
            </dd>
          </div>
        </dl>

        <ul className="mt-5 space-y-2 border-t border-slate-200/70 pt-4 text-xs text-slate-500">
          <li className="flex items-center gap-2">
            <Icon name="check-circle" size={14} className="text-emerald-500" />
            Instant access to all courses after payment
          </li>
          <li className="flex items-center gap-2">
            <Icon name="check-circle" size={14} className="text-emerald-500" />
            Invoice emailed to you
          </li>
        </ul>

        {isProcessing && (
          <p className="mt-5 rounded-soft bg-amber-50 px-4 py-2.5 text-center text-xs text-amber-800">
            Do not close this page while the payment is being verified.
          </p>
        )}
      </div>
    </div>
  );
}

function OrderSummary({
  course,
  plan,
  quote,
  isProcessing,
}: {
  course: CourseDetail;
  plan: { id: string; planName: string; price: number | string } | null;
  /** Server-calculated breakdown; absent until a plan is chosen or while loading. */
  quote: PriceQuote | undefined;
  isProcessing: boolean;
}) {
  return (
    <div className="card-glass sticky top-24 overflow-hidden">
      {course.banner ? (
        <img src={resolveMediaUrl(course.banner)} alt="" className="h-32 w-full object-cover" />
      ) : (
        <div className="h-24 w-full bg-gradient-brand" />
      )}

      <div className="p-6">
        <h3 className="text-sm font-semibold uppercase tracking-wider text-slate-400">
          Order summary
        </h3>
        <p className="mt-3 font-semibold leading-6 text-slate-900">{course.title}</p>
        <p className="mt-1 text-sm text-slate-500">
          {plan ? plan.planName : 'Select a plan to see the total'}
        </p>

        {/* With no plan chosen there is no price to state. Showing ₹0 here read
            as "this course is free" next to "Instant access after payment", so
            an explicit placeholder is used until a plan is selected.

            Once a plan is chosen the figures come from the server's quote, so
            the breakdown shown is exactly what will be charged. The convenience
            fee is always displayed when it applies — never folded into the
            total silently. */}
        <dl className="mt-5 space-y-2.5 border-t border-slate-200/70 pt-4 text-sm">
          <div className="flex items-center justify-between">
            <dt className="text-slate-500">Course fee</dt>
            <dd className="font-medium text-slate-900">
              {plan ? (
                <Price value={quote?.coursePrice ?? plan.price} />
              ) : (
                <span className="text-slate-400">—</span>
              )}
            </dd>
          </div>

          {quote && quote.conventionalFee > 0 && (
            <div className="flex items-center justify-between">
              <dt className="text-slate-500">
                Convenience fee
                <span className="ml-1 text-xs text-slate-400">(outside India)</span>
              </dt>
              <dd className="font-medium text-slate-900">
                <Price value={quote.conventionalFee} />
              </dd>
            </div>
          )}

          <div className="flex items-center justify-between">
            <dt className="text-slate-500">Tax</dt>
            <dd className="text-slate-500">Included</dd>
          </div>
          <div className="mt-2 flex items-center justify-between border-t border-slate-200/70 pt-3">
            <dt className="font-semibold text-slate-900">Total</dt>
            <dd className="text-xl font-bold text-slate-900">
              {plan ? (
                <Price value={quote?.total ?? plan.price} className="text-xl" />
              ) : (
                <span className="text-base font-medium text-slate-400">Select a plan</span>
              )}
            </dd>
          </div>
        </dl>

        <ul className="mt-5 space-y-2 border-t border-slate-200/70 pt-4 text-xs text-slate-500">
          <li className="flex items-center gap-2">
            <Icon name="check-circle" size={14} className="text-emerald-500" />
            Instant access after payment
          </li>
          <li className="flex items-center gap-2">
            <Icon name="check-circle" size={14} className="text-emerald-500" />
            Invoice emailed to you
          </li>
        </ul>

        {isProcessing && (
          <p className="mt-5 rounded-soft bg-amber-50 px-4 py-2.5 text-center text-xs text-amber-800">
            Do not close this page while the payment is being verified.
          </p>
        )}
      </div>
    </div>
  );
}
