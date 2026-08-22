import { Suspense, useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { useCustomerStore } from '@/store/customer-store';
import { useCustomerLogout } from '@/hooks/use-portal';
import { NotificationDropdown } from '@/components/notifications/NotificationDropdown';
import { NotificationToast } from '@/components/notifications/NotificationToast';
import { PageTransition } from '@/components/motion/PageTransition';
import { Loading } from '@/components/ui/Loading';
import { Icon, type IconName } from '@/components/ui/Icon';
import { useReducedMotion } from '@/hooks/use-reduced-motion';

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
  return `group flex items-center gap-3 rounded-soft px-3 py-2.5 text-sm font-medium transition-all duration-200 ${
    isActive
      ? 'bg-gradient-brand text-white shadow-[0_8px_20px_rgba(37,99,235,0.24)]'
      : 'text-slate-600 hover:bg-white hover:text-brand-700 hover:shadow-soft'
  }`;
}

export function PortalLayout() {
  const { customer } = useCustomerStore();
  const logout = useCustomerLogout();
  const location = useLocation();
  const reducedMotion = useReducedMotion();
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  const initials = (customer?.name ?? '?')
    .split(' ')
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join('');

  const navigation = (
    <nav className="flex flex-col gap-1" aria-label="Portal">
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
                size={17}
                className={isActive ? 'text-white' : 'text-slate-400 group-hover:text-brand-600'}
              />
              {link.label}
            </>
          )}
        </NavLink>
      ))}
    </nav>
  );

  return (
    <div className="flex min-h-[calc(100vh-4rem)] bg-aurora">
      {/* ---------------- Desktop sidebar ---------------- */}
      <aside className="hidden w-64 shrink-0 border-r border-slate-200/70 bg-white/70 p-5 backdrop-blur-xl md:block">
        <div className="mb-6 flex items-center gap-3 rounded-panel bg-white p-3 shadow-soft">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gradient-brand text-sm font-bold text-white">
            {initials}
          </span>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-slate-900">{customer?.name}</p>
            <p className="truncate text-xs text-slate-400">{customer?.email}</p>
          </div>
        </div>

        {navigation}

        <div className="mt-6 rounded-panel border border-brand-100 bg-gradient-to-br from-brand-50 to-violet-50 p-4">
          <p className="text-xs font-semibold text-slate-900">Keep the streak going</p>
          <p className="mt-1 text-xs leading-5 text-slate-500">
            Finish a lesson today to move your progress ring forward.
          </p>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        {/* ---------------- Top bar ---------------- */}
        <div className="sticky top-16 z-30 flex h-16 items-center justify-between gap-3 border-b border-slate-200/70 bg-white/80 px-4 backdrop-blur-xl md:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              className="btn-secondary px-2.5 py-2 md:hidden"
              onClick={() => setMobileOpen((open) => !open)}
              aria-expanded={mobileOpen}
              aria-controls="portal-mobile-nav"
              aria-label="Toggle navigation"
            >
              <span className="flex h-4 w-5 flex-col justify-between">
                <span className="block h-0.5 w-5 rounded-full bg-slate-700" />
                <span className="block h-0.5 w-5 rounded-full bg-slate-700" />
                <span className="block h-0.5 w-5 rounded-full bg-slate-700" />
              </span>
            </button>
            <p className="truncate text-sm text-slate-500">
              Welcome back,{' '}
              <span className="font-semibold text-slate-900">{customer?.name}</span>
            </p>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <NotificationDropdown />
            <button type="button" onClick={() => logout.mutate()} className="btn-ghost">
              Logout
            </button>
          </div>
        </div>

        {/* ---------------- Mobile nav sheet ---------------- */}
        <AnimatePresence initial={false}>
          {mobileOpen && (
            <motion.div
              id="portal-mobile-nav"
              initial={reducedMotion ? false : { height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={reducedMotion ? undefined : { height: 0, opacity: 0 }}
              transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
              className="overflow-hidden border-b border-slate-200/70 bg-white/95 px-4 backdrop-blur-xl md:hidden"
            >
              <div className="py-4">{navigation}</div>
            </motion.div>
          )}
        </AnimatePresence>

        <main className="flex-1 p-4 md:p-8">
          <Suspense fallback={<Loading fullHeight />}>
            <PageTransition transitionKey={location.pathname}>
              <Outlet />
            </PageTransition>
          </Suspense>
        </main>
      </div>

      <NotificationToast />
    </div>
  );
}
