import { Suspense } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { useCustomerStore } from '@/store/customer-store';
import { useCustomerLogout } from '@/hooks/use-portal';
import { NotificationDropdown } from '@/components/notifications/NotificationDropdown';
import { NotificationToast } from '@/components/notifications/NotificationToast';
import { PageTransition } from '@/components/motion/PageTransition';
import { Loading } from '@/components/ui/Loading';
import { BrandMark } from '@/components/ui/BrandMark';
import { Icon, type IconName } from '@/components/ui/Icon';

const NAV_LINKS: Array<{ to: string; label: string; icon: IconName; end?: boolean }> = [
  { to: '/portal', label: 'Dashboard', icon: 'chart', end: true },
  { to: '/portal/my-courses', label: 'My Courses', icon: 'book' },
  { to: '/portal/available-courses', label: 'Available Courses', icon: 'layers' },
  { to: '/portal/payments', label: 'Payments', icon: 'briefcase' },
  { to: '/portal/certificates', label: 'Certificates', icon: 'award' },
  { to: '/portal/notifications', label: 'Notifications', icon: 'bell' },
  { to: '/portal/profile', label: 'Profile', icon: 'users' },
];

function navClass(isActive: boolean): string {
  return `inline-flex shrink-0 items-center gap-2 rounded-soft px-3 py-2 text-sm font-semibold transition-all duration-200 ${
    isActive
      ? 'bg-white text-brand-700 shadow-soft'
      : 'text-white/80 hover:bg-white/15 hover:text-white'
  }`;
}

/**
 * Portal shell: the same Flipkart-style single top bar + horizontal nav as
 * the admin console (DashboardLayout), so a learner never sees two stacked
 * headers — and only one Logout control — while signed in.
 */
export function PortalLayout() {
  const { customer } = useCustomerStore();
  const logout = useCustomerLogout();
  const location = useLocation();
  const initials = (customer?.name ?? '?')
    .split(' ')
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join('');

  return (
    <div className="min-h-screen bg-surface-muted">
      <section className="bg-gradient-to-r from-brand-700 via-brand-600 to-brand-700 text-white shadow-[0_8px_24px_rgba(37,99,235,0.18)]">
        <div className="container-page flex min-h-16 items-center justify-between gap-4 py-3">
          <Link to="/" className="flex min-w-0 items-center gap-3">
            <BrandMark className="h-14 w-14 rounded-card text-sm" />
            <div className="min-w-0">
              <p className="truncate text-sm font-bold tracking-tight sm:text-base">
                Tech Tycoon Academy
              </p>
              <p className="hidden truncate text-xs text-white/70 sm:block">Learner portal</p>
            </div>
          </Link>

          <div className="flex shrink-0 items-center gap-2">
            <Link
              to="/"
              className="btn rounded-soft border border-white/30 px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-white/15"
            >
              <Icon name="home" size={14} />
              <span className="hidden sm:inline">Home</span>
            </Link>
            <NotificationDropdown />
            <div className="flex min-w-0 items-center gap-2 rounded-soft bg-white/15 px-2.5 py-1.5">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white/25 text-xs font-bold">
                {initials}
              </span>
              <span className="hidden max-w-40 truncate text-xs font-medium text-white/90 sm:block">
                {customer?.name}
              </span>
            </div>
            <button
              type="button"
              onClick={() => logout.mutate()}
              className="btn rounded-soft border border-white/30 px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-white/15"
            >
              Logout
            </button>
          </div>
        </div>

        <div className="border-t border-white/15 bg-black/10">
          <nav
            className="container-page flex gap-1 overflow-x-auto py-2 no-scrollbar"
            aria-label="Portal navigation"
          >
            {NAV_LINKS.map((link) => (
              <NavLink
                key={link.to}
                to={link.to}
                end={link.end}
                className={({ isActive }) => navClass(isActive)}
              >
                {({ isActive }) => (
                  <>
                    <Icon
                      name={link.icon}
                      size={15}
                      className={isActive ? 'text-brand-600' : 'text-white/70'}
                    />
                    {link.label}
                  </>
                )}
              </NavLink>
            ))}
          </nav>
        </div>
      </section>

      <main className="container-page min-w-0 py-6 sm:py-8">
        <Suspense fallback={<Loading fullHeight />}>
          <PageTransition transitionKey={location.pathname}>
            <Outlet />
          </PageTransition>
        </Suspense>
      </main>

      <NotificationToast />
    </div>
  );
}
