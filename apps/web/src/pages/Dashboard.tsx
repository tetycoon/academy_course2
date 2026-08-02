import { Link } from 'react-router-dom';
import { AdminPageHeader } from '@/components/admin/AdminPageHeader';
import { StatusBadge } from '@/components/admin/StatusBadge';
import { AreaChart } from '@/components/admin/charts/AreaChart';
import { BarChart } from '@/components/admin/charts/BarChart';
import { HorizontalBars } from '@/components/admin/charts/HorizontalBars';
import { Skeleton } from '@/components/ui/Skeleton';
import {
  useAdminDashboard,
  useEnrollmentTrend,
  usePaymentBreakdown,
  useRevenueData,
  useTopCourses,
} from '@/hooks/use-admin-analytics';
import { formatINR } from '@/lib/format';

export default function Dashboard() {
  const dashboard = useAdminDashboard();
  const revenue = useRevenueData(30);
  const enrollments = useEnrollmentTrend(30);
  const topCourses = useTopCourses();
  const payments = usePaymentBreakdown();

  const stats = dashboard.data?.stats;

  const statCards = [
    { label: 'Customers', value: stats?.customers, href: '/admin/customers' },
    { label: 'Enrollments', value: stats?.enrollments, href: '/admin/enrollments' },
    {
      label: 'Active Enrollments',
      value: stats?.activeEnrollments,
      href: '/admin/enrollments',
    },
    {
      label: 'Completed',
      value: stats?.completedEnrollments,
      href: '/admin/enrollments',
    },
    { label: 'Courses', value: stats?.courses, href: '/admin/courses' },
    { label: 'Trainers', value: stats?.trainers, href: '/admin/trainers' },
    {
      label: 'Certificates',
      value: stats?.certificates,
      href: '/admin/certificates',
    },
    {
      label: 'Revenue (month)',
      value: stats?.revenue.month,
      href: '/admin/payments',
      currency: true,
    },
  ];

  const paymentItems = payments.data
    ? Object.entries(payments.data.byStatus).map(([status, entry]) => ({
        label: status,
        value: entry.amount,
        sub: `${entry.count} payments`,
      }))
    : [];

  return (
    <div>
      <AdminPageHeader
        title="Dashboard"
        subtitle="Real-time overview of your online course platform."
      />

      <div className="mb-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
        {statCards.map((stat) => (
          <Link
            key={stat.label}
            to={stat.href}
            className="rounded-2xl border border-slate-200 bg-white p-6 shadow-card transition-colors hover:border-brand-300"
          >
            <h3 className="text-sm font-medium uppercase tracking-wide text-slate-500">
              {stat.label}
            </h3>
            {dashboard.isLoading ? (
              <Skeleton className="mt-3 h-8 w-20" />
            ) : (
              <p className="mt-2 text-3xl font-bold text-slate-900">
                {stat.currency ? formatINR(stat.value ?? 0) : stat.value ?? 0}
              </p>
            )}
          </Link>
        ))}
      </div>

      <div className="mb-8 grid gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-card">
          <h2 className="mb-4 font-semibold text-slate-900">
            Revenue · Last 30 days
          </h2>
          {revenue.isLoading ? (
            <Skeleton className="h-56 w-full" />
          ) : revenue.isError ? (
            <p className="py-12 text-center text-sm text-slate-500">
              Failed to load revenue data.
            </p>
          ) : (
            <AreaChart
              data={(revenue.data?.series ?? []).map((point) => ({
                date: point.date,
                value: point.amount,
              }))}
              formatValue={formatINR}
            />
          )}
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-card">
          <h2 className="mb-4 font-semibold text-slate-900">
            New Enrollments · Last 30 days
          </h2>
          {enrollments.isLoading ? (
            <Skeleton className="h-56 w-full" />
          ) : enrollments.isError ? (
            <p className="py-12 text-center text-sm text-slate-500">
              Failed to load enrollment data.
            </p>
          ) : (
            <BarChart
              data={(enrollments.data?.series ?? []).map((point) => ({
                label: point.date,
                value: point.count,
              }))}
            />
          )}
        </div>
      </div>

      <div className="mb-8 grid gap-6 lg:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-card">
          <h2 className="mb-4 font-semibold text-slate-900">Top Courses</h2>
          {topCourses.isLoading ? (
            <Skeleton className="h-48 w-full" />
          ) : topCourses.isError ? (
            <p className="py-8 text-center text-sm text-slate-500">
              Failed to load course data.
            </p>
          ) : (
            <HorizontalBars
              items={(topCourses.data?.top ?? []).map((course) => ({
                label: course.title,
                value: course.enrollments,
                sub: `${formatINR(course.revenue)}`,
              }))}
            />
          )}
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-card">
          <h2 className="mb-4 font-semibold text-slate-900">Payments</h2>
          {payments.isLoading ? (
            <Skeleton className="h-48 w-full" />
          ) : payments.isError ? (
            <p className="py-8 text-center text-sm text-slate-500">
              Failed to load payment data.
            </p>
          ) : (
            <>
              <div className="mb-4 rounded-xl bg-slate-50 p-4">
                <p className="text-sm text-slate-500">Total collected</p>
                <p className="mt-1 text-2xl font-bold text-slate-900">
                  {formatINR(payments.data?.total ?? 0)}
                </p>
              </div>
              <HorizontalBars items={paymentItems} formatValue={formatINR} />
            </>
          )}
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-card">
          <h2 className="mb-4 font-semibold text-slate-900">Recent Activity</h2>
          {dashboard.isLoading ? (
            <Skeleton className="h-48 w-full" />
          ) : dashboard.isError ? (
            <p className="py-8 text-center text-sm text-slate-500">
              Failed to load activity.
            </p>
          ) : dashboard.data && dashboard.data.recentActivity.length > 0 ? (
            <ul className="divide-y divide-slate-100">
              {dashboard.data.recentActivity.map((activity) => (
                <li key={activity.id} className="flex items-center gap-3 py-3">
                  <StatusBadge status={activity.type} />
                  <span className="min-w-0 flex-1 truncate text-sm text-slate-700">
                    {activity.title}
                  </span>
                  <span className="shrink-0 text-xs text-slate-400">
                    {new Date(activity.createdAt).toLocaleDateString('en-IN')}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="py-8 text-center text-sm text-slate-500">
              No recent activity.
            </p>
          )}
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-card">
        <h2 className="mb-4 font-semibold text-slate-900">Quick Actions</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Link
            to="/admin/courses?action=new"
            className="btn bg-brand-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-brand-700"
          >
            Add Course
          </Link>
          <Link
            to="/admin/customers"
            className="btn border border-slate-300 px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            View Customers
          </Link>
          <Link
            to="/admin/enrollments"
            className="btn border border-slate-300 px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            View Enrollments
          </Link>
          <Link
            to="/admin/notifications?action=new"
            className="btn border border-slate-300 px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Send Notification
          </Link>
        </div>
      </div>
    </div>
  );
}
