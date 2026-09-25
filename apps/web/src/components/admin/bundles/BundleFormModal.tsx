import { useEffect, useMemo, useState } from 'react';
import { Modal } from '@/components/ui/Modal';
import { useToast } from '@/components/ui/Toast';
import { useAdminBundleMutations } from '@/hooks/use-admin-bundles';
import { useAdminCourses } from '@/hooks/use-admin-courses';
import { useAdminPlans } from '@/hooks/use-admin-plans';
import { Icon } from '@/components/ui/Icon';
import { getApiError } from '@/lib/api-error';
import type {
  AdminBundleListItem,
  CourseStatus,
  CreateBundleInput,
} from '@/types';

interface BundleFormModalProps {
  open: boolean;
  onClose: () => void;
  bundle: AdminBundleListItem | null;
}

interface ItemState {
  courseId: string;
  planId: string;
}

interface FormState {
  name: string;
  slug: string;
  description: string;
  banner: string;
  offerPrice: string;
  validity: string;
  status: CourseStatus;
  features: string;
  items: ItemState[];
}

const EMPTY_FORM: FormState = {
  name: '',
  slug: '',
  description: '',
  banner: '',
  offerPrice: '',
  validity: '',
  status: 'DRAFT',
  features: '',
  items: [],
};

function toForm(bundle: AdminBundleListItem | null): FormState {
  if (!bundle) {
    return EMPTY_FORM;
  }
  return {
    name: bundle.name,
    slug: bundle.slug,
    description: bundle.description ?? '',
    banner: bundle.banner ?? '',
    offerPrice: String(bundle.offerPrice),
    validity: bundle.validity != null ? String(bundle.validity) : '',
    status: bundle.status,
    features: bundle.features ? bundle.features.join(', ') : '',
    items: bundle.items.map((item) => ({
      courseId: item.courseId,
      planId: item.planId,
    })),
  };
}

