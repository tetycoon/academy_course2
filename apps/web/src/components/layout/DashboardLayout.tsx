import { NavLink, Outlet } from 'react-router-dom';
import { useAdminStore } from '@/store/auth-store';

const sidebarLinks = [
  { to: '/admin', label: 'Dashboard', end: true },
  { to: '/admin/courses', label: 'Courses' },
  { to: '/admin/plans', label: 'Course Plans' },
  { to: '/admin/trainers', label: 'Trainers' },
  { to: '/admin/customers', label: 'Customers' },
  { to: '/admin/enrollments', label: 'Enrollments' },
  { to: '/admin/batches', label: 'Batches' },
  { to: '/admin/sessions', label: 'Sessions' },
  { to: '/admin/content', label: 'Course Content' },
  { to: '/admin/certificates', label: 'Certificates' },
  { to: '/admin/payments', label: 'Payments' },
  { to: '/admin/notifications', label: 'Notifications' },
];

export function DashboardLayout() {
  const { admin } = useAdminStore();

  return (
    <div className="flex min-h-[calc(100vh-4rem)]">
      <aside className="w-64 shrink-0 border-r border-slate-200 bg-slate-50 p-6">
        <h2 className="mb-1 text-lg font-semibold text-slate-900">Admin</h2>
        <p className="mb-6 truncate text-xs text-slate-500">{admin?.email}</p>
        <nav className="flex flex-col gap-1">
          {sidebarLinks.map((link) => (
            <NavLink
              key={link.to}
              to={link.to}
              end={link.end}
              className={({ isActive }) =>
                `rounded-md px-3 py-2 text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-brand-100 text-brand-700'
                    : 'text-slate-700 hover:bg-slate-100'
                }`
              }
            >
              {link.label}
            </NavLink>
          ))}
        </nav>
      </aside>
      <main className="min-w-0 flex-1 p-8">
        <Outlet />
      </main>
    </div>
  );
}
