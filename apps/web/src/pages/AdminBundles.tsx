import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { BundleFormModal } from '@/components/admin/bundles/BundleFormModal';
import { ConfirmDialog } from '@/components/admin/ConfirmDialog';
import { Skeleton } from '@/components/ui/Skeleton';
import { useToast } from '@/components/ui/Toast';
import { useAdminBundleMutations, useAdminBundles } from '@/hooks/use-admin-bundles';
import type { AdminBundleListItem, CourseStatus } from '@/types';

const PAGE_SIZE = 10;

const STATUS_STYLES: Record<CourseStatus, string> = {
  DRAFT: 'bg-amber-100 text-amber-700',
  COMING_SOON: 'bg-blue-100 text-blue-700',
  PUBLISHED: 'bg-emerald-100 text-emerald-700',
  ARCHIVED: 'bg-slate-100 text-slate-600',
};

/** Bundle management rendered inside the Courses admin workspace. */
export function CourseBundlesPanel() {
  const [searchParams, setSearchParams] = useSearchParams();
  const toast = useToast();
  const mutations = useAdminBundleMutations();

  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<AdminBundleListItem | null>(null);
  const [confirmTarget, setConfirmTarget] = useState<{
    bundle: AdminBundleListItem;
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

  const bundles = useAdminBundles({
    page,
    pageSize: PAGE_SIZE,
    search: search.trim() || undefined,
    status: (status || undefined) as CourseStatus | undefined,
  });

  const meta = bundles.data?.meta;
  const pageCount = meta?.pageCount ?? 0;

  const handlePublish = (bundle: AdminBundleListItem) => {
    mutations.publishBundle.mutate(bundle.id, {
      onSuccess: () => toast.success(`Published "${bundle.name}"`),
      onError: () => toast.error('Failed to publish bundle'),
    });
  };

  const handleConfirmAction = () => {
    if (!confirmTarget) {
      return;
    }
    const { bundle, kind } = confirmTarget;

    if (kind === 'delete') {
      mutations.deleteBundle.mutate(bundle.id, {
        onSuccess: () => {
          toast.success(`Deleted "${bundle.name}"`);
          setConfirmTarget(null);
        },
        onError: () => toast.error('Failed to delete bundle'),
      });
    } else {
      mutations.archiveBundle.mutate(bundle.id, {
        onSuccess: () => {
          toast.success(`Archived "${bundle.name}"`);
          setConfirmTarget(null);
        },
        onError: () => toast.error('Failed to archive bundle'),
      });
    }
  };

  return (
    <section aria-label="Course bundles">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-slate-900">Course bundles</h2>
          <p className="mt-1 text-sm text-slate-600">
            Select existing courses, choose the plan granted for each, and set one separate bundle price.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setEditing(null);
            setFormOpen(true);
          }}
          className="btn-primary px-4 py-2"
        >
          Create course bundle
        </button>
      </div>

      <div className="mb-6 grid gap-4 sm:grid-cols-2">
        <input
          type="text"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Search bundles..."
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

      <div className="table-shell">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="table-head">
              <tr>
                <th className="px-5 py-3.5">Bundle</th>
                <th className="px-5 py-3.5">Courses</th>
                <th className="px-5 py-3.5">Price</th>
                <th className="px-5 py-3.5">Status</th>
                <th className="px-5 py-3.5">Sales</th>
                <th className="px-5 py-3 text-right font-medium text-slate-600">Actions</th>
              </tr>
            </thead>
            <tbody>
              {bundles.isLoading &&
                Array.from({ length: 5 }).map((_, index) => (
                  <tr key={index}>
                    <td colSpan={6} className="px-5 py-4">
                      <Skeleton className="h-5 w-full" />
                    </td>
                  </tr>
                ))}

              {bundles.isError && (
                <tr>
                  <td colSpan={6} className="px-5 py-10 text-center text-slate-500">
                    Failed to load bundles.
                  </td>
                </tr>
              )}

              {!bundles.isLoading &&
                !bundles.isError &&
                bundles.data &&
                bundles.data.data.length === 0 && (
                  <tr>
                    <td colSpan={6} className="px-5 py-10 text-center text-slate-500">
                      No bundles found.
                    </td>
                  </tr>
                )}

              {!bundles.isLoading &&
                bundles.data?.data.map((bundle) => (
                  <tr key={bundle.id} className="table-row">
                    <td className="max-w-xs px-5 py-4">
                      <p className="truncate font-medium text-slate-900">{bundle.name}</p>
                      <p className="truncate text-xs text-slate-500">/bundles/{bundle.slug}</p>
                    </td>
                    <td className="px-5 py-4 text-slate-600">{bundle.items.length}</td>
                    <td className="px-5 py-4 text-slate-900">
                      ₹{Number(bundle.offerPrice).toLocaleString('en-IN')}
                      <span className="text-xs text-slate-400 line-through">
                        {' '}
                        ₹{Number(bundle.originalPrice).toLocaleString('en-IN')}
                      </span>
                    </td>
                    <td className="px-5 py-4">
                      <span
                        className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${STATUS_STYLES[bundle.status]}`}
                      >
                        {bundle.status}
                      </span>
                    </td>
                    <td className="px-5 py-4 text-slate-600">{bundle._count?.payments ?? 0}</td>
                    <td className="px-5 py-4">
                      <div className="flex items-center justify-end gap-2">
                        {bundle.status !== 'PUBLISHED' && (
                          <button
                            type="button"
                            onClick={() => handlePublish(bundle)}
                            className="text-xs font-medium text-emerald-600 hover:underline"
                          >
                            Publish
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setEditing(bundle);
                            setFormOpen(true);
                          }}
                          className="text-xs font-medium text-brand-600 hover:underline"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmTarget({ bundle, kind: 'archive' })}
                          className="text-xs font-medium text-amber-600 hover:underline"
                        >
                          Archive
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmTarget({ bundle, kind: 'delete' })}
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

      <BundleFormModal open={formOpen} onClose={() => setFormOpen(false)} bundle={editing} />

      <ConfirmDialog
        open={confirmTarget !== null}
        onClose={() => setConfirmTarget(null)}
        onConfirm={handleConfirmAction}
        title={confirmTarget?.kind === 'delete' ? 'Delete Bundle' : 'Archive Bundle'}
        message={
          confirmTarget?.kind === 'delete'
            ? `Are you sure you want to delete "${confirmTarget?.bundle.name}"? This cannot be undone.`
            : `Archive "${confirmTarget?.bundle.name}"? It will be hidden from the public site.`
        }
        confirmLabel={confirmTarget?.kind === 'delete' ? 'Delete' : 'Archive'}
        isPending={mutations.deleteBundle.isPending}
      />
    </section>
  );
}
