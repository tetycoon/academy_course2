import { NavLink, Outlet } from 'react-router-dom';
import { useAdminStore } from '@/store/auth-store';

const adminLinks = [
  { to: '/admin', label: 'Dashboard', end: true },
  { to: '/admin/courses', label: 'Courses' },
  { to: '/admin/plans', label: 'Plans' },
  { to: '/admin/trainers', label: 'Trainers' },
  { to: '/admin/customers', label: 'Customers' },
  { to: '/admin/enrollments', label: 'Enrollments' },
  { to: '/admin/batches', label: 'Batches' },
  { to: '/admin/sessions', label: 'Sessions' },
  { to: '/admin/content', label: 'Content' },
  { to: '/admin/certificates', label: 'Certificates' },
  { to: '/admin/payments', label: 'Payments' },
  { to: '/admin/notifications', label: 'Notifications' },
];

function navClass(isActive: boolean): string {
  return `inline-flex shrink-0 items-center rounded-lg px-3 py-2 text-sm font-semibold transition-colors ${
    isActive
      ? 'bg-white text-brand-700 shadow-sm'
      : 'text-white/85 hover:bg-white/15 hover:text-white'
  }`;
}

export function DashboardLayout() {
  const { admin } = useAdminStore();
  const initials = admin?.name?.trim().charAt(0).toUpperCase() ?? 'A';

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-[#f5f7fb]">
      <section className="border-b border-brand-700 bg-brand-600 text-white shadow-[0_8px_24px_rgba(37,99,235,0.18)]">
        <div className="container-page flex min-h-16 items-center justify-between gap-4 py-3">
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white text-sm font-extrabold text-brand-700 shadow-sm">
              A
            </span>
            <div className="min-w-0">
              <p className="truncate text-sm font-bold tracking-tight sm:text-base">Antony Admin</p>
              <p className="hidden truncate text-xs text-white/70 sm:block">Course management console</p>
            </div>
          </div>
          <div className="flex min-w-0 items-center gap-2 rounded-lg bg-brand-700/45 px-2.5 py-1.5">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white/20 text-xs font-bold">
              {initials}
            </span>
            <span className="hidden max-w-48 truncate text-xs font-medium text-white/90 sm:block">
              {admin?.email}
            </span>
          </div>
        </div>

        <div className="border-t border-white/15 bg-brand-700/25">
          <nav className="container-page flex gap-1 overflow-x-auto py-2 [scrollbar-width:thin]" aria-label="Admin navigation">
            {adminLinks.map((link) => (
              <NavLink key={link.to} to={link.to} end={link.end} className={({ isActive }) => navClass(isActive)}>
                {link.label}
              </NavLink>
            ))}
          </nav>
        </div>
      </section>

      <main className="container-page min-w-0 py-5 sm:py-8">
        <Outlet />
      </main>
    </div>
  );
}
