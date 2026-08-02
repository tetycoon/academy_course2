import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { AdminPageHeader } from '@/components/admin/AdminPageHeader';
import { CourseFormModal } from '@/components/admin/courses/CourseFormModal';
import { ConfirmDialog } from '@/components/admin/ConfirmDialog';
import { Skeleton } from '@/components/ui/Skeleton';
import { useToast } from '@/components/ui/Toast';
import {
  useAdminCourses,
  useAdminCourseMutations,
} from '@/hooks/use-admin-courses';
import type { AdminCourseListItem, CourseStatus } from '@/types';

const PAGE_SIZE = 10;

const STATUS_STYLES: Record<CourseStatus, string> = {
  DRAFT: 'bg-amber-100 text-amber-700',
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
      onError: () => toast.error('Failed to publish course'),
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
        onError: () => toast.error('Failed to delete course'),
      });
    } else {
      mutations.archiveCourse.mutate(course.id, {
        onSuccess: () => {
          toast.success(`Archived "${course.title}"`);
          setConfirmTarget(null);
        },
        onError: () => toast.error('Failed to archive course'),
      });
    }
  };

  return (
    <div>
      <AdminPageHeader
        title="Courses"
        subtitle="Create, edit, publish and manage courses."
        actions={
          <button
            type="button"
            onClick={() => {
              setEditing(null);
              setFormOpen(true);
            }}
            className="btn bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700"
          >
            Add Course
          </button>
        }
      />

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
          <option value="PUBLISHED">Published</option>
          <option value="ARCHIVED">Archived</option>
        </select>
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-card">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50">
              <tr>
                <th className="px-5 py-3 font-medium text-slate-600">
                  Course
                </th>
                <th className="px-5 py-3 font-medium text-slate-600">
                  Category
                </th>
                <th className="px-5 py-3 font-medium text-slate-600">
                  Trainer
                </th>
                <th className="px-5 py-3 font-medium text-slate-600">
                  Status
                </th>
                <th className="px-5 py-3 font-medium text-slate-600">
                  Enrollments
                </th>
                <th className="px-5 py-3 text-right font-medium text-slate-600">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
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
                    Failed to load courses.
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
                  <tr key={course.id} className="hover:bg-slate-50">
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
            className="btn border border-slate-300 px-3 py-1.5 text-sm text-slate-700 hover:bg-slate-50 disabled:opacity-50"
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
            className="btn border border-slate-300 px-3 py-1.5 text-sm text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            Next
          </button>
        </div>
      )}

      <CourseFormModal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        course={editing}
      />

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
    </div>
  );
}
