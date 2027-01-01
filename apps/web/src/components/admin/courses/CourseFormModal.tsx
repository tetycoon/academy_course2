import { useEffect, useRef, useState } from 'react';
import { Modal } from '@/components/ui/Modal';
import { ConfirmDialog } from '@/components/admin/ConfirmDialog';
import { useToast } from '@/components/ui/Toast';
import { useAdminCourseMutations } from '@/hooks/use-admin-courses';
import { useAdminTrainers } from '@/hooks/use-admin-trainers';
import { useCategories } from '@/hooks/use-categories';
import { useAdminPlans, useAdminPlanMutations } from '@/hooks/use-admin-plans';
import { Price } from '@/components/ui/Price';
import { Icon } from '@/components/ui/Icon';
import { resolveMediaUrl } from '@/lib/format';
import { httpPost } from '@/lib/axios';
import { getApiError } from '@/lib/api-error';
import { FormErrorSummary } from '@/components/ui/FormErrorSummary';
import type {
  AdminCourseListItem,
  CoursePlan,
  CreateCourseInput,
  CreateCoursePlanInput,
} from '@/types';

interface CourseFormModalProps {
  open: boolean;
  onClose: () => void;
  course: AdminCourseListItem | null;
}

interface FormState {
  title: string;
  slug: string;
  description: string;
  banner: string;
  duration: string;
  isFree: boolean;
  status: 'DRAFT' | 'COMING_SOON' | 'PUBLISHED' | 'ARCHIVED';
  featuredOrder: string;
  categoryId: string;
  trainerId: string;
  benefits: string;
}

const EMPTY_FORM: FormState = {
  title: '',
  slug: '',
  description: '',
  banner: '',
  duration: '',
  isFree: false,
  status: 'DRAFT',
  featuredOrder: '',
  categoryId: '',
  trainerId: '',
  benefits: '',
};

interface PlanFormState {
  planName: string;
  price: string;
  /** Surcharge for customers outside India; blank or 0 means none. */
  conventionalFee: string;
  duration: string;
  validity: string;
  certAvailable: boolean;
  features: string;
}

const EMPTY_PLAN_FORM: PlanFormState = {
  planName: '',
  price: '',
  conventionalFee: '',
  duration: '',
  validity: '',
  certAvailable: true,
  features: '',
};

function toPlanForm(plan: CoursePlan | null): PlanFormState {
  if (!plan) {
    return EMPTY_PLAN_FORM;
  }
  return {
    planName: plan.planName,
    price: String(plan.price),
    conventionalFee:
      plan.conventionalFee != null && Number(plan.conventionalFee) > 0
        ? String(plan.conventionalFee)
        : '',
    duration: plan.duration ?? '',
    validity: plan.validity != null ? String(plan.validity) : '',
    certAvailable: plan.certAvailable,
    features: plan.features ? plan.features.join(', ') : '',
  };
}

function toForm(course: AdminCourseListItem | null): FormState {
  if (!course) {
    return EMPTY_FORM;
  }
  return {
    title: course.title,
    slug: course.slug,
    description: course.description ?? '',
    banner: course.banner ?? '',
    duration: course.duration ?? '',
    isFree: course.isFree,
    status: course.status,
    featuredOrder: course.featuredOrder != null ? String(course.featuredOrder) : '',
    categoryId: course.category?.id ?? '',
    trainerId: course.trainer?.id ?? '',
    benefits: '',
  };
}

