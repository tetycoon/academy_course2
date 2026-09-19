import { useEffect, useState } from 'react';
import { Modal } from '@/components/ui/Modal';
import { useToast } from '@/components/ui/Toast';
import { useAdminQuizMutations } from '@/hooks/use-admin-quizzes';
import { getApiError } from '@/lib/api-error';
import { FormErrorSummary } from '@/components/ui/FormErrorSummary';
import type { AdminQuiz, CreateQuizInput } from '@/types';

interface QuizFormModalProps {
  open: boolean;
  onClose: () => void;
  courseId: string;
  quiz: AdminQuiz | null;
}

interface FormState {
  sessionNumber: number;
  sessionTitle: string;
  title: string;
  description: string;
  passingScore: number;
  timeLimitMinutes: string;
  isRequiredForCompletion: boolean;
  order: number;
}

const EMPTY_FORM: FormState = {
  sessionNumber: 1,
  sessionTitle: '',
  title: '',
  description: '',
  passingScore: 75,
  timeLimitMinutes: '',
  isRequiredForCompletion: true,
  order: 1,
};

export function QuizFormModal({ open, onClose, courseId, quiz }: QuizFormModalProps) {
  const toast = useToast();
  const { createQuiz, updateQuiz } = useAdminQuizMutations();
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (quiz) {
      setForm({
        sessionNumber: quiz.sessionNumber,
        sessionTitle: quiz.sessionTitle,
        title: quiz.title,
        description: quiz.description ?? '',
        passingScore: quiz.passingScore,
        timeLimitMinutes: quiz.timeLimitMinutes ? String(quiz.timeLimitMinutes) : '',
        isRequiredForCompletion: quiz.isRequiredForCompletion ?? true,
        order: quiz.order,
      });
    } else {
      setForm(EMPTY_FORM);
    }
    setErrorMessage(null);
  }, [quiz, open]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (!form.title.trim() || !form.sessionTitle.trim()) {
      setErrorMessage('Session title and quiz title are required.');
      return;
    }

    try {
      const payload: CreateQuizInput = {
        courseId,
        sessionNumber: Number(form.sessionNumber),
        sessionTitle: form.sessionTitle.trim(),
        title: form.title.trim(),
        description: form.description.trim() || undefined,
        passingScore: 75.0, // Fixed business rule: strictly > 75%
        timeLimitMinutes: form.timeLimitMinutes ? parseInt(form.timeLimitMinutes, 10) : undefined,
        isRequiredForCompletion: form.isRequiredForCompletion,
        order: Number(form.order) || Number(form.sessionNumber),
      };

      if (quiz) {
        await updateQuiz.mutateAsync({ id: quiz.id, input: payload });
        toast.success('Session quiz updated successfully.');
      } else {
        await createQuiz.mutateAsync(payload);
        toast.success('Session quiz created successfully.');
      }
      onClose();
    } catch (err) {
      setErrorMessage(getApiError(err));
    }
  };

  const isSaving = createQuiz.isPending || updateQuiz.isPending;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={quiz ? `Edit Session ${quiz.sessionNumber} Quiz` : 'Create Session Quiz'}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {errorMessage && <FormErrorSummary error={errorMessage} />}

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1">
              Session Number *
            </label>
            <input
              type="number"
              min="1"
              max="50"
              required
              value={form.sessionNumber}
              onChange={(e) => {
                const num = parseInt(e.target.value, 10) || 1;
                setForm((prev) => ({
                  ...prev,
                  sessionNumber: num,
                  order: num,
                  title: prev.title.startsWith('Session ') ? `Session ${num} Quiz` : prev.title,
                }));
              }}
              className="input-text w-full"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1">
              Display Order
            </label>
            <input
              type="number"
              min="0"
              value={form.order}
              onChange={(e) => setForm((prev) => ({ ...prev, order: parseInt(e.target.value, 10) || 0 }))}
              className="input-text w-full"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1">
            Session Title *
          </label>
          <input
            type="text"
            required
            placeholder="e.g. Introduction to Claude"
            value={form.sessionTitle}
            onChange={(e) => setForm((prev) => ({ ...prev, sessionTitle: e.target.value }))}
            className="input-text w-full"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1">
            Quiz Title *
          </label>
          <input
            type="text"
            required
            placeholder="e.g. Session 1 Quiz"
            value={form.title}
            onChange={(e) => setForm((prev) => ({ ...prev, title: e.target.value }))}
            className="input-text w-full"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1">
            Description (Optional)
          </label>
          <textarea
            rows={2}
            placeholder="Describe module coverage or instructions..."
            value={form.description}
            onChange={(e) => setForm((prev) => ({ ...prev, description: e.target.value }))}
            className="input-text w-full resize-none"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1">
              Passing Requirement
            </label>
            <div className="flex items-center h-10 px-3 rounded-soft border border-slate-200 bg-slate-50 text-sm font-semibold text-slate-700">
              Above 75% (&gt; 75%)
            </div>
            <p className="mt-1 text-[11px] text-slate-500">Fixed business rule for session completion</p>
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1">
              Time Limit (Min, Optional)
            </label>
            <input
              type="number"
              min="1"
              placeholder="No limit"
              value={form.timeLimitMinutes}
              onChange={(e) => setForm((prev) => ({ ...prev, timeLimitMinutes: e.target.value }))}
              className="input-text w-full"
            />
          </div>
        </div>

        <div className="rounded-panel border border-slate-200 bg-slate-50/50 p-3.5">
          <label className="flex items-start gap-3 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={form.isRequiredForCompletion}
              onChange={(e) => setForm((prev) => ({ ...prev, isRequiredForCompletion: e.target.checked }))}
              className="mt-0.5 h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
            />
            <div>
              <span className="text-xs font-semibold text-slate-800">
                Required for Course Completion &amp; Certificate
              </span>
              <p className="mt-0.5 text-[11px] text-slate-500">
                When enabled, students must strictly score &gt; 75% on this quiz to complete the course and unlock their certificate.
              </p>
            </div>
          </label>
        </div>

        <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
          <button
            type="button"
            onClick={onClose}
            disabled={isSaving}
            className="btn-secondary px-4 py-2"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={isSaving}
            className="btn-primary px-5 py-2"
          >
            {isSaving ? 'Saving…' : quiz ? 'Save Changes' : 'Create Quiz'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
