import { useState } from 'react';
import { Modal } from '@/components/ui/Modal';
import { Skeleton } from '@/components/ui/Skeleton';
import { Icon } from '@/components/ui/Icon';
import { ConfirmDialog } from '@/components/admin/ConfirmDialog';
import { useToast } from '@/components/ui/Toast';
import {
  useAdminQuizQuestions,
  useAdminQuestionMutations,
} from '@/hooks/use-admin-quizzes';
import { QuestionFormModal } from './QuestionFormModal';
import type { AdminQuiz, AdminQuizQuestion } from '@/types';

interface ManageQuestionsModalProps {
  open: boolean;
  onClose: () => void;
  quiz: AdminQuiz;
}

export function ManageQuestionsModal({
  open,
  onClose,
  quiz,
}: ManageQuestionsModalProps) {
  const toast = useToast();
  const { data: questions, isLoading, isError } = useAdminQuizQuestions(quiz.id);
  const { deleteQuestion } = useAdminQuestionMutations();

  const [questionFormOpen, setQuestionFormOpen] = useState(false);
  const [editingQuestion, setEditingQuestion] = useState<AdminQuizQuestion | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<AdminQuizQuestion | null>(null);

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteQuestion.mutateAsync({
        questionId: deleteTarget.id,
        quizId: quiz.id,
      });
      toast.success(`Question #${deleteTarget.questionNumber} deleted.`);
      setDeleteTarget(null);
    } catch {
      toast.error('Failed to delete question.');
    }
  };

  const nextQuestionNumber =
    questions && questions.length > 0
      ? Math.max(...questions.map((q) => q.questionNumber)) + 1
      : 1;

  return (
    <>
      <Modal
        open={open}
        onClose={onClose}
        title={`Manage Questions · Session ${quiz.sessionNumber}`}
        maxWidth="max-w-4xl"
        bodyClassName="max-h-[85vh] flex flex-col"
      >
        <div className="flex items-center justify-between gap-3 border-b border-slate-100 pb-3 mb-4">
          <div>
            <p className="font-semibold text-slate-900">{quiz.sessionTitle}</p>
            <p className="text-xs text-slate-500">
              {questions?.length ?? 0} questions · 1 mark per question · Strictly &gt; 75% to pass
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setEditingQuestion(null);
              setQuestionFormOpen(true);
            }}
            className="btn-primary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs"
          >
            + Add Question
          </button>
        </div>

        <div className="overflow-y-auto flex-1 pr-1">
          {isLoading && (
            <div className="space-y-3 py-4">
              <Skeleton className="h-16 w-full" />
              <Skeleton className="h-16 w-full" />
              <Skeleton className="h-16 w-full" />
            </div>
          )}

          {isError && (
            <p className="py-10 text-center text-sm text-red-500">
              Failed to load questions for this session quiz.
            </p>
          )}

          {!isLoading && !isError && questions && questions.length === 0 && (
            <div className="card-surface p-10 text-center">
              <p className="text-base font-semibold text-slate-900">No questions yet</p>
              <p className="mt-1 text-sm text-slate-500">
                Click &quot;Add Question&quot; above to add the first question to this session quiz.
              </p>
            </div>
          )}

          {!isLoading && questions && questions.length > 0 && (
            <div className="space-y-3">
              {questions.map((q) => (
                <div
                  key={q.id}
                  className="rounded-panel border border-slate-200/80 bg-white p-4 shadow-soft transition-all hover:border-slate-300"
                >
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex items-start gap-3 min-w-0">
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-soft bg-brand-50 text-xs font-bold text-brand-700">
                        #{q.questionNumber}
                      </span>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2 mb-1">
                          {q.moduleNumber && (
                            <span className="inline-flex items-center rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                              Module {q.moduleNumber}
                              {q.moduleTitle ? ` · ${q.moduleTitle}` : ''}
                            </span>
                          )}
                          {q.referenceTime && (
                            <span className="inline-flex items-center gap-1 text-[11px] text-slate-400">
                              <Icon name="video" size={11} />
                              {q.referenceTime}
                            </span>
                          )}
                        </div>
                        <p className="font-medium text-slate-900 text-sm">{q.questionText}</p>

                        <div className="mt-2.5 grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs">
                          {(['A', 'B', 'C', 'D'] as const).map((opt) => {
                            const isCorrect = q.correctOption.toUpperCase() === opt;
                            const optText = q[`option${opt}` as keyof AdminQuizQuestion] as string;
                            return (
                              <div
                                key={opt}
                                className={`flex items-center gap-2 rounded-soft px-2.5 py-1 ${
                                  isCorrect
                                    ? 'bg-emerald-50 text-emerald-800 font-semibold border border-emerald-200'
                                    : 'bg-slate-50 text-slate-600'
                                }`}
                              >
                                <span
                                  className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full text-[10px] font-bold ${
                                    isCorrect ? 'bg-emerald-600 text-white' : 'bg-slate-200 text-slate-600'
                                  }`}
                                >
                                  {opt}
                                </span>
                                <span className="truncate">{optText}</span>
                              </div>
                            );
                          })}
                        </div>

                        {q.explanation && (
                          <p className="mt-2 text-xs italic text-slate-500">
                            Explanation: {q.explanation}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingQuestion(q);
                          setQuestionFormOpen(true);
                        }}
                        className="btn-soft px-2.5 py-1 text-xs"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(q)}
                        className="text-xs font-medium text-red-600 hover:underline px-2 py-1"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="flex justify-end pt-3 border-t border-slate-100 mt-4">
          <button type="button" onClick={onClose} className="btn-secondary px-4 py-2">
            Close
          </button>
        </div>
      </Modal>

      {questionFormOpen && (
        <QuestionFormModal
          open={questionFormOpen}
          onClose={() => setQuestionFormOpen(false)}
          quiz={quiz}
          question={editingQuestion}
          suggestedQuestionNumber={nextQuestionNumber}
        />
      )}

      {deleteTarget && (
        <ConfirmDialog
          open={Boolean(deleteTarget)}
          title="Delete Question"
          message={`Are you sure you want to delete Question #${deleteTarget.questionNumber}?`}
          confirmLabel="Delete"
          isPending={deleteQuestion.isPending}
          onConfirm={handleDelete}
          onClose={() => setDeleteTarget(null)}
        />
      )}
    </>
  );
}
