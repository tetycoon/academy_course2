import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { AdminPageHeader } from '@/components/admin/AdminPageHeader';
import { CourseFormModal } from '@/components/admin/courses/CourseFormModal';
import { CourseBundlesPanel } from '@/pages/AdminBundles';
import { ConfirmDialog } from '@/components/admin/ConfirmDialog';
import { Skeleton } from '@/components/ui/Skeleton';
import { useToast } from '@/components/ui/Toast';
import {
  useAdminCourses,
  useAdminCourseMutations,
} from '@/hooks/use-admin-courses';
import { getApiError } from '@/lib/api-error';
import type { AdminCourseListItem, CourseStatus } from '@/types';

const PAGE_SIZE = 10;

const STATUS_STYLES: Record<CourseStatus, string> = {
  DRAFT: 'bg-amber-100 text-amber-700',
  COMING_SOON: 'bg-blue-100 text-blue-700',
  PUBLISHED: 'bg-emerald-100 text-emerald-700',
  ARCHIVED: 'bg-slate-100 text-slate-600',
};

export default function AdminCourses() {
  const [searchParams, setSearchParams] = useSearchParams();
  const toast = useToast();
  const mutations = useAdminCourseMutations();

  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [formOpen, setFormOpen] = useState(false);
  const [view, setView] = useState<'courses' | 'bundles'>('courses');
  const [editing, setEditing] = useState<AdminCourseListItem | null>(null);
  const [confirmTarget, setConfirmTarget] = useState<{
    course: AdminCourseListItem;
    kind: 'delete' | 'archive';
  } | null>(null);

  useEffect(() => {
    if (searchParams.get('action') === 'new') {
      setEditing(null);
      setFormOpen(true);
      searchParams.delete('action');
      setSearchParams(searchParams, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  useEffect(() => {
    setPage(1);
  }, [search, status]);

  const courses = useAdminCourses({
    page,
    pageSize: PAGE_SIZE,
    search: search.trim() || undefined,
    status: (status || undefined) as CourseStatus | undefined,
  });

  const meta = courses.data?.meta;
  const pageCount = meta?.pageCount ?? 0;

  const handlePublish = (course: AdminCourseListItem) => {
    mutations.publishCourse.mutate(course.id, {
      onSuccess: () => toast.success(`Published "${course.title}"`),
      onError: (err) => toast.error(getApiError(err) || 'Failed to publish course'),
    });
  };

  const handleConfirmAction = () => {
    if (!confirmTarget) {
      return;
    }
    const { course, kind } = confirmTarget;

    if (kind === 'delete') {
      mutations.deleteCourse.mutate(course.id, {
        onSuccess: () => {
          toast.success(`Deleted "${course.title}"`);
          setConfirmTarget(null);
        },
        onError: (err) => toast.error(getApiError(err) || 'Failed to delete course'),
      });
    } else {
      mutations.archiveCourse.mutate(course.id, {
        onSuccess: () => {
          toast.success(`Archived "${course.title}"`);
          setConfirmTarget(null);
        },
        onError: (err) => toast.error(getApiError(err) || 'Failed to archive course'),
      });
    }
  };

  return (
    <div>
      <AdminPageHeader
        title="Course management"
        subtitle="Manage individual courses, pricing plans, and course bundles in one place."
        actions={
          view === 'courses' ? (
            <button
              type="button"
              onClick={() => {
                setEditing(null);
                setFormOpen(true);
              }}
              className="btn-primary px-4 py-2"
            >
              Add Course
            </button>
          ) : undefined
        }
      />

      <div className="mb-6 flex gap-2 border-b border-slate-200" role="tablist" aria-label="Course management sections">
        <button
          type="button"
          role="tab"
          aria-selected={view === 'courses'}
          onClick={() => setView('courses')}
          className={`border-b-2 px-4 py-2.5 text-sm font-semibold transition-colors ${view === 'courses' ? 'border-brand-600 text-brand-700' : 'border-transparent text-slate-500 hover:text-slate-800'}`}
        >
          Courses
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={view === 'bundles'}
          onClick={() => setView('bundles')}
          className={`border-b-2 px-4 py-2.5 text-sm font-semibold transition-colors ${view === 'bundles' ? 'border-brand-600 text-brand-700' : 'border-transparent text-slate-500 hover:text-slate-800'}`}
        >
          Course bundles
        </button>
      </div>

      {view === 'bundles' ? <CourseBundlesPanel /> : <>

      <div className="mb-6 grid gap-4 sm:grid-cols-2">
        <input
          type="text"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Search courses..."
          className="input-base"
        />
        <select
          value={status}
          onChange={(event) => setStatus(event.target.value)}
          className="input-base"
        >
          <option value="">All statuses</option>
          <option value="DRAFT">Draft</option>
          <option value="COMING_SOON">Coming Soon</option>
          <option value="PUBLISHED">Published</option>
          <option value="ARCHIVED">Archived</option>
        </select>
      </div>

      <div className="table-shell">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="table-head">
              <tr>
                <th className="px-5 py-3.5">
                  Course
                </th>
                <th className="px-5 py-3.5">
                  Category
                </th>
                <th className="px-5 py-3.5">
                  Trainer
                </th>
                <th className="px-5 py-3.5">
                  Status
                </th>
                <th className="px-5 py-3.5">
                  Enrollments
                </th>
                <th className="px-5 py-3 text-right font-medium text-slate-600">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody>
              {courses.isLoading &&
                Array.from({ length: 5 }).map((_, index) => (
                  <tr key={index}>
                    <td colSpan={6} className="px-5 py-4">
                      <Skeleton className="h-5 w-full" />
                    </td>
                  </tr>
                ))}

              {courses.isError && (
                <tr>
                  <td colSpan={6} className="px-5 py-10 text-center text-slate-500">
                    <p className="font-medium text-red-600">Failed to load courses.</p>
                    <p className="mt-1 text-xs text-slate-500">
                      {courses.error ? getApiError(courses.error) || 'An unexpected error occurred.' : ''}
                    </p>
                    <button
                      type="button"
                      onClick={() => courses.refetch()}
                      className="mt-3 inline-flex items-center rounded-md bg-white px-3 py-1.5 text-xs font-semibold text-slate-900 shadow-sm ring-1 ring-inset ring-slate-300 hover:bg-slate-50"
                    >
                      Retry
                    </button>
                  </td>
                </tr>
              )}

              {!courses.isLoading &&
                !courses.isError &&
                courses.data &&
                courses.data.data.length === 0 && (
                  <tr>
                    <td colSpan={6} className="px-5 py-10 text-center text-slate-500">
                      No courses found.
                    </td>
                  </tr>
                )}

              {!courses.isLoading &&
                courses.data?.data.map((course) => (
                  <tr key={course.id} className="table-row">
                    <td className="max-w-xs px-5 py-4">
                      <p className="truncate font-medium text-slate-900">
                        {course.title}
                      </p>
                      <p className="truncate text-xs text-slate-500">
                        /courses/{course.slug}
                      </p>
                    </td>
                    <td className="px-5 py-4 text-slate-600">
                      {course.category?.name ?? '—'}
                    </td>
                    <td className="px-5 py-4 text-slate-600">
                      {course.trainer?.name ?? '—'}
                    </td>
                    <td className="px-5 py-4">
                      <span
                        className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${STATUS_STYLES[course.status]}`}
                      >
                        {course.status}
                      </span>
                    </td>
                    <td className="px-5 py-4 text-slate-600">
                      {course._count?.enrollments ?? 0}
                    </td>
                    <td className="px-5 py-4">
                      <div className="flex items-center justify-end gap-2">
                        {course.status !== 'PUBLISHED' && (
                          <button
                            type="button"
                            onClick={() => handlePublish(course)}
                            className="text-xs font-medium text-emerald-600 hover:underline"
                          >
                            Publish
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setEditing(course);
                            setFormOpen(true);
                          }}
                          className="text-xs font-medium text-brand-600 hover:underline"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setConfirmTarget({ course, kind: 'archive' })
                          }
                          className="text-xs font-medium text-amber-600 hover:underline"
                        >
                          Archive
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setConfirmTarget({ course, kind: 'delete' })
                          }
                          className="text-xs font-medium text-red-600 hover:underline"
                        >
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      </div>

      {pageCount > 1 && (
        <div className="mt-6 flex items-center justify-center gap-2">
          <button
            type="button"
            onClick={() => setPage((prev) => Math.max(1, prev - 1))}
            disabled={page <= 1}
            className="btn-secondary px-3 py-1.5 text-xs"
          >
            Prev
          </button>
          <span className="text-sm text-slate-600">
            Page {page} of {pageCount}
          </span>
          <button
            type="button"
            onClick={() => setPage((prev) => Math.min(pageCount, prev + 1))}
            disabled={page >= pageCount}
            className="btn-secondary px-3 py-1.5 text-xs"
          >
            Next
          </button>
        </div>
      )}

      {formOpen && (
        <CourseFormModal
          open={formOpen}
          onClose={() => {
            setFormOpen(false);
            setEditing(null);
          }}
          course={editing}
        />
      )}

      <ConfirmDialog
        open={confirmTarget !== null}
        onClose={() => setConfirmTarget(null)}
        onConfirm={handleConfirmAction}
        title={confirmTarget?.kind === 'delete' ? 'Delete Course' : 'Archive Course'}
        message={
          confirmTarget?.kind === 'delete'
            ? `Are you sure you want to delete "${confirmTarget?.course.title}"? This cannot be undone.`
            : `Archive "${confirmTarget?.course.title}"? It will be hidden from the public site.`
        }
        confirmLabel={confirmTarget?.kind === 'delete' ? 'Delete' : 'Archive'}
        isPending={mutations.deleteCourse.isPending}
      />
      </>}
    </div>
  );
}
