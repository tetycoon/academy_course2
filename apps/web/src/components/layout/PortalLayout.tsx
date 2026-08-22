import { useState } from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import { useCustomerStore } from '@/store/customer-store';
import { useCustomerLogout } from '@/hooks/use-portal';
import { NotificationDropdown } from '@/components/notifications/NotificationDropdown';
import { NotificationToast } from '@/components/notifications/NotificationToast';

const sidebarLinks = [
  { to: '/portal', label: 'Dashboard', end: true },
  { to: '/portal/my-courses', label: 'My Courses' },
  { to: '/portal/available-courses', label: 'Available Courses' },
  { to: '/portal/payments', label: 'Payments' },
  { to: '/portal/certificates', label: 'Certificates' },
  { to: '/portal/notifications', label: 'Notifications' },
  { to: '/portal/profile', label: 'Profile' },
];

function navClass(isActive: boolean): string {
  return `rounded-md px-3 py-2 text-sm font-medium transition-colors ${
    isActive ? 'bg-brand-100 text-brand-700' : 'text-slate-700 hover:bg-slate-100'
  }`;
}

export function PortalLayout() {
  const { customer } = useCustomerStore();
  const logout = useCustomerLogout();
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <div className="flex min-h-[calc(100vh-4rem)] bg-aurora">
      <aside
        className={`w-64 shrink-0 border-r border-slate-200/80 bg-white/75 p-6 backdrop-blur-xl ${
          mobileOpen ? 'block' : 'hidden'
        } md:block`}
      >
        <h2 className="mb-1 text-lg font-semibold text-slate-900">
          My Portal
        </h2>
        <p className="mb-6 truncate text-xs text-slate-500">{customer?.email}</p>
        <nav className="flex flex-col gap-1">
          {sidebarLinks.map((link) => (
            <NavLink
              key={link.to}
              to={link.to}
              end={link.end}
              className={({ isActive }) => navClass(isActive)}
              onClick={() => setMobileOpen(false)}
            >
              <span className="flex items-center justify-between gap-2">
                <span>{link.label}</span>
              </span>
            </NavLink>
          ))}
        </nav>
      </aside>

      <div className="min-w-0 flex-1">
        <div className="flex h-16 items-center justify-between border-b border-slate-200/80 bg-white/80 px-4 backdrop-blur-xl md:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              className="btn border border-slate-300 px-3 py-2 text-sm text-slate-700 hover:bg-slate-50 md:hidden"
              onClick={() => setMobileOpen((open) => !open)}
              aria-label="Toggle navigation"
            >
              ☰
            </button>
            <p className="text-sm text-slate-600">
              Welcome back,{' '}
              <span className="font-semibold text-slate-900">
                {customer?.name}
              </span>
            </p>
          </div>
          <div className="flex items-center gap-3">
            <NotificationDropdown />
            <button
              type="button"
              onClick={() => logout.mutate()}
              className="btn border border-slate-300 px-4 py-2 text-sm text-slate-700 hover:bg-slate-50"
            >
              Logout
            </button>
          </div>
        </div>

        <main className="p-4 md:p-8">
          <Outlet />
        </main>
      </div>
      <NotificationToast />
    </div>
  );
}
