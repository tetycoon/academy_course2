import { Link } from 'react-router-dom';
import { AdminPageHeader } from '@/components/admin/AdminPageHeader';
import { StatusBadge } from '@/components/admin/StatusBadge';
import { AreaChart } from '@/components/admin/charts/AreaChart';
import { BarChart } from '@/components/admin/charts/BarChart';
import { HorizontalBars } from '@/components/admin/charts/HorizontalBars';
import { Skeleton } from '@/components/ui/Skeleton';
import { Icon, type IconName } from '@/components/ui/Icon';
import { CountUp } from '@/components/motion/CountUp';
import { StaggerGroup, StaggerItem } from '@/components/motion/Stagger';
import { Reveal } from '@/components/motion/Reveal';
import {
  useAdminDashboard,
  useEnrollmentTrend,
  usePaymentBreakdown,
  useRevenueData,
  useTopCourses,
} from '@/hooks/use-admin-analytics';
import { formatINR } from '@/lib/format';

type StatTone = 'brand' | 'violet' | 'cyan' | 'emerald' | 'amber' | 'pink' | 'indigo' | 'sky';

const TONE_STYLES: Record<StatTone, { tint: string; text: string; bar: string }> = {
  brand: { tint: 'bg-surface-brand', text: 'text-brand-600', bar: 'from-brand-500 to-brand-600' },
  violet: { tint: 'bg-surface-violet', text: 'text-violet-600', bar: 'from-violet-500 to-violet-600' },
  cyan: { tint: 'bg-surface-cyan', text: 'text-cyan-600', bar: 'from-cyan-500 to-sky-500' },
  emerald: { tint: 'bg-emerald-50', text: 'text-emerald-600', bar: 'from-emerald-500 to-teal-500' },
  amber: { tint: 'bg-amber-50', text: 'text-amber-600', bar: 'from-amber-500 to-orange-500' },
  pink: { tint: 'bg-surface-pink', text: 'text-pink-600', bar: 'from-pink-500 to-rose-500' },
  indigo: { tint: 'bg-indigo-50', text: 'text-indigo-600', bar: 'from-indigo-500 to-violet-500' },
  sky: { tint: 'bg-sky-50', text: 'text-sky-600', bar: 'from-sky-500 to-brand-500' },
};

