import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useCourseBySlug } from '@/hooks/use-courses';
import { useSendOtp } from '@/hooks/use-auth';
import {
  useCheckoutOtpVerify,
  useCompleteTestPayment,
  useCreateOrder,
  useVerifyPayment,
} from '@/hooks/use-checkout';
import { useCustomerStore } from '@/store/customer-store';
import { OtpInput } from '@/components/ui/OtpInput';
import { Price } from '@/components/ui/Price';
import { Seo } from '@/components/ui/Seo';
import { Skeleton } from '@/components/ui/Skeleton';
import { loadRazorpayScript, openRazorpay } from '@/lib/razorpay';
import { getApiError } from '@/lib/api-error';
import type { CourseDetail, CreateOrderResult } from '@/types';

type Step = 'email' | 'otp' | 'details' | 'payment';

const TEST_KEY_ID = 'rzp_test_dummy';

export default function Checkout() {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const profile = useCustomerStore((state) => state.customer);

  const { data: course, isLoading, isError } = useCourseBySlug(slug);

  const [step, setStep] = useState<Step>(profile ? 'details' : 'email');
  const [email, setEmail] = useState(profile?.email ?? '');
  const [otp, setOtp] = useState('');
  const [customerExists, setCustomerExists] = useState<boolean>(Boolean(profile));
  const [details, setDetails] = useState({
    name: profile?.name ?? '',
    mobile: profile?.mobile ?? '',
    city: profile?.city ?? '',
    state: profile?.state ?? '',
  });
  const [selectedPlanId, setSelectedPlanId] = useState('');
  const [orderError, setOrderError] = useState<string | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [testOrder, setTestOrder] = useState<CreateOrderResult | null>(null);

  const sendOtp = useSendOtp();
  const verifyOtp = useCheckoutOtpVerify();
  const createOrder = useCreateOrder();
  const verifyPayment = useVerifyPayment();
  const completeTestPayment = useCompleteTestPayment();

  const selectedPlan = useMemo(
    () => course?.plans.find((plan) => plan.id === selectedPlanId) ?? null,
    [course, selectedPlanId],
  );

  if (isLoading) {
    return (
      <div className="container-page py-12">
        <Skeleton className="h-10 w-1/3" />
        <Skeleton className="mt-6 h-64 w-full" variant="rectangular" />
      </div>
    );
  }

  if (isError || !course) {
    return (
      <div className="container-page py-24 text-center">
        <h1 className="text-2xl font-bold text-slate-900">Course not found</h1>
        <p className="mt-2 text-slate-500">
          The course you are looking for does not exist or has been removed.
        </p>
        <Link to="/courses" className="btn mt-6 bg-brand-600 text-white hover:bg-brand-700">
          Browse Courses
        </Link>
      </div>
    );
  }

  if (course.isFree) {
    return (
      <div className="container-page py-24 text-center">
        <h1 className="text-2xl font-bold text-slate-900">This course is free</h1>
        <p className="mt-2 text-slate-500">
          You can enroll in this course without payment.
        </p>
        <Link to={`/courses/${course.slug}`} className="btn mt-6 bg-brand-600 text-white hover:bg-brand-700">
          Back to Course
        </Link>
      </div>
    );
  }

  const customerData = {
    name: details.name,
    email: email || profile?.email || '',
    ...(details.mobile ? { mobile: details.mobile } : {}),
    ...(details.city ? { city: details.city } : {}),
    ...(details.state ? { state: details.state } : {}),
  };

  const handleSendOtp = (event: React.FormEvent) => {
    event.preventDefault();
    sendOtp.mutate(
      { email },
      {
        onSuccess: () => {
          setOtp('');
          setOrderError(null);
          setStep('otp');
        },
        onError: (error) =>
          setOrderError(
            getApiError(error) ?? 'Could not send OTP. Please check your email.',
          ),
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
          setStep('details');
        },
        onError: (error) =>
          setOrderError(
            getApiError(error) ?? 'Invalid or expired OTP. Please try again.',
          ),
      },
    );
  };

  const handleDetailsSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!details.name.trim()) {
      setOrderError('Please enter your name.');
      return;
    }
    setOrderError(null);
    setStep('payment');
  };

  const handlePayNow = () => {
    if (!selectedPlanId) {
      setOrderError('Please select a plan to continue.');
      return;
    }

    setOrderError(null);
    createOrder.mutate(
      {
        courseId: course.id,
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

          const instance = openRazorpay({
            key: order.keyId,
            amount: order.amount,
            currency: order.currency,
            name: 'Antony Courses',
            description: course.title,
            order_id: order.orderId,
            prefill: {
              name: customerData.name,
              email: customerData.email,
              contact: customerData.mobile ?? '',
            },
            theme: { color: '#4f46e5' },
            modal: {
              ondismiss: () => navigate('/payment/cancelled'),
            },
            handler: async (response) => {
              setIsProcessing(true);
              try {
                const result = await verifyPayment.mutateAsync({
                  razorpayOrderId: response.razorpay_order_id,
                  razorpayPaymentId: response.razorpay_payment_id,
                  razorpaySignature: response.razorpay_signature,
                });
                navigate(
                  `/payment/success?enrollmentId=${result.enrollmentId ?? ''}`,
                  {
                    state: {
                      courseTitle: course.title,
                      amount: order.amount,
                      orderId: order.orderId,
                    },
                  },
                );
              } catch {
                navigate('/payment/failed');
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
          navigate(`/payment/success?enrollmentId=${result.enrollmentId ?? ''}`, {
            state: {
              courseTitle: course.title,
              amount: testOrder.amount,
              orderId: testOrder.orderId,
            },
          });
        },
        onError: () => {
          setIsProcessing(false);
          setOrderError('Simulated payment failed. Please try again.');
        },
      },
    );
  };

  const handleTestFailure = () => {
    navigate('/payment/failed');
  };

  return (
    <>
      <Seo title={`Checkout — ${course.title}`} description={course.description ?? undefined} />

      <section className="bg-gradient-to-r from-slate-900 via-brand-900 to-indigo-900 py-10">
        <div className="container-page">
          <Link to={`/courses/${course.slug}`} className="text-xs font-medium text-brand-200 hover:underline">
            &larr; Back to course
          </Link>
          <h1 className="mt-2 text-2xl font-bold text-white">Checkout</h1>
        </div>
      </section>

      <div className="container-page grid gap-8 py-10 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <StepIndicator step={step} loggedIn={Boolean(profile)} />

          {isProcessing && (
            <div className="mb-6 rounded-xl border border-amber-200 bg-amber-50 px-5 py-4 text-sm text-amber-800">
              Verifying your payment. Please do not close this page.
            </div>
          )}

          {orderError && (
            <div className="mb-6 rounded-xl border border-red-200 bg-red-50 px-5 py-4 text-sm text-red-700">
              {orderError}
            </div>
          )}

          {step === 'email' && (
            <CheckoutCard title="Verify your email">
              <form onSubmit={handleSendOtp} className="space-y-4">
                <div>
                  <label htmlFor="checkout-email" className="mb-1 block text-sm font-medium text-slate-700">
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
                    className="input-base"
                  />
                </div>
                <button
                  type="submit"
                  disabled={sendOtp.isPending}
                  className="btn w-full bg-brand-600 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-brand-700 disabled:opacity-50"
                >
                  {sendOtp.isPending ? 'Sending...' : 'Send OTP'}
                </button>
              </form>
            </CheckoutCard>
          )}

          {step === 'otp' && (
            <CheckoutCard title="Enter the OTP">
              <p className="mb-4 text-sm text-slate-600">
                Enter the 6-digit OTP sent to <span className="font-medium text-slate-900">{email}</span>.
              </p>
              <form onSubmit={handleVerifyOtp} className="space-y-4">
                <OtpInput value={otp} onChange={setOtp} disabled={verifyOtp.isPending} />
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
                      setOrderError(null);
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
            </CheckoutCard>
          )}

          {step === 'details' && (
            <CheckoutCard
              title={customerExists ? 'Confirm your details' : 'Tell us about yourself'}
            >
              <form onSubmit={handleDetailsSubmit} className="space-y-4">
                <div>
                  <label htmlFor="checkout-name" className="mb-1 block text-sm font-medium text-slate-700">
                    Full name
                  </label>
                  <input
                    id="checkout-name"
                    type="text"
                    required
                    value={details.name}
                    onChange={(event) => setDetails({ ...details, name: event.target.value })}
                    placeholder="Rahul Sharma"
                    className="input-base"
                  />
                </div>
                <div>
                  <label htmlFor="checkout-email-details" className="mb-1 block text-sm font-medium text-slate-700">
                    Email
                  </label>
                  <input
                    id="checkout-email-details"
                    type="email"
                    value={customerData.email}
                    readOnly
                    className="input-base bg-slate-50"
                  />
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="checkout-mobile" className="mb-1 block text-sm font-medium text-slate-700">
                      Mobile (optional)
                    </label>
                    <input
                      id="checkout-mobile"
                      type="tel"
                      value={details.mobile}
                      onChange={(event) => setDetails({ ...details, mobile: event.target.value })}
                      placeholder="+91 98765 43210"
                      className="input-base"
                    />
                  </div>
                  <div>
                    <label htmlFor="checkout-city" className="mb-1 block text-sm font-medium text-slate-700">
                      City (optional)
                    </label>
                    <input
                      id="checkout-city"
                      type="text"
                      value={details.city}
                      onChange={(event) => setDetails({ ...details, city: event.target.value })}
                      placeholder="Mumbai"
                      className="input-base"
                    />
                  </div>
                </div>
                <div>
                  <label htmlFor="checkout-state" className="mb-1 block text-sm font-medium text-slate-700">
                    State (optional)
                  </label>
                  <input
                    id="checkout-state"
                    type="text"
                    value={details.state}
                    onChange={(event) => setDetails({ ...details, state: event.target.value })}
                    placeholder="Maharashtra"
                    className="input-base"
                  />
                </div>
                <button
                  type="submit"
                  className="btn w-full bg-brand-600 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-brand-700"
                >
                  Continue to Payment
                </button>
              </form>
            </CheckoutCard>
          )}

          {step === 'payment' && !testOrder && (
            <PlanSelector
              course={course}
              selectedPlanId={selectedPlanId}
              onSelect={setSelectedPlanId}
              onPay={handlePayNow}
              isCreating={createOrder.isPending}
              disabled={isProcessing}
            />
          )}

          {step === 'payment' && testOrder && (
            <TestPaymentCard
              order={testOrder}
              isProcessing={isProcessing}
              onSuccess={handleTestSuccess}
              onFailure={handleTestFailure}
            />
          )}
        </div>

        <aside>
          <OrderSummary
            course={course}
            plan={selectedPlan}
            isProcessing={isProcessing}
          />
        </aside>
      </div>
    </>
  );
}

function StepIndicator({
  step,
  loggedIn,
}: {
  step: Step;
  loggedIn: boolean;
}) {
  const steps: { key: Step; label: string }[] = [
    ...(loggedIn ? [] : [{ key: 'email' as Step, label: 'Email' }]),
    ...(loggedIn ? [] : [{ key: 'otp' as Step, label: 'OTP' }]),
    { key: 'details' as Step, label: 'Details' },
    { key: 'payment' as Step, label: 'Payment' },
  ];

  const activeIndex = steps.findIndex((s) => s.key === step);

  return (
    <div className="mb-8 flex items-center gap-2">
      {steps.map((s, index) => (
        <div key={s.key} className="flex flex-1 items-center gap-2">
          <div
            className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold ${
              index <= activeIndex
                ? 'bg-brand-600 text-white'
                : 'bg-slate-200 text-slate-500'
            }`}
          >
            {index + 1}
          </div>
          <span
            className={`text-xs font-medium ${
              index <= activeIndex ? 'text-slate-900' : 'text-slate-400'
            }`}
          >
            {s.label}
          </span>
          {index < steps.length - 1 && (
            <div
              className={`h-px flex-1 ${
                index < activeIndex ? 'bg-brand-600' : 'bg-slate-200'
              }`}
            />
          )}
        </div>
      ))}
    </div>
  );
}

function CheckoutCard({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-card">
      <h2 className="mb-5 text-lg font-semibold text-slate-900">{title}</h2>
      {children}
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
  return (
    <CheckoutCard title="Choose your plan">
      <div className="space-y-3">
        {course.plans.map((plan) => (
          <label
            key={plan.id}
            className={`block cursor-pointer rounded-2xl border p-5 transition-colors ${
              selectedPlanId === plan.id
                ? 'border-brand-600 bg-brand-50'
                : 'border-slate-200 bg-white hover:border-brand-300'
            }`}
          >
            <input
              type="radio"
              name="plan"
              value={plan.id}
              checked={selectedPlanId === plan.id}
              onChange={() => onSelect(plan.id)}
              className="sr-only"
            />
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="font-semibold text-slate-900">{plan.planName}</p>
                {plan.duration && (
                  <p className="text-xs text-slate-500">{plan.duration}</p>
                )}
              </div>
              <div className="text-right">
                <Price value={plan.price} className="text-lg" />
                {plan.certAvailable && (
                  <p className="text-xs text-emerald-600">Certificate included</p>
                )}
              </div>
            </div>
            {plan.features && plan.features.length > 0 && (
              <ul className="mt-3 space-y-1">
                {plan.features.slice(0, 4).map((feature) => (
                  <li key={feature} className="flex items-center gap-2 text-xs text-slate-600">
                    <span className="text-emerald-500">&check;</span>
                    {feature}
                  </li>
                ))}
              </ul>
            )}
          </label>
        ))}
      </div>

      <button
        type="button"
        onClick={onPay}
        disabled={disabled || isCreating || !selectedPlanId}
        className="btn mt-6 w-full bg-brand-600 py-3 text-sm font-semibold text-white transition-colors hover:bg-brand-700 disabled:opacity-50"
      >
        {isCreating ? 'Creating order...' : `Pay ${selectedPlanId ? '' : '— select a plan first'}`}
      </button>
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
    <CheckoutCard title="Test payment">
      <p className="mb-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
        This installation is running with placeholder Razorpay keys, so the real
        payment gateway is disabled. Use the buttons below to simulate a payment
        result and complete the order locally.
      </p>
      <div className="space-y-3">
        <button
          type="button"
          onClick={onSuccess}
          disabled={isProcessing}
          className="btn w-full bg-emerald-600 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-emerald-700 disabled:opacity-50"
        >
          {isProcessing ? 'Completing…' : 'Simulate Successful Payment'}
        </button>
        <button
          type="button"
          onClick={onFailure}
          disabled={isProcessing}
          className="btn w-full border border-slate-300 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
        >
          Simulate Failed Payment
        </button>
      </div>
      <p className="mt-4 text-xs text-slate-500">
        Order reference: <span className="font-mono">{order.orderId}</span>
      </p>
    </CheckoutCard>
  );
}

function OrderSummary({
  course,
  plan,
  isProcessing,
}: {
  course: CourseDetail;
  plan: { id: string; planName: string; price: number | string } | null;
  isProcessing: boolean;
}) {
  return (
    <div className="sticky top-24 rounded-2xl border border-slate-200 bg-white p-6 shadow-card">
      <h3 className="mb-4 font-semibold text-slate-900">Order Summary</h3>
      {course.banner && (
        <img
          src={course.banner}
          alt={course.title}
          className="mb-4 h-32 w-full rounded-xl object-cover"
        />
      )}
      <p className="text-sm font-medium text-slate-900">{course.title}</p>
      <p className="mt-1 text-xs text-slate-500">
        {plan ? plan.planName : 'Select a plan to see the total'}
      </p>

      <dl className="mt-5 space-y-2 border-t border-slate-100 pt-4 text-sm">
        <div className="flex items-center justify-between">
          <dt className="text-slate-500">Plan price</dt>
          <dd className="font-medium text-slate-900">
            <Price value={plan?.price ?? 0} />
          </dd>
        </div>
        <div className="flex items-center justify-between">
          <dt className="text-slate-500">Tax</dt>
          <dd className="text-slate-500">Included</dd>
        </div>
        <div className="flex items-center justify-between border-t border-slate-100 pt-2">
          <dt className="font-semibold text-slate-900">Total</dt>
          <dd className="text-lg font-bold text-slate-900">
            <Price value={plan?.price ?? 0} />
          </dd>
        </div>
      </dl>

      {isProcessing && (
        <p className="mt-4 rounded-lg bg-amber-50 px-4 py-2 text-center text-xs text-amber-800">
          Do not close this page while the payment is being verified.
        </p>
      )}
    </div>
  );
}
