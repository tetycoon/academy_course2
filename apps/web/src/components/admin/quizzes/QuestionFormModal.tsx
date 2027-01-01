import { useEffect, useState } from 'react';
import { Modal } from '@/components/ui/Modal';
import { useToast } from '@/components/ui/Toast';
import { useAdminQuestionMutations } from '@/hooks/use-admin-quizzes';
import { getApiError } from '@/lib/api-error';
import { FormErrorSummary } from '@/components/ui/FormErrorSummary';
import type { AdminQuiz, AdminQuizQuestion, CreateQuizQuestionInput } from '@/types';

interface QuestionFormModalProps {
  open: boolean;
  onClose: () => void;
  quiz: AdminQuiz;
  question: AdminQuizQuestion | null;
  suggestedQuestionNumber: number;
}

interface FormState {
  questionNumber: number;
  moduleNumber: string;
  moduleTitle: string;
  questionText: string;
  optionA: string;
  optionB: string;
  optionC: string;
  optionD: string;
  correctOption: 'A' | 'B' | 'C' | 'D';
  points: number;
  explanation: string;
  referenceTime: string;
}

const EMPTY_FORM: FormState = {
  questionNumber: 1,
  moduleNumber: '1',
  moduleTitle: '',
  questionText: '',
  optionA: '',
  optionB: '',
  optionC: '',
  optionD: '',
  correctOption: 'A',
  points: 1,
  explanation: '',
  referenceTime: '',
};