export default function Dashboard() {
  const dashboard = useAdminDashboard();
  const revenue = useRevenueData(30);
  const enrollments = useEnrollmentTrend(30);
  const topCourses = useTopCourses();
  const payments = usePaymentBreakdown();

  const stats = dashboard.data?.stats;

  const statCards: Array<{
    label: string;
    value: number | undefined;
    href: string;
    icon: IconName;
    tone: StatTone;
    currency?: boolean;
  }> = [
    { label: 'Customers', value: stats?.customers, href: '/admin/customers', icon: 'users', tone: 'brand' },
    { label: 'Enrollments', value: stats?.enrollments, href: '/admin/enrollments', icon: 'check-circle', tone: 'violet' },
    { label: 'Active enrollments', value: stats?.activeEnrollments, href: '/admin/enrollments', icon: 'play', tone: 'cyan' },
    { label: 'Completed', value: stats?.completedEnrollments, href: '/admin/enrollments', icon: 'award', tone: 'emerald' },
    { label: 'Courses', value: stats?.courses, href: '/admin/courses', icon: 'book', tone: 'indigo' },
    { label: 'Trainers', value: stats?.trainers, href: '/admin/trainers', icon: 'academic', tone: 'sky' },
    { label: 'Certificates', value: stats?.certificates, href: '/admin/certificates', icon: 'award', tone: 'pink' },
    { label: 'Revenue (month)', value: stats?.revenue.month, href: '/admin/payments', icon: 'chart', tone: 'amber', currency: true },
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

      {/* ---------------- KPI grid ---------------- */}
      <StaggerGroup className="mb-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4" step={0.05}>
        {statCards.map((stat) => {
          const tone = TONE_STYLES[stat.tone];
          return (
            <StaggerItem key={stat.label} distance={20}>
              <Link to={stat.href} className="stat-tile block h-full">
                <span
                  className={`pointer-events-none absolute inset-x-0 top-0 h-0.5 bg-gradient-to-r ${tone.bar}`}
                />
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    {dashboard.isLoading ? (
                      <Skeleton className="h-9 w-24" />
                    ) : (
                      <p className="text-3xl font-bold tracking-tight text-slate-900">
                        {stat.currency ? (
                          <CountUp value={stat.value ?? 0} format={formatINR} />
                        ) : (
                          <CountUp value={stat.value ?? 0} />
                        )}
                      </p>
                    )}
                    <p className="mt-1.5 truncate text-sm text-slate-500">{stat.label}</p>
                  </div>
                  <span
                    className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-panel ${tone.tint} ${tone.text}`}
                  >
                    <Icon name={stat.icon} size={20} />
                  </span>
                </div>
              </Link>
            </StaggerItem>
          );
        })}
      </StaggerGroup>

      {/* ---------------- Trend charts ---------------- */}
      <div className="mb-8 grid gap-6 lg:grid-cols-2">
        <Reveal className="h-full">
          <div className="panel h-full p-6">
            <PanelTitle icon="chart" title="Revenue" meta="Last 30 days" />
            {revenue.isLoading ? (
              <Skeleton className="mt-5 h-56 w-full rounded-panel" variant="rectangular" />
            ) : revenue.isError ? (
              <p className="py-12 text-center text-sm text-slate-500">
                Failed to load revenue data.
              </p>
            ) : (
              <div className="mt-5">
                <AreaChart
                  data={(revenue.data?.series ?? []).map((point) => ({
                    date: point.date,
                    value: point.amount,
                  }))}
                  formatValue={formatINR}
                />
              </div>
            )}
          </div>
        </Reveal>

        <Reveal className="h-full" delay={0.06}>
          <div className="panel h-full p-6">
            <PanelTitle icon="users" title="New enrollments" meta="Last 30 days" />
            {enrollments.isLoading ? (
              <Skeleton className="mt-5 h-56 w-full rounded-panel" variant="rectangular" />
            ) : enrollments.isError ? (
              <p className="py-12 text-center text-sm text-slate-500">
                Failed to load enrollment data.
              </p>
            ) : (
              <div className="mt-5">
                <BarChart
                  data={(enrollments.data?.series ?? []).map((point) => ({
                    label: point.date,
                    value: point.count,
                  }))}
                />
              </div>
            )}
          </div>
        </Reveal>
      </div>

      {/* ---------------- Breakdown ---------------- */}
      <div className="mb-8 grid gap-6 lg:grid-cols-3">
        <Reveal className="h-full">
          <div className="panel h-full p-6">
            <PanelTitle icon="book" title="Top courses" />
            {topCourses.isLoading ? (
              <Skeleton className="mt-5 h-48 w-full rounded-panel" variant="rectangular" />
            ) : topCourses.isError ? (
              <p className="py-8 text-center text-sm text-slate-500">Failed to load course data.</p>
            ) : (
              <div className="mt-5">
                <HorizontalBars
                  items={(topCourses.data?.top ?? []).map((course) => ({
                    label: course.title,
                    value: course.enrollments,
                    sub: formatINR(course.revenue),
                  }))}
                />
              </div>
            )}
          </div>
        </Reveal>

        <Reveal className="h-full" delay={0.06}>
          <div className="panel h-full p-6">
            <PanelTitle icon="shield" title="Payments" />
            {payments.isLoading ? (
              <Skeleton className="mt-5 h-48 w-full rounded-panel" variant="rectangular" />
            ) : payments.isError ? (
              <p className="py-8 text-center text-sm text-slate-500">
                Failed to load payment data.
              </p>
            ) : (
              <>
                <div className="mt-5 rounded-panel bg-gradient-to-br from-brand-50 to-violet-50 p-4">
                  <p className="text-xs uppercase tracking-wider text-slate-500">Total collected</p>
                  <p className="mt-1 text-2xl font-bold text-slate-900">
                    {formatINR(payments.data?.total ?? 0)}
                  </p>
                </div>
                <div className="mt-4">
                  <HorizontalBars items={paymentItems} formatValue={formatINR} colorByStatus />
                </div>
              </>
            )}
          </div>
        </Reveal>

        <Reveal className="h-full" delay={0.12}>
          <div className="panel h-full p-6">
            <PanelTitle icon="bell" title="Recent activity" />
            {dashboard.isLoading ? (
              <Skeleton className="mt-5 h-48 w-full rounded-panel" variant="rectangular" />
            ) : dashboard.isError ? (
              <p className="py-8 text-center text-sm text-slate-500">Failed to load activity.</p>
            ) : dashboard.data && dashboard.data.recentActivity.length > 0 ? (
              <ul className="mt-5 divide-y divide-slate-100">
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
              <p className="py-8 text-center text-sm text-slate-500">No recent activity.</p>
            )}
          </div>
        </Reveal>
      </div>

      {/* ---------------- Quick actions ---------------- */}
      <Reveal>
        <div className="panel p-6">
          <PanelTitle icon="sparkles" title="Quick actions" />
          <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Link to="/admin/courses?action=new" className="btn-primary px-4 py-3">
              <Icon name="book" size={16} />
              Add Course
            </Link>
            <Link to="/admin/customers" className="btn-secondary px-4 py-3">
              <Icon name="users" size={16} />
              View Customers
            </Link>
            <Link to="/admin/enrollments" className="btn-secondary px-4 py-3">
              <Icon name="check-circle" size={16} />
              View Enrollments
            </Link>
            <Link to="/admin/notifications?action=new" className="btn-secondary px-4 py-3">
              <Icon name="bell" size={16} />
              Send Notification
            </Link>
          </div>
        </div>
      </Reveal>
    </div>
  );
}

function PanelTitle({ icon, title, meta }: { icon: IconName; title: string; meta?: string }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <h2 className="flex items-center gap-2.5 text-base font-semibold text-slate-900">
        <span className="flex h-8 w-8 items-center justify-center rounded-soft bg-brand-50 text-brand-600">
          <Icon name={icon} size={16} />
        </span>
        {title}
      </h2>
      {meta && <span className="shrink-0 text-xs text-slate-400">{meta}</span>}
    </div>
  );
}