export function CourseFormModal({
  open,
  onClose,
  course,
}: CourseFormModalProps) {
  const toast = useToast();
  const mutations = useAdminCourseMutations();
  const trainers = useAdminTrainers();
  const categories = useCategories();
  const plans = useAdminPlans(course?.id);
  const planMutations = useAdminPlanMutations();
  const [form, setForm] = useState<FormState>(() => toForm(course));
  const [editingPlan, setEditingPlan] = useState<CoursePlan | null>(null);
  const [planForm, setPlanForm] = useState<PlanFormState>(EMPTY_PLAN_FORM);
  const [deletePlanTarget, setDeletePlanTarget] = useState<CoursePlan | null>(null);
  const [courseError, setCourseError] = useState<unknown>(null);
  const [planError, setPlanError] = useState<unknown>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setForm(toForm(course));
      setEditingPlan(null);
      setPlanForm(EMPTY_PLAN_FORM);
      setCourseError(null);
      setPlanError(null);
      setUploadError(null);
    }
  }, [open, course]);

  const isPending = mutations.createCourse.isPending || mutations.updateCourse.isPending;
  const isPlanPending = planMutations.createPlan.isPending || planMutations.updatePlan.isPending;

  const update = <K extends keyof FormState>(key: K, value: FormState[K]) => {
    setCourseError(null);
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const handleImageFileSelect = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setUploadError(null);
    if (!file.type.match(/^image\/(jpeg|png|webp)$/i)) {
      setUploadError('Please select a JPG, PNG, or WEBP image.');
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setUploadError('Image size must be less than 5 MB.');
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }

    setUploading(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      const result = await httpPost<{ url: string }>('/uploads/image', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      update('banner', result.url);
    } catch {
      setUploadError('Upload failed. Please try again.');
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    setCourseError(null);

    const trimmedTitle = form.title.trim();
    const input: CreateCourseInput = {
      title: trimmedTitle,
      slug: form.slug.trim() || undefined,
      description: form.description.trim() || undefined,
      banner: form.banner.trim() || undefined,
      duration: form.duration.trim() || undefined,
      isFree: form.isFree,
      status: form.status,
      featuredOrder: form.featuredOrder.trim()
        ? Number(form.featuredOrder.trim())
        : null,
      categoryId: form.categoryId.trim() || null,
      trainerId: form.trainerId.trim() || null,
      benefits: form.benefits
        ? form.benefits
            .split(',')
            .map((benefit) => benefit.trim())
            .filter(Boolean)
        : undefined,
    };

    const onSuccess = () => {
      toast.success(course ? 'Course updated' : 'Course created');
      onClose();
    };
    const onError = (err: unknown) => {
      setCourseError(err);
      toast.error(getApiError(err) || 'Something went wrong. Please try again.');
    };

    if (course) {
      mutations.updateCourse.mutate(
        { id: course.id, input },
        { onSuccess, onError },
      );
    } else {
      mutations.createCourse.mutate(input, { onSuccess, onError });
    }
  };

  const updatePlanField = <K extends keyof PlanFormState>(key: K, value: PlanFormState[K]) => {
    setPlanError(null);
    setPlanForm((prev) => ({ ...prev, [key]: value }));
  };

  const startEditPlan = (plan: CoursePlan) => {
    setPlanError(null);
    setEditingPlan(plan);
    setPlanForm(toPlanForm(plan));
  };

  const cancelEditPlan = () => {
    setPlanError(null);
    setEditingPlan(null);
    setPlanForm(EMPTY_PLAN_FORM);
  };

  const submitPlan = () => {
    if (!course) return;
    setPlanError(null);

    if (!planForm.planName.trim() || !planForm.price.trim()) {
      const msg = 'Enter a plan name and price.';
      setPlanError(msg);
      toast.error(msg);
      return;
    }

    const input: CreateCoursePlanInput = {
      courseId: course.id,
      planName: planForm.planName.trim(),
      price: Number(planForm.price),
      // Blank means no surcharge at all — Indian customers are never charged it.
      conventionalFee: planForm.conventionalFee.trim()
        ? Number(planForm.conventionalFee)
        : 0,
      duration: planForm.duration.trim() || undefined,
      validity: planForm.validity.trim() ? Number(planForm.validity.trim()) : undefined,
      certAvailable: planForm.certAvailable,
      features: planForm.features
        ? planForm.features
            .split(',')
            .map((feature) => feature.trim())
            .filter(Boolean)
        : undefined,
    };

    const onSuccess = () => {
      toast.success(editingPlan ? 'Plan updated' : 'Plan added');
      cancelEditPlan();
    };
    const onError = (err: unknown) => {
      setPlanError(err);
      toast.error(getApiError(err) || 'Something went wrong. Please try again.');
    };

    if (editingPlan) {
      planMutations.updatePlan.mutate({ id: editingPlan.id, input }, { onSuccess, onError });
    } else {
      planMutations.createPlan.mutate(input, { onSuccess, onError });
    }
  };

  const confirmDeletePlan = () => {
    if (!deletePlanTarget) return;
    planMutations.deletePlan.mutate(deletePlanTarget.id, {
      onSuccess: () => {
        toast.success('Plan deleted');
        setDeletePlanTarget(null);
      },
      onError: (err: unknown) => toast.error(getApiError(err) || 'Failed to delete plan'),
    });
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={course ? 'Edit Course' : 'Add Course'}
      maxWidth="max-w-2xl"
      error={courseError}
      onClearError={() => setCourseError(null)}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="course-title" className="input-label">
            Title <span className="text-red-500">*</span>
          </label>
          <input
            id="course-title"
            required
            minLength={3}
            value={form.title}
            onChange={(event) => update('title', event.target.value)}
            className="input-base"
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="course-slug" className="input-label">
              Slug
            </label>
            <input
              id="course-slug"
              value={form.slug}
              onChange={(event) => update('slug', event.target.value)}
              placeholder="auto-generated if empty"
              className="input-base"
            />
          </div>
          <div>
            <label htmlFor="course-duration" className="input-label">
              Duration
            </label>
            <input
              id="course-duration"
              value={form.duration}
              onChange={(event) => update('duration', event.target.value)}
              placeholder="e.g. 12 weeks"
              className="input-base"
            />
          </div>
        </div>

        <div>
          <label htmlFor="course-description" className="input-label">
            Description
          </label>
          <textarea
            id="course-description"
            rows={3}
            value={form.description}
            onChange={(event) => update('description', event.target.value)}
            className="input-base"
          />
        </div>

        <div>
          <label className="input-label">Course Banner Image</label>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="hidden"
            onChange={handleImageFileSelect}
          />

          {uploadError && (
            <div className="mb-2 rounded-surface bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
              {uploadError}
            </div>
          )}

          {form.banner ? (
            <div className="space-y-3 rounded-surface border border-slate-200/80 bg-slate-50/70 p-4">
              <div className="flex items-center justify-between gap-4 border-b border-slate-200/60 pb-3">
                <div className="flex items-center gap-3 min-w-0">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-panel bg-brand-100 text-brand-700">
                    <Icon name="palette" size={16} />
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-slate-800">
                      {form.banner.split('/').pop() || 'banner-image'}
                    </p>
                    <p className="text-[11px] text-slate-500">Image attached</p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={uploading || isPending}
                    className="btn-secondary px-2.5 py-1 text-xs"
                  >
                    Change Image
                  </button>
                  <button
                    type="button"
                    onClick={() => update('banner', '')}
                    disabled={uploading || isPending}
                    className="btn-ghost px-2.5 py-1 text-xs text-rose-600 hover:text-rose-700 hover:bg-rose-50"
                  >
                    Remove
                  </button>
                </div>
              </div>

              {/* Previews for Course Card (16:9), Course Detail (Hero/Banner), and Portal (16:10) */}
              <div className="space-y-2">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  Display Frame Previews
                </span>
                <div className="grid gap-3 sm:grid-cols-3">
                  <div className="overflow-hidden rounded-panel border border-slate-200 bg-white p-2">
                    <p className="mb-1 text-[11px] font-medium text-slate-600">Course Card (16:9)</p>
                    <div className="relative aspect-video w-full overflow-hidden rounded bg-slate-100">
                      <img
                        src={resolveMediaUrl(form.banner)}
                        alt="Card preview"
                        className="h-full w-full object-cover"
                      />
                    </div>
                  </div>

                  <div className="overflow-hidden rounded-panel border border-slate-200 bg-white p-2">
                    <p className="mb-1 text-[11px] font-medium text-slate-600">Detail Hero (21:9)</p>
                    <div className="relative aspect-[21/9] w-full overflow-hidden rounded bg-slate-100">
                      <img
                        src={resolveMediaUrl(form.banner)}
                        alt="Hero preview"
                        className="h-full w-full object-cover"
                      />
                    </div>
                  </div>

                  <div className="overflow-hidden rounded-panel border border-slate-200 bg-white p-2">
                    <p className="mb-1 text-[11px] font-medium text-slate-600">Portal Grid (16:10)</p>
                    <div className="relative aspect-[16/10] w-full overflow-hidden rounded bg-slate-100">
                      <img
                        src={resolveMediaUrl(form.banner)}
                        alt="Portal preview"
                        className="h-full w-full object-cover"
                      />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div
              onClick={() => !uploading && !isPending && fileInputRef.current?.click()}
              className={`flex flex-col items-center justify-center rounded-surface border-2 border-dashed p-6 text-center cursor-pointer transition-colors ${
                uploading
                  ? 'border-brand-300 bg-brand-50/20 cursor-wait'
                  : 'border-slate-200 bg-slate-50/50 hover:border-brand-400 hover:bg-brand-50/30'
              }`}
            >
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-brand-50 text-brand-600 mb-2">
                <Icon name="palette" size={20} />
              </div>
              <p className="text-xs font-semibold text-slate-800">
                {uploading ? 'Uploading image…' : 'Choose Course Banner Image'}
              </p>
              <p className="mt-1 text-[11px] text-slate-500">
                Supported formats: JPG, PNG, WEBP (Max 5 MB). Recommended: 1920×1080 (16:9).
              </p>
            </div>
          )}

          {/* Optional manual URL override / external image compatibility */}
          <div className="mt-2 flex items-center gap-2">
            <span className="text-[11px] text-slate-400">Or enter URL manually:</span>
            <input
              id="course-banner-manual"
              type="text"
              value={form.banner}
              onChange={(event) => update('banner', event.target.value)}
              placeholder="https://example.com/banner.jpg"
              className="input-base text-xs py-1 px-2.5 flex-1"
            />
          </div>
        </div>

        <div>
          <label htmlFor="course-benefits" className="input-label">
            Benefits (comma separated)
          </label>
          <input
            id="course-benefits"
            value={form.benefits}
            onChange={(event) => update('benefits', event.target.value)}
            placeholder="Certificate included, Lifetime access"
            className="input-base"
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="course-category" className="input-label">
              Category
            </label>
            <select
              id="course-category"
              value={form.categoryId}
              onChange={(event) => update('categoryId', event.target.value)}
              className="input-base"
            >
              <option value="">None</option>
              {categories.data?.data.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="course-trainer" className="input-label">
              Trainer
            </label>
            <select
              id="course-trainer"
              value={form.trainerId}
              onChange={(event) => update('trainerId', event.target.value)}
              className="input-base"
            >
              <option value="">None</option>
              {trainers.data?.data.map((trainer) => (
                <option key={trainer.id} value={trainer.id}>
                  {trainer.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label htmlFor="course-status" className="input-label">
              Status
            </label>
            <select
              id="course-status"
              value={form.status}
              onChange={(event) =>
                update('status', event.target.value as FormState['status'])
              }
              className="input-base"
            >
              <option value="DRAFT">Draft</option>
              <option value="COMING_SOON">Coming Soon</option>
              <option value="PUBLISHED">Published</option>
              <option value="ARCHIVED">Archived</option>
            </select>
          </div>
          <div>
            <label htmlFor="course-featured" className="input-label">
              Featured Order
            </label>
            <input
              id="course-featured"
              type="number"
              min={0}
              value={form.featuredOrder}
              onChange={(event) => update('featuredOrder', event.target.value)}
              placeholder="Optional"
              className="input-base"
            />
          </div>
          <div className="flex items-end">
            <label className="flex cursor-pointer items-center gap-2 pb-2 text-sm text-slate-700">
              <input
                type="checkbox"
                checked={form.isFree}
                onChange={(event) => update('isFree', event.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
              />
              Free course
            </label>
          </div>
        </div>

        <section className="rounded-surface border border-brand-100 bg-brand-50/40 p-4">
          <div className="mb-3">
            <h3 className="font-semibold text-slate-900">Pricing plans</h3>
            <p className="mt-1 text-xs text-slate-600">
              The plans customers choose from at checkout for this course.
            </p>
          </div>
          <FormErrorSummary error={planError} onDismiss={() => setPlanError(null)} className="mb-3" />
          {course ? (
            <div className="space-y-4">
              {plans.data && plans.data.length > 0 && (
                <ul className="space-y-2">
                  {plans.data.map((plan) => (
                    <li
                      key={plan.id}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-panel border border-slate-200/70 bg-white px-4 py-3"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-slate-900">
                          {plan.planName} · <Price value={plan.price} />
                        </p>
                        <p className="mt-0.5 text-xs text-slate-500">
                          {[
                            plan.duration,
                            plan.validity ? `${plan.validity} days validity` : null,
                            plan.certAvailable ? 'Certificate included' : 'No certificate',
                          ]
                            .filter(Boolean)
                            .join(' · ')}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-3">
                        <button
                          type="button"
                          onClick={() => startEditPlan(plan)}
                          className="text-xs font-medium text-brand-600 hover:underline"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeletePlanTarget(plan)}
                          className="text-xs font-medium text-red-600 hover:underline"
                        >
                          Delete
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}

              <div className="grid gap-3 sm:grid-cols-2">
                <input
                  value={planForm.planName}
                  onChange={(event) => updatePlanField('planName', event.target.value)}
                  placeholder="Plan name, e.g. Self-Paced"
                  className="input-base"
                />
                <input
                  type="number"
                  min={0}
                  value={planForm.price}
                  onChange={(event) => updatePlanField('price', event.target.value)}
                  placeholder="Course price (₹)"
                  className="input-base"
                />
                {/* Added only for customers outside India; the course price
                    itself stays the same everywhere. */}
                <input
                  type="number"
                  min={0}
                  value={planForm.conventionalFee}
                  onChange={(event) => updatePlanField('conventionalFee', event.target.value)}
                  placeholder="Convenience fee (₹) — outside India, optional"
                  className="input-base"
                />
                <input
                  value={planForm.duration}
                  onChange={(event) => updatePlanField('duration', event.target.value)}
                  placeholder="Duration, e.g. 6 months access"
                  className="input-base"
                />
                <input
                  type="number"
                  min={0}
                  value={planForm.validity}
                  onChange={(event) => updatePlanField('validity', event.target.value)}
                  placeholder="Validity in days (optional)"
                  className="input-base"
                />
                <input
                  value={planForm.features}
                  onChange={(event) => updatePlanField('features', event.target.value)}
                  placeholder="Features, comma separated"
                  className="input-base sm:col-span-2"
                />
              </div>

              <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-700">
                <input
                  type="checkbox"
                  checked={planForm.certAvailable}
                  onChange={(event) => updatePlanField('certAvailable', event.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
                />
                Certificate available
              </label>

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={submitPlan}
                  disabled={isPlanPending || !planForm.planName || !planForm.price}
                  className="btn-secondary px-4 py-2 text-sm"
                >
                  {isPlanPending ? 'Saving…' : editingPlan ? 'Save plan' : 'Add plan'}
                </button>
                {editingPlan && (
                  <button
                    type="button"
                    onClick={cancelEditPlan}
                    disabled={isPlanPending}
                    className="btn-ghost px-4 py-2 text-sm"
                  >
                    Cancel edit
                  </button>
                )}
              </div>
            </div>
          ) : (
            <p className="text-sm text-slate-600">Create the course first, then open Edit Course to add its pricing plans here.</p>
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
          <button
            type="submit"
            disabled={isPending}
            className="btn-primary px-5 py-2.5"
          >
            {isPending ? 'Saving…' : course ? 'Save Changes' : 'Create Course'}
          </button>
        </div>
      </form>

      <ConfirmDialog
        open={deletePlanTarget !== null}
        onClose={() => setDeletePlanTarget(null)}
        onConfirm={confirmDeletePlan}
        title="Delete Plan"
        message={`Delete the "${deletePlanTarget?.planName}" plan? This cannot be undone.`}
        isPending={planMutations.deletePlan.isPending}
      />
    </Modal>
  );
}
