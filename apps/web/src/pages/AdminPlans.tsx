import { useEffect, useState } from 'react';
import { AdminPageHeader } from '@/components/admin/AdminPageHeader';
import { Modal } from '@/components/ui/Modal';
import { ConfirmDialog } from '@/components/admin/ConfirmDialog';
import { Skeleton } from '@/components/ui/Skeleton';
import { useToast } from '@/components/ui/Toast';
import { useAdminCourses } from '@/hooks/use-admin-courses';
import { useAdminPlans, useAdminPlanMutations } from '@/hooks/use-admin-plans';
import { Price } from '@/components/ui/Price';
import type { CoursePlan, CreateCoursePlanInput } from '@/types';

interface PlanFormState {
  planName: string;
  price: string;
  duration: string;
  validity: string;
  certAvailable: boolean;
  features: string;
}

const EMPTY_FORM: PlanFormState = {
  planName: '',
  price: '',
  duration: '',
  validity: '',
  certAvailable: true,
  features: '',
};

function toForm(plan: CoursePlan | null): PlanFormState {
  if (!plan) {
    return EMPTY_FORM;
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

export default function AdminPlans() {
  const toast = useToast();
  const courses = useAdminCourses({ page: 1, pageSize: 100 });
  const [courseId, setCourseId] = useState('');
  const plans = useAdminPlans(courseId || undefined);
  const mutations = useAdminPlanMutations();

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<CoursePlan | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<CoursePlan | null>(null);
  const [form, setForm] = useState<PlanFormState>(EMPTY_FORM);

  useEffect(() => {
    if (formOpen) {
      setForm(toForm(editing));
    }
  }, [formOpen, editing]);

  const update = <K extends keyof PlanFormState>(
    key: K,
    value: PlanFormState[K],
  ) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();

    const input: CreateCoursePlanInput = {
      courseId,
      planName: form.planName,
      price: Number(form.price),
      duration: form.duration || undefined,
      validity: form.validity ? Number(form.validity) : undefined,
      certAvailable: form.certAvailable,
      features: form.features
        ? form.features
            .split(',')
            .map((feature) => feature.trim())
            .filter(Boolean)
        : undefined,
    };

    const onSuccess = () => {
      toast.success(editing ? 'Plan updated' : 'Plan created');
      setFormOpen(false);
    };
    const onError = () => {
      toast.error('Something went wrong. Please try again.');
    };

    if (editing) {
      mutations.updatePlan.mutate(
        { id: editing.id, input },
        { onSuccess, onError },
      );
    } else {
      mutations.createPlan.mutate(input, { onSuccess, onError });
    }
  };

  const handleDelete = () => {
    if (!deleteTarget) {
      return;
    }
    mutations.deletePlan.mutate(deleteTarget.id, {
      onSuccess: () => {
        toast.success('Plan deleted');
        setDeleteTarget(null);
      },
      onError: () => toast.error('Failed to delete plan'),
    });
  };

  return (
    <div>
      <AdminPageHeader
        title="Course Plans"
        subtitle="Manage the pricing plans available for each course."
        actions={
          <button
            type="button"
            disabled={!courseId}
            onClick={() => {
              setEditing(null);
              setFormOpen(true);
            }}
            className="btn bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            Add Plan
          </button>
        }
      />

      <div className="mb-6 max-w-md">
        <label htmlFor="plan-course" className="input-label">
          Select Course
        </label>
        <select
          id="plan-course"
          value={courseId}
          onChange={(event) => setCourseId(event.target.value)}
          className="input-base"
        >
          <option value="">Choose a course…</option>
          {courses.data?.data.map((course) => (
            <option key={course.id} value={course.id}>
              {course.title}
            </option>
          ))}
        </select>
      </div>

      {!courseId && (
        <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center shadow-card">
          <p className="text-slate-500">
            Select a course to view and manage its plans.
          </p>
        </div>
      )}

      {courseId && plans.isLoading && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 3 }).map((_, index) => (
            <Skeleton key={index} className="h-40 w-full" variant="rectangular" />
          ))}
        </div>
      )}

      {courseId && plans.isError && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-6 text-center">
          <p className="text-red-700">Failed to load plans.</p>
        </div>
      )}

      {courseId &&
        !plans.isLoading &&
        !plans.isError &&
        plans.data &&
        plans.data.length === 0 && (
          <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center shadow-card">
            <p className="text-slate-500">
              No plans yet. Click &quot;Add Plan&quot; to create one.
            </p>
          </div>
        )}

      {courseId && plans.data && plans.data.length > 0 && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {plans.data.map((plan) => (
            <div
              key={plan.id}
              className="flex flex-col rounded-2xl border border-slate-200 bg-white p-6 shadow-card"
            >
              <h3 className="font-semibold text-slate-900">{plan.planName}</h3>
              <p className="mt-1 text-2xl font-bold text-slate-900">
                <Price value={plan.price} />
              </p>
              <div className="mt-3 space-y-1 text-sm text-slate-600">
                {plan.duration && <p>{plan.duration}</p>}
                {plan.validity && <p>{plan.validity} days validity</p>}
                <p>
                  {plan.certAvailable ? 'Certificate included' : 'No certificate'}
                </p>
              </div>
              {plan.features && plan.features.length > 0 && (
                <ul className="mt-3 space-y-1 text-xs text-slate-500">
                  {plan.features.slice(0, 4).map((feature) => (
                    <li key={feature}>• {feature}</li>
                  ))}
                </ul>
              )}
              <div className="mt-auto flex justify-end gap-3 pt-4">
                <button
                  type="button"
                  onClick={() => {
                    setEditing(plan);
                    setFormOpen(true);
                  }}
                  className="text-sm font-medium text-brand-600 hover:underline"
                >
                  Edit
                </button>
                <button
                  type="button"
                  onClick={() => setDeleteTarget(plan)}
                  className="text-sm font-medium text-red-600 hover:underline"
                >
                  Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? 'Edit Plan' : 'Add Plan'}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="plan-name" className="input-label">
              Plan Name <span className="text-red-500">*</span>
            </label>
            <input
              id="plan-name"
              required
              minLength={2}
              value={form.planName}
              onChange={(event) => update('planName', event.target.value)}
              placeholder="e.g. Self-Paced"
              className="input-base"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="plan-price" className="input-label">
                Price (₹) <span className="text-red-500">*</span>
              </label>
              <input
                id="plan-price"
                type="number"
                required
                min={0}
                value={form.price}
                onChange={(event) => update('price', event.target.value)}
                className="input-base"
              />
            </div>
            <div>
              <label htmlFor="plan-validity" className="input-label">
                Validity (days)
              </label>
              <input
                id="plan-validity"
                type="number"
                min={0}
                value={form.validity}
                onChange={(event) => update('validity', event.target.value)}
                className="input-base"
              />
            </div>
          </div>

          <div>
            <label htmlFor="plan-duration" className="input-label">
              Duration
            </label>
            <input
              id="plan-duration"
              value={form.duration}
              onChange={(event) => update('duration', event.target.value)}
              placeholder="e.g. 6 months access"
              className="input-base"
            />
          </div>

          <div>
            <label htmlFor="plan-features" className="input-label">
              Features (comma separated)
            </label>
            <input
              id="plan-features"
              value={form.features}
              onChange={(event) => update('features', event.target.value)}
              placeholder="Recorded videos, Certificate"
              className="input-base"
            />
          </div>

          <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-700">
            <input
              type="checkbox"
              checked={form.certAvailable}
              onChange={(event) =>
                update('certAvailable', event.target.checked)
              }
              className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
            />
            Certificate available
          </label>

          <div className="flex justify-end gap-3 border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              disabled={mutations.createPlan.isPending}
              className="btn border border-slate-300 px-4 py-2 text-sm text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={mutations.createPlan.isPending}
              className="btn bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700 disabled:opacity-50"
            >
              {editing ? 'Save Changes' : 'Create Plan'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={deleteTarget !== null}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="Delete Plan"
        message={`Delete the "${deleteTarget?.planName}" plan? This cannot be undone.`}
        isPending={mutations.deletePlan.isPending}
      />
    </div>
  );
}
