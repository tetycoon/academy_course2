import { Link } from 'react-router-dom';
import { AdminPageHeader } from '@/components/admin/AdminPageHeader';
import { useAdminCourses } from '@/hooks/use-admin-courses';
import { useAdminTrainers } from '@/hooks/use-admin-trainers';
import { useCategories } from '@/hooks/use-categories';

export default function Dashboard() {
  const courses = useAdminCourses({ page: 1, pageSize: 1 });
  const trainers = useAdminTrainers();
  const categories = useCategories();

  const published = courses.data?.data.filter(
    (course) => course.status === 'PUBLISHED',
  ).length;

  const stats = [
    {
      label: 'Total Courses',
      value: courses.data?.meta.total ?? 0,
      loading: courses.isLoading,
      href: '/admin/courses',
    },
    {
      label: 'Published',
      value: published ?? 0,
      loading: courses.isLoading,
      href: '/admin/courses',
    },
    {
      label: 'Trainers',
      value: trainers.data?.meta.total ?? 0,
      loading: trainers.isLoading,
      href: '/admin/trainers',
    },
    {
      label: 'Categories',
      value: categories.data?.meta.total ?? 0,
      loading: categories.isLoading,
      href: '/admin/courses',
    },
  ];

  return (
    <div>
      <AdminPageHeader
        title="Dashboard"
        subtitle="Overview of your online course platform."
      />

      <div className="mb-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map((stat) => (
          <Link
            key={stat.label}
            to={stat.href}
            className="rounded-2xl border border-slate-200 bg-white p-6 shadow-card transition-colors hover:border-brand-300"
          >
            <h3 className="text-sm font-medium uppercase tracking-wide text-slate-500">
              {stat.label}
            </h3>
            <p className="mt-2 text-3xl font-bold text-slate-900">
              {stat.loading ? '…' : stat.value}
            </p>
          </Link>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-card">
          <h2 className="mb-4 font-semibold text-slate-900">Quick Actions</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            <Link
              to="/admin/courses?action=new"
              className="btn bg-brand-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-brand-700"
            >
              Add Course
            </Link>
            <Link
              to="/admin/plans"
              className="btn border border-slate-300 px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Manage Plans
            </Link>
            <Link
              to="/admin/trainers?action=new"
              className="btn border border-slate-300 px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Add Trainer
            </Link>
            <Link
              to="/courses"
              className="btn border border-slate-300 px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              View Public Site
            </Link>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-card">
          <h2 className="mb-4 font-semibold text-slate-900">
            Latest Courses
          </h2>
          {courses.isLoading ? (
            <p className="text-sm text-slate-500">Loading…</p>
          ) : courses.data && courses.data.data.length > 0 ? (
            <ul className="divide-y divide-slate-100">
              {courses.data.data.slice(0, 5).map((course) => (
                <li
                  key={course.id}
                  className="flex items-center justify-between gap-4 py-3"
                >
                  <span className="min-w-0 truncate text-sm font-medium text-slate-900">
                    {course.title}
                  </span>
                  <span
                    className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-medium ${
                      course.status === 'PUBLISHED'
                        ? 'bg-emerald-100 text-emerald-700'
                        : course.status === 'ARCHIVED'
                          ? 'bg-slate-100 text-slate-600'
                          : 'bg-amber-100 text-amber-700'
                    }`}
                  >
                    {course.status}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-slate-500">No courses yet.</p>
          )}
        </div>
      </div>
    </div>
  );
}
