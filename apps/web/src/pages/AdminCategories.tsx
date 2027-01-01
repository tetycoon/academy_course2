import { useState } from 'react';
import { AdminPageHeader } from '@/components/admin/AdminPageHeader';
import { ConfirmDialog } from '@/components/admin/ConfirmDialog';
import { Modal } from '@/components/ui/Modal';
import { Skeleton } from '@/components/ui/Skeleton';
import { useToast } from '@/components/ui/Toast';
import {
  useAdminCategoryMutations,
  useCategories,
  type CreateCategoryInput,
} from '@/hooks/use-categories';
import { getApiError } from '@/lib/api-error';
import type { Category } from '@/types';

const emptyForm: CreateCategoryInput = {
  name: '',
  slug: '',
  description: '',
  icon: '',
};

export default function AdminCategories() {
  const categories = useCategories();
  const mutations = useAdminCategoryMutations();
  const toast = useToast();

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Category | null>(null);
  const [form, setForm] = useState<CreateCategoryInput>(emptyForm);
  const [deleteTarget, setDeleteTarget] = useState<Category | null>(null);
  const [error, setError] = useState<unknown>(null);

  const openCreate = () => {
    setEditing(null);
    setForm(emptyForm);
    setError(null);
    setFormOpen(true);
  };

  const openEdit = (category: Category) => {
    setEditing(category);
    setForm({
      name: category.name,
      slug: category.slug,
      description: category.description ?? '',
      icon: category.icon ?? '',
    });
    setError(null);
    setFormOpen(true);
  };

  const closeForm = () => {
    if (mutations.createCategory.isPending || mutations.updateCategory.isPending) {
      return;
    }
    setError(null);
    setFormOpen(false);
  };

  const updateField = (
    field: keyof CreateCategoryInput,
    value: string,
  ) => {
    setError(null);
    setForm((current) => ({
      ...current,
      [field]: value,
    }));
  };

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);

    const input: CreateCategoryInput = {
      name: form.name.trim(),
      slug: form.slug?.trim() || undefined,
      description: form.description?.trim() || undefined,
      icon: form.icon?.trim() || undefined,
    };

    if (!input.name) {
      const msg = 'Category name is required';
      setError(msg);
      toast.error(msg);
      return;
    }

    if (editing) {
      mutations.updateCategory.mutate(
        { id: editing.id, input },
        {
          onSuccess: () => {
            toast.success(`Updated "${input.name}"`);
            setFormOpen(false);
          },
          onError: (err: unknown) => {
            setError(err);
            toast.error(getApiError(err) || 'Failed to update category');
          },
        },
      );
    } else {
      mutations.createCategory.mutate(input, {
        onSuccess: () => {
          toast.success(`Created "${input.name}"`);
          setFormOpen(false);
        },
        onError: (err: unknown) => {
          setError(err);
          toast.error(getApiError(err) || 'Failed to create category. The name or slug may already exist.');
        },
      });
    }
  };

  const handleDelete = () => {
    if (!deleteTarget) {
      return;
    }

    mutations.deleteCategory.mutate(deleteTarget.id, {
      onSuccess: () => {
        toast.success(`Deleted "${deleteTarget.name}"`);
        setDeleteTarget(null);
      },
      onError: () => {
        toast.error(
          'Cannot delete this category. Make sure no courses are assigned to it.',
        );
      },
    });
  };

  const mutationPending =
    mutations.createCategory.isPending ||
    mutations.updateCategory.isPending;

  return (
    <div>
      <AdminPageHeader
        title="Category management"
        subtitle="Create and manage the categories used to organize your courses."
        actions={
          <button
            type="button"
            onClick={openCreate}
            className="btn-primary px-4 py-2"
          >
            Add Category
          </button>
        }
      />

      <div className="mb-6 rounded-panel border border-brand-100 bg-brand-50 px-5 py-4">
        <p className="text-sm font-semibold text-brand-900">
          Course categories
        </p>
        <p className="mt-1 text-sm text-brand-700">
          Categories created here will automatically appear in the category
          dropdown when creating or editing a course.
        </p>
      </div>

      <div className="table-shell">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="table-head">
              <tr>
                <th className="px-5 py-3.5">Category</th>
                <th className="px-5 py-3.5">Slug</th>
                <th className="px-5 py-3.5">Description</th>
                <th className="px-5 py-3.5">Courses</th>
                <th className="px-5 py-3.5 text-right">Actions</th>
              </tr>
            </thead>

            <tbody>
              {categories.isLoading &&
                Array.from({ length: 4 }).map((_, index) => (
                  <tr key={index}>
                    <td colSpan={5} className="px-5 py-4">
                      <Skeleton className="h-5 w-full" />
                    </td>
                  </tr>
                ))}

              {categories.isError && (
                <tr>
                  <td
                    colSpan={5}
                    className="px-5 py-10 text-center text-slate-500"
                  >
                    Failed to load categories.
                  </td>
                </tr>
              )}

              {!categories.isLoading &&
                !categories.isError &&
                categories.data?.data.length === 0 && (
                  <tr>
                    <td
                      colSpan={5}
                      className="px-5 py-10 text-center text-slate-500"
                    >
                      No categories found.
                    </td>
                  </tr>
                )}

              {!categories.isLoading &&
                !categories.isError &&
                categories.data?.data.map((category) => (
                  <tr key={category.id} className="table-row">
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-3">
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-soft bg-brand-50 text-lg">
                          {category.icon || '📁'}
                        </span>
                        <div className="min-w-0">
                          <p className="font-medium text-slate-900">
                            {category.name}
                          </p>
                        </div>
                      </div>
                    </td>

                    <td className="px-5 py-4 text-slate-600">
                      {category.slug}
                    </td>

                    <td className="max-w-md px-5 py-4 text-slate-600">
                      <p className="truncate">
                        {category.description || '—'}
                      </p>
                    </td>

                    <td className="px-5 py-4 text-slate-600">
                      {category._count?.courses ?? 0}
                    </td>

                    <td className="px-5 py-4">
                      <div className="flex items-center justify-end gap-3">
                        <button
                          type="button"
                          onClick={() => openEdit(category)}
                          className="text-xs font-medium text-brand-600 hover:underline"
                        >
                          Edit
                        </button>

                        <button
                          type="button"
                          onClick={() => setDeleteTarget(category)}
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

      <Modal
        open={formOpen}
        onClose={closeForm}
        title={editing ? 'Edit Category' : 'Add Category'}
        error={error}
        onClearError={() => setError(null)}
      >
        <form onSubmit={handleSubmit}>
          <div className="space-y-4">
            <div>
              <label
                htmlFor="category-name"
                className="mb-1.5 block text-sm font-medium text-slate-700"
              >
                Category Name
              </label>
              <input
                id="category-name"
                type="text"
                value={form.name}
                onChange={(event) => updateField('name', event.target.value)}
                placeholder="e.g. AI & Generative AI"
                className="input-base"
                required
                maxLength={100}
              />
            </div>

            <div>
              <label
                htmlFor="category-slug"
                className="mb-1.5 block text-sm font-medium text-slate-700"
              >
                Slug
              </label>
              <input
                id="category-slug"
                type="text"
                value={form.slug}
                onChange={(event) => updateField('slug', event.target.value)}
                placeholder="ai-generative-ai"
                className="input-base"
                maxLength={100}
              />
              <p className="mt-1 text-xs text-slate-500">
                Leave blank to let the server generate the slug.
              </p>
            </div>

            <div>
              <label
                htmlFor="category-icon"
                className="mb-1.5 block text-sm font-medium text-slate-700"
              >
                Icon
              </label>
              <input
                id="category-icon"
                type="text"
                value={form.icon}
                onChange={(event) => updateField('icon', event.target.value)}
                placeholder="🤖"
                className="input-base"
                maxLength={100}
              />
            </div>

            <div>
              <label
                htmlFor="category-description"
                className="mb-1.5 block text-sm font-medium text-slate-700"
              >
                Description
              </label>
              <textarea
                id="category-description"
                value={form.description}
                onChange={(event) =>
                  updateField('description', event.target.value)
                }
                placeholder="Describe the courses in this category..."
                className="input-base min-h-28 resize-y"
                maxLength={500}
              />
            </div>
          </div>

          <div className="mt-7 flex justify-end gap-3">
            <button
              type="button"
              onClick={closeForm}
              disabled={mutationPending}
              className="btn-secondary px-5 py-2.5"
            >
              Cancel
            </button>

            <button
              type="submit"
              disabled={mutationPending}
              className="btn-primary px-5 py-2.5"
            >
              {mutationPending
                ? 'Please wait…'
                : editing
                  ? 'Save Changes'
                  : 'Create Category'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => {
          if (!mutations.deleteCategory.isPending) {
            setDeleteTarget(null);
          }
        }}
        onConfirm={handleDelete}
        title="Delete category?"
        message={
          deleteTarget
            ? `Are you sure you want to delete "${deleteTarget.name}"? Categories with assigned courses cannot be deleted.`
            : ''
        }
        confirmLabel="Delete Category"
        isPending={mutations.deleteCategory.isPending}
      />
    </div>
  );
}