export function QuestionFormModal({
  open,
  onClose,
  quiz,
  question,
  suggestedQuestionNumber,
}: QuestionFormModalProps) {
  const toast = useToast();
  const { createQuestion, updateQuestion } = useAdminQuestionMutations();
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (question) {
      setForm({
        questionNumber: question.questionNumber,
        moduleNumber: question.moduleNumber ? String(question.moduleNumber) : '',
        moduleTitle: question.moduleTitle ?? '',
        questionText: question.questionText,
        optionA: question.optionA,
        optionB: question.optionB,
        optionC: question.optionC,
        optionD: question.optionD,
        correctOption: (question.correctOption as 'A' | 'B' | 'C' | 'D') || 'A',
        points: question.points ?? 1,
        explanation: question.explanation ?? '',
        referenceTime: question.referenceTime ?? '',
      });
    } else {
      setForm({
        ...EMPTY_FORM,
        questionNumber: suggestedQuestionNumber || 1,
      });
    }
    setErrorMessage(null);
  }, [question, suggestedQuestionNumber, open]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (
      !form.questionText.trim() ||
      !form.optionA.trim() ||
      !form.optionB.trim() ||
      !form.optionC.trim() ||
      !form.optionD.trim()
    ) {
      setErrorMessage('Question text and all four options (A, B, C, D) are required.');
      return;
    }

    try {
      const payload: CreateQuizQuestionInput = {
        quizId: quiz.id,
        sessionNumber: quiz.sessionNumber,
        sessionTitle: quiz.sessionTitle,
        moduleNumber: form.moduleNumber ? parseInt(form.moduleNumber, 10) : undefined,
        moduleTitle: form.moduleTitle.trim() || undefined,
        questionNumber: Number(form.questionNumber),
        questionText: form.questionText.trim(),
        optionA: form.optionA.trim(),
        optionB: form.optionB.trim(),
        optionC: form.optionC.trim(),
        optionD: form.optionD.trim(),
        correctOption: form.correctOption,
        points: Number(form.points) || 1,
        explanation: form.explanation.trim() || undefined,
        referenceTime: form.referenceTime.trim() || undefined,
        order: Number(form.questionNumber),
      };

      if (question) {
        await updateQuestion.mutateAsync({
          questionId: question.id,
          quizId: quiz.id,
          input: payload,
        });
        toast.success('Question updated successfully.');
      } else {
        await createQuestion.mutateAsync({
          quizId: quiz.id,
          input: payload,
        });
        toast.success('Question created successfully.');
      }
      onClose();
    } catch (err) {
      setErrorMessage(getApiError(err));
    }
  };

  const isSaving = createQuestion.isPending || updateQuestion.isPending;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={question ? `Edit Question #${question.questionNumber}` : 'Add Quiz Question'}
      maxWidth="max-w-2xl"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {errorMessage && <FormErrorSummary error={errorMessage} />}

        <div className="grid grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1">
              Question # *
            </label>
            <input
              type="number"
              min="1"
              required
              value={form.questionNumber}
              onChange={(e) => setForm((prev) => ({ ...prev, questionNumber: parseInt(e.target.value, 10) || 1 }))}
              className="input-text w-full"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1">
              Module #
            </label>
            <input
              type="number"
              min="1"
              placeholder="e.g. 1"
              value={form.moduleNumber}
              onChange={(e) => setForm((prev) => ({ ...prev, moduleNumber: e.target.value }))}
              className="input-text w-full"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1">
              Marks (Points)
            </label>
            <input
              type="number"
              min="1"
              value={form.points}
              onChange={(e) => setForm((prev) => ({ ...prev, points: parseInt(e.target.value, 10) || 1 }))}
              className="input-text w-full"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1">
            Module Title
          </label>
          <input
            type="text"
            placeholder="e.g. What is Claude AI and why use it?"
            value={form.moduleTitle}
            onChange={(e) => setForm((prev) => ({ ...prev, moduleTitle: e.target.value }))}
            className="input-text w-full"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1">
            Question Text *
          </label>
          <textarea
            rows={3}
            required
            placeholder="Enter question text..."
            value={form.questionText}
            onChange={(e) => setForm((prev) => ({ ...prev, questionText: e.target.value }))}
            className="input-text w-full resize-none"
          />
        </div>

        <div className="space-y-2.5 rounded-panel border border-slate-200 bg-slate-50/60 p-3.5">
          <p className="text-xs font-bold uppercase tracking-wider text-slate-700">
            Options & Correct Answer
          </p>

          {(['A', 'B', 'C', 'D'] as const).map((opt) => (
            <div key={opt} className="flex items-center gap-2.5">
              <label
                className={`flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-soft border text-xs font-bold transition-colors ${
                  form.correctOption === opt
                    ? 'border-emerald-500 bg-emerald-50 text-emerald-700'
                    : 'border-slate-300 bg-white text-slate-600 hover:border-slate-400'
                }`}
                title={`Mark option ${opt} as correct`}
              >
                <input
                  type="radio"
                  name="correctOption"
                  value={opt}
                  checked={form.correctOption === opt}
                  onChange={() => setForm((prev) => ({ ...prev, correctOption: opt }))}
                  className="sr-only"
                />
                {opt}
              </label>
              <input
                type="text"
                required
                placeholder={`Option ${opt} text...`}
                value={form[`option${opt}` as keyof FormState] as string}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, [`option${opt}`]: e.target.value }))
                }
                className="input-text flex-1"
              />
            </div>
          ))}

          <p className="text-[11px] text-slate-500">
            Click the letter badge (A, B, C, or D) to select the correct answer. Currently selected:{' '}
            <span className="font-bold text-emerald-600">Option {form.correctOption}</span>
          </p>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1">
              Recording Timestamp Reference
            </label>
            <input
              type="text"
              placeholder="e.g. 01:58 or 03:57–07:22"
              value={form.referenceTime}
              onChange={(e) => setForm((prev) => ({ ...prev, referenceTime: e.target.value }))}
              className="input-text w-full"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1">
              Explanation (Shown After Submission)
            </label>
            <input
              type="text"
              placeholder="e.g. The lesson introduces Claude as a conversational assistant."
              value={form.explanation}
              onChange={(e) => setForm((prev) => ({ ...prev, explanation: e.target.value }))}
              className="input-text w-full"
            />
          </div>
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
            {isSaving ? 'Saving…' : question ? 'Save Changes' : 'Create Question'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
