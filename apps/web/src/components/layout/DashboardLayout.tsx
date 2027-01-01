import { Suspense } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { useAdminStore } from '@/store/auth-store';
import { useAdminLogout } from '@/hooks/use-auth';
import { BrandMark } from '@/components/ui/BrandMark';
import { Loading } from '@/components/ui/Loading';
import { PageTransition } from '@/components/motion/PageTransition';
import { Icon, type IconName } from '@/components/ui/Icon';

const ADMIN_LINKS: Array<{ to: string; label: string; icon: IconName; end?: boolean }> = [
  { to: '/admin', label: 'Dashboard', icon: 'chart', end: true },
  { to: '/admin/courses', label: 'Courses', icon: 'book' },
  { to: '/admin/categories', label: 'Categories', icon: 'layers' },
  { to: '/admin/trainers', label: 'Trainers', icon: 'academic' },
  { to: '/admin/customers', label: 'Customers', icon: 'users' },
  { to: '/admin/enrollments', label: 'Enrollments', icon: 'check-circle' },
  { to: '/admin/batches', label: 'Batches', icon: 'briefcase' },
  { to: '/admin/sessions', label: 'Sessions', icon: 'calendar' },
  { to: '/admin/content', label: 'Content', icon: 'video' },
  { to: '/admin/qa', label: 'Q&A', icon: 'support' },
  { to: '/admin/certificates', label: 'Certificates', icon: 'award' },
  { to: '/admin/payments', label: 'Payments', icon: 'shield' },
  { to: '/admin/notifications', label: 'Notifications', icon: 'bell' },
  { to: '/admin/audit-logs', label: 'Audit Logs', icon: 'eye' },
  { to: '/admin/device-requests', label: 'Device Requests', icon: 'shield' },
  { to: '/admin/security', label: 'Security', icon: 'lock' },
];

function navClass(isActive: boolean): string {
  return `inline-flex shrink-0 items-center gap-2 rounded-soft px-3 py-2 text-sm font-semibold transition-all duration-200 ${
    isActive
      ? 'bg-white text-brand-700 shadow-soft'
      : 'text-white/80 hover:bg-white/15 hover:text-white'
  }`;
}

/**
 * Admin shell: efficient and professional, deliberately free of WebGL.
 * Horizontal navigation keeps the full page width available for data tables.
 */
export function DashboardLayout() {
  const { admin } = useAdminStore();
  const logout = useAdminLogout();
  const location = useLocation();
  const initials = admin?.name?.trim().charAt(0).toUpperCase() ?? 'A';

  return (
    <div className="min-h-screen bg-surface-muted">
      <section className="bg-gradient-to-r from-brand-700 via-brand-600 to-brand-700 text-white shadow-[0_8px_24px_rgba(37,99,235,0.18)]">
        <div className="container-page flex min-h-16 items-center justify-between gap-4 py-3">
          <div className="flex min-w-0 items-center gap-3">
            <BrandMark className="h-14 w-14 rounded-card text-sm" />
            <div className="min-w-0">
              <p className="truncate text-sm font-bold tracking-tight sm:text-base">
                Tech Tycoon Admin
              </p>
              <p className="hidden truncate text-xs text-white/70 sm:block">
                Course management console
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <Link
              to="/"
              className="btn rounded-soft border border-white/30 px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-white/15"
            >
              <Icon name="home" size={14} />
              <span className="hidden sm:inline">Home</span>
            </Link>
            <div className="flex min-w-0 items-center gap-2 rounded-soft bg-white/15 px-2.5 py-1.5">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white/25 text-xs font-bold">
                {initials}
              </span>
              <span className="hidden max-w-48 truncate text-xs font-medium text-white/90 sm:block">
                {admin?.email}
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
            aria-label="Admin navigation"
          >
            {ADMIN_LINKS.map((link) => (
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
    </div>
  );
}
