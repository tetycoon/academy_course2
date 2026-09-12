import { useEffect, useState } from 'react';
import { Skeleton } from '@/components/ui/Skeleton';
import { useToast } from '@/components/ui/Toast';
import { WhatsAppField } from '@/components/ui/WhatsAppField';
import { getApiError } from '@/lib/api-error';
import { Icon } from '@/components/ui/Icon';
import { PortalPageHeader } from '@/components/portal/PortalPageHeader';
import { Reveal } from '@/components/motion/Reveal';
import { useCustomerProfile, useUpdateCustomerProfile } from '@/hooks/use-portal';
import { formatDate } from '@/lib/format';
import { FormErrorSummary } from '@/components/ui/FormErrorSummary';

export default function PortalProfile() {
  const toast = useToast();
  const profile = useCustomerProfile();
  const update = useUpdateCustomerProfile();

  const [name, setName] = useState('');
  const [mobile, setMobile] = useState('');
  const [country, setCountry] = useState('IN');
  const [city, setCity] = useState('');
  const [state, setState] = useState('');

  useEffect(() => {
    if (profile.data) {
      setName(profile.data.name ?? '');
      setMobile(profile.data.mobile ?? '');
      setCountry(profile.data.country ?? 'IN');
      setCity(profile.data.city ?? '');
      setState(profile.data.state ?? '');
    }
  }, [profile.data]);

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    update.mutate(
      {
        name: name || undefined,
        mobile: mobile || undefined,
        country,
        city: city || undefined,
        state: state || undefined,
      },
      {
        onSuccess: () => toast.success('Profile updated successfully'),
        // Surface the server's own message — it explains exactly why a number
        // was rejected for the chosen country.
        onError: (error) => toast.error(getApiError(error) ?? 'Failed to update profile'),
      },
    );
  };

  if (profile.isLoading) {
    return (
      <div className="max-w-3xl space-y-5">
        <Skeleton className="h-9 w-48" />
        <Skeleton className="h-80 w-full rounded-surface" variant="rectangular" />
      </div>
    );
  }

  const initials = (profile.data?.name ?? '?')
    .split(' ')
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join('');

  return (
    <div className="max-w-3xl space-y-6">
      <PortalPageHeader title="My profile" description="Manage your personal information." />

      <Reveal>
        <div className="card-elevated overflow-hidden">
          {/* Identity banner */}
          <div className="relative isolate overflow-hidden bg-gradient-brand px-6 py-7">
            <div className="pointer-events-none absolute -right-12 -top-16 h-48 w-48 rounded-full bg-white/15 blur-3xl" />
            <div className="relative flex items-center gap-4">
              <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-white/95 text-xl font-bold text-brand-700 shadow-lift">
                {initials}
              </span>
              <div className="min-w-0">
                <p className="truncate text-lg font-semibold text-white">{profile.data?.name}</p>
                <p className="truncate text-sm text-white/80">{profile.data?.email}</p>
                <p className="mt-1.5 inline-flex items-center gap-1.5 rounded-full bg-white/15 px-2.5 py-1 text-xs text-white/90">
                  <Icon name="calendar" size={12} />
                  Member since {formatDate(profile.data?.createdAt)}
                </p>
              </div>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5 p-6">
            {update.error && (
              <FormErrorSummary
                error={update.error}
                onDismiss={() => update.reset()}
                className="mb-5"
              />
            )}
            <div className="grid gap-5 sm:grid-cols-2">
              <div>
                <label htmlFor="profile-name" className="input-label">
                  Name
                </label>
                <input
                  id="profile-name"
                  type="text"
                  required
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  className="input-base py-3"
                />
              </div>
              <div>
                <label htmlFor="profile-email" className="input-label">
                  Email
                </label>
                <input
                  id="profile-email"
                  type="email"
                  value={profile.data?.email ?? ''}
                  readOnly
                  disabled
                  className="input-base bg-slate-50 py-3 text-slate-500"
                />
                <p className="input-hint">Your email is used to sign in and cannot be changed.</p>
              </div>
              <div className="sm:col-span-2">
                <WhatsAppField
                  country={country}
                  whatsappNumber={mobile}
                  onCountryChange={setCountry}
                  onNumberChange={setMobile}
                />
              </div>
              <div>
                <label htmlFor="profile-city" className="input-label">
                  City
                </label>
                <input
                  id="profile-city"
                  type="text"
                  value={city}
                  onChange={(event) => setCity(event.target.value)}
                  placeholder="Mumbai"
                  className="input-base py-3"
                />
              </div>
              <div>
                <label htmlFor="profile-state" className="input-label">
                  State
                </label>
                <input
                  id="profile-state"
                  type="text"
                  value={state}
                  onChange={(event) => setState(event.target.value)}
                  placeholder="Maharashtra"
                  className="input-base py-3"
                />
              </div>
            </div>

            <div className="flex justify-end border-t border-slate-100 pt-5">
              <button type="submit" disabled={update.isPending} className="btn-primary px-6 py-3">
                {update.isPending ? 'Saving…' : 'Save Changes'}
              </button>
            </div>
          </form>
        </div>
      </Reveal>
    </div>
  );
}
