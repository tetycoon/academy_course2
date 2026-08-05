import { useState } from 'react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import { useCustomerStore } from '@/store/customer-store';
import { useCustomerLogout, useMyNotifications } from '@/hooks/use-portal';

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
  const notifications = useMyNotifications(5);
  const [mobileOpen, setMobileOpen] = useState(false);

  const unreadCount =
    notifications.data?.data.filter((notification) => !notification.readAt)
      .length ?? 0;

  return (
    <div className="flex min-h-[calc(100vh-4rem)]">
      <aside
        className={`w-64 shrink-0 border-r border-slate-200 bg-slate-50 p-6 ${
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
                {link.to === '/portal/notifications' && unreadCount > 0 && (
                  <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-brand-600 px-1.5 text-xs font-semibold text-white">
                    {unreadCount}
                  </span>
                )}
              </span>
            </NavLink>
          ))}
        </nav>
      </aside>

      <div className="min-w-0 flex-1">
        <div className="flex h-16 items-center justify-between border-b border-slate-200 bg-white px-4 md:px-8">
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
            <Link
              to="/portal/notifications"
              className="relative flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50"
              aria-label="Notifications"
            >
              <svg
                className="h-4 w-4"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9"
                />
              </svg>
              {unreadCount > 0 && (
                <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-brand-600 px-1 text-[10px] font-semibold text-white">
                  {unreadCount}
                </span>
              )}
            </Link>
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
    </div>
  );
}