export function BundleFormModal({
  open,
  onClose,
  bundle,
}: BundleFormModalProps) {
  const toast = useToast();
  const mutations = useAdminBundleMutations();
  const coursesQuery = useAdminCourses({ page: 1, pageSize: 100, search: '' });
  const [form, setForm] = useState<FormState>(() => toForm(bundle));
  const [error, setError] = useState<unknown>(null);

  useEffect(() => {
    if (open) {
      setForm(toForm(bundle));
      setError(null);
    }
  }, [open, bundle]);

  const isPending = mutations.createBundle.isPending || mutations.updateBundle.isPending;

  const courseMap = useMemo(
    () => new Map((coursesQuery.data?.data ?? []).map((course) => [course.id, course])),
    [coursesQuery.data],
  );

  const availableCourses = useMemo(
    () =>
      (coursesQuery.data?.data ?? []).filter(
        (course) => !form.items.some((item) => item.courseId === course.id),
      ),
    [coursesQuery.data, form.items],
  );

  const update = <K extends keyof FormState>(key: K, value: FormState[K]) => {
    setError(null);
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const addCourse = (courseId: string) => {
    if (!courseId) return;
    if (form.items.some((item) => item.courseId === courseId)) return;
    setError(null);
    setForm((prev) => ({
      ...prev,
      items: [...prev.items, { courseId, planId: '' }],
    }));
  };

  const updateItem = (index: number, patch: Partial<ItemState>) => {
    setError(null);
    setForm((prev) => ({
      ...prev,
      items: prev.items.map((item, itemIndex) =>
        itemIndex === index ? { ...item, ...patch } : item,
      ),
    }));
  };

  const removeItem = (index: number) => {
    setError(null);
    setForm((prev) => ({
      ...prev,
      items: prev.items.filter((_, itemIndex) => itemIndex !== index),
    }));
  };

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);

    if (form.items.length === 0) {
      const msg = 'Add at least one course to the bundle.';
      setError(msg);
      toast.error(msg);
      return;
    }
    if (form.items.some((item) => !item.planId)) {
      const msg = 'Pick a plan for every course in the bundle.';
      setError(msg);
      toast.error(msg);
      return;
    }
    if (!form.offerPrice.trim() || Number(form.offerPrice) <= 0) {
      const msg = 'Enter a valid offer price.';
      setError(msg);
      toast.error(msg);
      return;
    }

    const input: CreateBundleInput = {
      name: form.name.trim(),
      slug: form.slug.trim() || undefined,
      description: form.description.trim() || undefined,
      banner: form.banner.trim() || undefined,
      offerPrice: Number(form.offerPrice),
      validity: form.validity ? Number(form.validity) : undefined,
      status: form.status,
      features: form.features
        ? form.features
            .split(',')
            .map((feature) => feature.trim())
            .filter(Boolean)
        : undefined,
      items: form.items.map((item, index) => ({
        courseId: item.courseId,
        planId: item.planId,
        order: index,
      })),
    };

    const onSuccess = () => {
      toast.success(bundle ? 'Bundle updated' : 'Bundle created');
      onClose();
    };
    const onError = (err: unknown) => {
      setError(err);
      toast.error(getApiError(err) || 'Something went wrong. Please try again.');
    };

    if (bundle) {
      mutations.updateBundle.mutate({ id: bundle.id, input }, { onSuccess, onError });
    } else {
      mutations.createBundle.mutate(input, { onSuccess, onError });
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={bundle ? 'Edit Bundle' : 'Add Bundle'}
      maxWidth="max-w-2xl"
      error={error}
      onClearError={() => setError(null)}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="bundle-name" className="input-label">
            Name <span className="text-red-500">*</span>
          </label>
          <input
            id="bundle-name"
            required
            minLength={3}
            value={form.name}
            onChange={(event) => update('name', event.target.value)}
            className="input-base"
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="bundle-slug" className="input-label">
              Slug
            </label>
            <input
              id="bundle-slug"
              value={form.slug}
              onChange={(event) => update('slug', event.target.value)}
              placeholder="auto-generated if empty"
              className="input-base"
            />
          </div>
          <div>
            <label htmlFor="bundle-offer-price" className="input-label">
              Offer price (₹) <span className="text-red-500">*</span>
            </label>
            <input
              id="bundle-offer-price"
              type="number"
              min={0}
              required
              value={form.offerPrice}
              onChange={(event) => update('offerPrice', event.target.value)}
              placeholder="e.g. 8999"
              className="input-base"
            />
          </div>
        </div>

        <div>
          <label htmlFor="bundle-description" className="input-label">
            Description
          </label>
          <textarea
            id="bundle-description"
            rows={3}
            value={form.description}
            onChange={(event) => update('description', event.target.value)}
            className="input-base"
          />
        </div>

        <div>
          <label htmlFor="bundle-banner" className="input-label">
            Banner URL
          </label>
          <input
            id="bundle-banner"
            value={form.banner}
            onChange={(event) => update('banner', event.target.value)}
            placeholder="https://example.com/banner.jpg"
            className="input-base"
          />
        </div>

        <div>
          <label htmlFor="bundle-features" className="input-label">
            Features (comma separated)
          </label>
          <input
            id="bundle-features"
            value={form.features}
            onChange={(event) => update('features', event.target.value)}
            placeholder="Lifetime access, Certificate included, Priority support"
            className="input-base"
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="bundle-validity" className="input-label">
              Validity (months)
            </label>
            <input
              id="bundle-validity"
              type="number"
              min={1}
              value={form.validity}
              onChange={(event) => update('validity', event.target.value)}
              placeholder="Optional"
              className="input-base"
            />
          </div>
          <div>
            <label htmlFor="bundle-status" className="input-label">
              Status
            </label>
            <select
              id="bundle-status"
              value={form.status}
              onChange={(event) => update('status', event.target.value as CourseStatus)}
              className="input-base"
            >
              <option value="DRAFT">Draft</option>
              <option value="COMING_SOON">Coming Soon</option>
              <option value="PUBLISHED">Published</option>
              <option value="ARCHIVED">Archived</option>
            </select>
          </div>
        </div>

        <section className="rounded-surface border border-brand-100 bg-brand-50/40 p-4">
          <div className="mb-3">
            <h3 className="font-semibold text-slate-900">Courses in this bundle</h3>
            <p className="mt-1 text-xs text-slate-600">
              Pick the courses and choose a plan for each. The combined plan value is shown as the
              original price.
            </p>
          </div>

          {form.items.length > 0 && (
            <ul className="space-y-2.5">
              {form.items.map((item, index) => (
                <BundleItemRow
                  key={item.courseId}
                  item={item}
                  courseTitle={courseMap.get(item.courseId)?.title ?? 'Unknown course'}
                  onPlanChange={(planId) => updateItem(index, { planId })}
                  onRemove={() => removeItem(index)}
                />
              ))}
            </ul>
          )}

          {availableCourses.length > 0 && (
            <select
              value=""
              onChange={(event) => {
                addCourse(event.target.value);
                event.target.value = '';
              }}
              className="input-base mt-3"
            >
              <option value="">+ Add a course…</option>
              {availableCourses.map((course) => (
                <option key={course.id} value={course.id}>
                  {course.title}
                </option>
              ))}
            </select>
          )}

          {coursesQuery.isLoading && (
            <p className="mt-3 text-xs text-slate-500">Loading courses…</p>
          )}
          {!coursesQuery.isLoading && availableCourses.length === 0 && form.items.length === 0 && (
            <p className="mt-3 text-xs text-slate-500">No courses available to bundle.</p>
          )}
        </section>

        <div className="flex justify-end gap-3 border-t border-slate-100 pt-4">
          <button
            type="button"
            onClick={onClose}
            disabled={isPending}
            className="btn-secondary px-5 py-2.5"
          >
            Cancel
          </button>
          <button type="submit" disabled={isPending} className="btn-primary px-5 py-2.5">
            {isPending ? 'Saving…' : bundle ? 'Save Changes' : 'Create Bundle'}
          </button>
        </div>
      </form>
    </Modal>
  );
}

function BundleItemRow({
  item,
  courseTitle,
  onPlanChange,
  onRemove,
}: {
  item: ItemState;
  courseTitle: string;
  onPlanChange: (planId: string) => void;
  onRemove: () => void;
}) {
  const plans = useAdminPlans(item.courseId);

  return (
    <li className="rounded-panel border border-slate-200/70 bg-white p-3">
      <div className="flex items-center gap-2">
        <span className="min-w-0 flex-1 truncate text-sm font-medium text-slate-900">
          {courseTitle}
        </span>
        <button
          type="button"
          onClick={onRemove}
          aria-label={`Remove ${courseTitle}`}
          className="shrink-0 text-slate-400 transition-colors hover:text-red-600"
        >
          <Icon name="x" size={16} />
        </button>
      </div>
      <div className="mt-2">
        <select
          value={item.planId}
          onChange={(event) => onPlanChange(event.target.value)}
          className="input-base py-2 text-sm"
        >
          <option value="">
            {plans.isLoading ? 'Loading plans…' : 'Select a plan'}
          </option>
          {(plans.data ?? []).map((plan) => (
            <option key={plan.id} value={plan.id}>
              {plan.planName} — ₹{Number(plan.price).toLocaleString('en-IN')}
            </option>
          ))}
        </select>
      </div>
    </li>
  );
}