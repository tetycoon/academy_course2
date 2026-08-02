import { useEffect, useState } from 'react';
import { Modal } from '@/components/ui/Modal';
import { useToast } from '@/components/ui/Toast';
import { useAdminCourseMutations } from '@/hooks/use-admin-courses';
import { useAdminTrainers } from '@/hooks/use-admin-trainers';
import { useCategories } from '@/hooks/use-categories';
import type { AdminCourseListItem, CreateCourseInput } from '@/types';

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
  const [form, setForm] = useState<FormState>(() => toForm(course));

  useEffect(() => {
    if (open) {
      setForm(toForm(course));
    }
  }, [open, course]);

  const isPending =
    mutations.createCourse.isPending || mutations.updateCourse.isPending;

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

        <div className="flex justify-end gap-3 border-t border-slate-100 pt-4">
          <button
            type="button"
            onClick={onClose}
            disabled={isPending}
            className="btn border border-slate-300 px-4 py-2 text-sm text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={isPending}
            className="btn bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700 disabled:opacity-50"
          >
            {isPending ? 'Saving…' : course ? 'Save Changes' : 'Create Course'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
