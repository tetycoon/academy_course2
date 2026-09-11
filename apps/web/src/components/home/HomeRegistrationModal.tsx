import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Modal } from '@/components/ui/Modal';
import { OtpInput } from '@/components/ui/OtpInput';
import { useCourseList } from '@/hooks/use-courses';
import { useBundles } from '@/hooks/use-bundles';
import { useSendOtp } from '@/hooks/use-auth';
import { httpPost } from '@/lib/axios';
import { getApiError } from '@/lib/api-error';
import { WhatsAppField } from '@/components/ui/WhatsAppField';
import { useCustomerStore } from '@/store/customer-store';

type ProductType = 'COURSE' | 'BUNDLE';
type Intent = 'REGISTER' | 'PURCHASE';
type Step = 'form' | 'otp' | 'success';

const SEEN_KEY = 'antony_home_registration_seen';

interface RegistrationResult {
  customer: { id: string; name: string; email: string; mobile: string | null; city: string | null; state: string | null; lastLoginAt: string | null; createdAt: string };
  accessToken: string;
}

export function HomeRegistrationModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const navigate = useNavigate();
  const setSession = useCustomerStore((state) => state.setSession);
  const courses = useCourseList({ page: 1, pageSize: 100 });
  const bundles = useBundles();
  const sendOtp = useSendOtp();
  const [step, setStep] = useState<Step>('form');
  const [intent, setIntent] = useState<Intent>('REGISTER');
  const [productType, setProductType] = useState<ProductType>('COURSE');
  const [productId, setProductId] = useState('');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [mobile, setMobile] = useState('');
  const [country, setCountry] = useState('IN');
  const [otp, setOtp] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isCompleting, setIsCompleting] = useState(false);

  const products = useMemo(() => productType === 'COURSE' ? courses.data?.data ?? [] : bundles.data ?? [], [productType, courses.data, bundles.data]);
  const isLoadingProducts = productType === 'COURSE' ? courses.isLoading : bundles.isLoading;
  const hasProductsError = productType === 'COURSE' ? courses.isError : bundles.isError;

  useEffect(() => { setProductId(''); }, [productType]);
  useEffect(() => {
    if (!open) return;
    setStep('form'); setOtp(''); setError(null);
  }, [open]);

  const dismiss = () => { sessionStorage.setItem(SEEN_KEY, '1'); onClose(); };
  const submitRegistration = (nextIntent: Intent) => {
    setError(null);
    if (name.trim().length < 2) return setError('Please enter your full name.');
    if (!/^\S+@\S+\.\S+$/.test(email)) return setError('Please enter a valid email address.');
    if (mobile.trim().length < 4) return setError('Please enter your WhatsApp number.');
    if (!productId) return setError(`Please select a ${productType === 'COURSE' ? 'course' : 'bundle'}.`);
    setIntent(nextIntent);
    sendOtp.mutate({ email, purpose: 'REGISTRATION' }, { onSuccess: () => { setOtp(''); setStep('otp'); }, onError: (requestError) => setError(getApiError(requestError) ?? 'Unable to send OTP. Please try again.') });
  };
  const verify = async (event: React.FormEvent) => {
    event.preventDefault();
    if (otp.length !== 6) return;
    setIsCompleting(true); setError(null);
    try {
      const result = await httpPost<RegistrationResult>('/auth/registration/complete', {
        name: name.trim(), email, mobile: mobile.trim(), country, otp, productType,
        ...(productType === 'COURSE' ? { selectedCourseId: productId } : { selectedBundleId: productId }),
      });
      setSession(result.customer, result.accessToken);
      sessionStorage.setItem(SEEN_KEY, '1');
      if (intent === 'PURCHASE') {
        const product = products.find((item) => item.id === productId);
        const slug = product?.slug;
        if (!slug) throw new Error('Selected product is unavailable');
        onClose();
        navigate(productType === 'COURSE' ? `/enroll/${slug}` : `/enroll-bundle/${slug}`);
        return;
      }
      setStep('success');
    } catch (requestError) {
      setError(getApiError(requestError) ?? (requestError instanceof Error ? requestError.message : 'Registration could not be completed.'));
    } finally { setIsCompleting(false); }
  };

  return <Modal open={open} onClose={dismiss} title="Start Your Learning Journey" maxWidth="max-w-lg" bodyClassName="[scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
    <div className="space-y-5">
      {step === 'form' && <>
        <p className="text-sm leading-6 text-slate-600">Register your details and choose what you&apos;re interested in. You can purchase now or come back later.</p>
        <div className="space-y-4">
          <label className="block"><span className="input-label">Full name</span><input className="input-base" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" /></label>
          <label className="block"><span className="input-label">Email</span><input className="input-base" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" /></label>
          <WhatsAppField
            country={country}
            whatsappNumber={mobile}
            onCountryChange={setCountry}
            onNumberChange={setMobile}
            compact
            required
          />
          <fieldset><legend className="input-label">Interested in</legend><div className="mb-3 flex gap-2"><button type="button" onClick={() => setProductType('COURSE')} className={productType === 'COURSE' ? 'btn-primary px-4 py-2 text-sm' : 'btn-secondary px-4 py-2 text-sm'}>Course</button><button type="button" onClick={() => setProductType('BUNDLE')} className={productType === 'BUNDLE' ? 'btn-primary px-4 py-2 text-sm' : 'btn-secondary px-4 py-2 text-sm'}>Bundle</button></div>
          {isLoadingProducts ? <p className="text-sm text-slate-500">Loading {productType.toLowerCase()}s…</p> : hasProductsError ? <p className="text-sm text-red-600">Unable to load {productType.toLowerCase()}s. Please try again later.</p> : products.length === 0 ? <p className="text-sm text-slate-500">No {productType.toLowerCase()}s are available right now.</p> : <select className="input-base" value={productId} onChange={(e) => setProductId(e.target.value)}><option value="">Select a {productType.toLowerCase()}</option>{products.map((product) => <option key={product.id} value={product.id}>{'title' in product ? product.title : product.name}</option>)}</select>}</fieldset>
          {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
          <div className="grid gap-3 sm:grid-cols-2"><button type="button" onClick={() => submitRegistration('REGISTER')} disabled={sendOtp.isPending || isLoadingProducts || hasProductsError || products.length === 0} className="btn-secondary py-3">{sendOtp.isPending ? 'Sending OTP…' : 'Register'}</button><button type="button" onClick={() => submitRegistration('PURCHASE')} disabled={sendOtp.isPending || isLoadingProducts || hasProductsError || products.length === 0} className="btn-primary py-3">Register &amp; Continue</button></div>
          <button type="button" onClick={dismiss} className="w-full text-sm font-medium text-slate-500 hover:text-slate-700">Maybe later</button>
        </div>
      </>}
      {step === 'otp' && <form onSubmit={verify} className="space-y-4"><p className="text-sm text-slate-600">Enter the six-digit OTP sent to <strong>{email}</strong>.</p><OtpInput value={otp} onChange={setOtp} disabled={isCompleting} error={Boolean(error)} /><>{error && <p role="alert" className="text-sm text-red-600">{error}</p>}</><button className="btn-primary w-full py-3" disabled={isCompleting || otp.length !== 6}>{isCompleting ? 'Verifying…' : 'Verify & Complete Registration'}</button><button type="button" onClick={() => setStep('form')} className="w-full text-sm font-medium text-brand-600">Back</button></form>}
      {step === 'success' && <div className="space-y-4 text-center"><p className="text-lg font-semibold text-slate-900">Registration successful</p><p className="text-sm leading-6 text-slate-600">Your interest has been saved. You can explore courses and purchase whenever you&apos;re ready.</p><button type="button" onClick={dismiss} className="btn-primary w-full py-3">Continue Browsing</button></div>}
    </div>
  </Modal>;
}

export { SEEN_KEY };
