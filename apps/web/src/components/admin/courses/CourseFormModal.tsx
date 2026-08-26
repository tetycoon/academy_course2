import { useEffect, useState } from 'react';
import { Modal } from '@/components/ui/Modal';
import { ConfirmDialog } from '@/components/admin/ConfirmDialog';
import { useToast } from '@/components/ui/Toast';
import { useAdminCourseMutations } from '@/hooks/use-admin-courses';
import { useAdminTrainers } from '@/hooks/use-admin-trainers';
import { useCategories } from '@/hooks/use-categories';
import { useAdminVideoMutations } from '@/hooks/use-admin-videos';
import { useAdminPlans, useAdminPlanMutations } from '@/hooks/use-admin-plans';
import { FileUploadInput } from '@/components/admin/FileUploadInput';
import { Price } from '@/components/ui/Price';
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
  status: 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';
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
  duration: string;
  validity: string;
  certAvailable: boolean;
  features: string;
}

const EMPTY_PLAN_FORM: PlanFormState = {
  planName: '',
  price: '',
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
  const videoMutations = useAdminVideoMutations();
  const plans = useAdminPlans(course?.id);
  const planMutations = useAdminPlanMutations();
  const [form, setForm] = useState<FormState>(() => toForm(course));
  const [videoForm, setVideoForm] = useState({ title: '', videoUrl: '', duration: '', order: '' });
  const [editingPlan, setEditingPlan] = useState<CoursePlan | null>(null);
  const [planForm, setPlanForm] = useState<PlanFormState>(EMPTY_PLAN_FORM);
  const [deletePlanTarget, setDeletePlanTarget] = useState<CoursePlan | null>(null);

  useEffect(() => {
    if (open) {
      setForm(toForm(course));
      setEditingPlan(null);
      setPlanForm(EMPTY_PLAN_FORM);
    }
  }, [open, course]);

  const isPending =
    mutations.createCourse.isPending ||
    mutations.updateCourse.isPending ||
    videoMutations.createVideo.isPending;
  const isPlanPending = planMutations.createPlan.isPending || planMutations.updatePlan.isPending;

  const update = <K extends keyof FormState>(key: K, value: FormState[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();

    const input: CreateCourseInput = {
      title: form.title,
      slug: form.slug || undefined,
      description: form.description || undefined,
      banner: form.banner || undefined,
      duration: form.duration || undefined,
      isFree: form.isFree,
      status: form.status,
      featuredOrder: form.featuredOrder
        ? Number(form.featuredOrder)
        : null,
      categoryId: form.categoryId || null,
      trainerId: form.trainerId || null,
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
    const onError = () => {
      toast.error('Something went wrong. Please try again.');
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

  const addRecordedVideo = () => {
    if (!course) return;
    if (!videoForm.title.trim() || !videoForm.videoUrl.trim()) {
      toast.error('Enter both a lesson title and a video URL or upload a video file.');
      return;
    }
    videoMutations.createVideo.mutate(
      {
        courseId: course.id,
        title: videoForm.title,
        videoUrl: videoForm.videoUrl,
        duration: videoForm.duration || undefined,
        order: videoForm.order ? Number(videoForm.order) : undefined,
      },
      {
        onSuccess: () => {
          toast.success('Recorded video uploaded to this course');
          setVideoForm({ title: '', videoUrl: '', duration: '', order: '' });
        },
        onError: () => toast.error('Video upload failed. Please try again.'),
      },
    );
  };

  const updatePlanField = <K extends keyof PlanFormState>(key: K, value: PlanFormState[K]) => {
    setPlanForm((prev) => ({ ...prev, [key]: value }));
  };

  const startEditPlan = (plan: CoursePlan) => {
    setEditingPlan(plan);
    setPlanForm(toPlanForm(plan));
  };

  const cancelEditPlan = () => {
    setEditingPlan(null);
    setPlanForm(EMPTY_PLAN_FORM);
  };

  const submitPlan = () => {
    if (!course) return;
    if (!planForm.planName.trim() || !planForm.price.trim()) {
      toast.error('Enter a plan name and price.');
      return;
    }

    const input: CreateCoursePlanInput = {
      courseId: course.id,
      planName: planForm.planName,
      price: Number(planForm.price),
      duration: planForm.duration || undefined,
      validity: planForm.validity ? Number(planForm.validity) : undefined,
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
    const onError = () => toast.error('Something went wrong. Please try again.');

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
      onError: () => toast.error('Failed to delete plan'),
    });
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={course ? 'Edit Course' : 'Add Course'}
      maxWidth="max-w-2xl"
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
          <label htmlFor="course-banner" className="input-label">
            Banner URL
          </label>
          <input
            id="course-banner"
            value={form.banner}
            onChange={(event) => update('banner', event.target.value)}
            placeholder="https://example.com/banner.jpg"
            className="input-base"
          />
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
            <h3 className="font-semibold text-slate-900">Recorded course videos</h3>
            <p className="mt-1 text-xs text-slate-600">
              Uploaded lessons are completion-tracked. Students cannot skip forward and must finish every video before receiving a certificate.
            </p>
          </div>
          {course ? (
            <div className="space-y-3">
              <input
                value={videoForm.title}
                onChange={(event) => setVideoForm((prev) => ({ ...prev, title: event.target.value }))}
                placeholder="Lesson title (required)"
                className="input-base"
              />
              <FileUploadInput
                label="Video file or hosted URL"
                value={videoForm.videoUrl}
                onChange={(videoUrl) => setVideoForm((prev) => ({ ...prev, videoUrl }))}
                accept="video/mp4,video/webm,video/quicktime"
                kind="video"
              />
              <div className="grid gap-3 sm:grid-cols-2">
                <input
                  value={videoForm.duration}
                  onChange={(event) => setVideoForm((prev) => ({ ...prev, duration: event.target.value }))}
                  placeholder="Duration, e.g. 00:45:00"
                  className="input-base"
                />
                <input
                  type="number"
                  min={0}
                  value={videoForm.order}
                  onChange={(event) => setVideoForm((prev) => ({ ...prev, order: event.target.value }))}
                  placeholder="Lesson order"
                  className="input-base"
                />
              </div>
              <button type="button" onClick={addRecordedVideo} disabled={isPending || !videoForm.title || !videoForm.videoUrl} className="btn-secondary px-4 py-2 text-sm">
                {videoMutations.createVideo.isPending ? 'Adding video…' : 'Upload / Add recorded video'}
              </button>
            </div>
          ) : (
            <p className="text-sm text-slate-600">Create the course first, then open Edit Course to upload its recorded lessons here.</p>
          )}
        </section>

        <section className="rounded-surface border border-brand-100 bg-brand-50/40 p-4">
          <div className="mb-3">
            <h3 className="font-semibold text-slate-900">Pricing plans</h3>
            <p className="mt-1 text-xs text-slate-600">
              The plans customers choose from at checkout for this course.
            </p>
          </div>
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
                  placeholder="Price (₹)"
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
