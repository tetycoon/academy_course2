import { useEffect, useState } from 'react';
import { Skeleton } from '@/components/ui/Skeleton';
import { useToast } from '@/components/ui/Toast';
import {
  useCustomerProfile,
  useUpdateCustomerProfile,
} from '@/hooks/use-portal';
import { formatDate } from '@/lib/format';

export default function PortalProfile() {
  const toast = useToast();
  const profile = useCustomerProfile();
  const update = useUpdateCustomerProfile();

  const [name, setName] = useState('');
  const [mobile, setMobile] = useState('');
  const [city, setCity] = useState('');
  const [state, setState] = useState('');

  useEffect(() => {
    if (profile.data) {
      setName(profile.data.name ?? '');
      setMobile(profile.data.mobile ?? '');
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
        city: city || undefined,
        state: state || undefined,
      },
      {
        onSuccess: () => toast.success('Profile updated successfully'),
        onError: () => toast.error('Failed to update profile'),
      },
    );
  };

  if (profile.isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-80 w-full max-w-2xl rounded-2xl" />
      </div>
    );
  }

  return (
    <div className="max-w-2xl space-y-6">
      <section>
        <h1 className="text-2xl font-bold text-slate-900">My Profile</h1>
        <p className="mt-1 text-sm text-slate-500">
          Manage your personal information.
        </p>
      </section>

      <form
        onSubmit={handleSubmit}
        className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-card"
      >
        <div className="grid gap-4 sm:grid-cols-2">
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
              className="input-base"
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
              className="input-base bg-slate-50 text-slate-500"
            />
          </div>
          <div>
            <label htmlFor="profile-mobile" className="input-label">
              Mobile
            </label>
            <input
              id="profile-mobile"
              type="tel"
              value={mobile}
              onChange={(event) => setMobile(event.target.value)}
              placeholder="+91 00000 00000"
              className="input-base"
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
              className="input-base"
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
              className="input-base"
            />
          </div>
        </div>

        <div className="text-xs text-slate-400">
          Member since {formatDate(profile.data?.createdAt)}
        </div>

        <div className="flex justify-end border-t border-slate-100 pt-4">
          <button
            type="submit"
            disabled={update.isPending}
            className="btn bg-brand-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-brand-700 disabled:opacity-50"
          >
            {update.isPending ? 'Saving…' : 'Save Changes'}
          </button>
        </div>
      </form>
    </div>
  );
}
