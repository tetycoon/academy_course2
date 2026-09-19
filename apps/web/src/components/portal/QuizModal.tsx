import { useState } from 'react';
import { Modal } from '@/components/ui/Modal';
import { Skeleton } from '@/components/ui/Skeleton';
import { Icon } from '@/components/ui/Icon';
import { useToast } from '@/components/ui/Toast';
import { getApiError } from '@/lib/api-error';
import {
  usePortalQuizToTake,
  usePortalQuizAttempts,
  useSubmitQuizAttempt,
} from '@/hooks/use-portal-quizzes';
import type { QuizAttemptResult } from '@/types';

interface QuizModalProps {
  open: boolean;
  onClose: () => void;
  quizId: string;
  courseId: string;
}

type QuizPhase = 'intro' | 'taking' | 'result';

export function QuizModal({ open, onClose, quizId, courseId }: QuizModalProps) {
  const toast = useToast();
  const { data: quiz, isLoading, isError } = usePortalQuizToTake(open ? quizId : undefined);
  const { data: attempts } = usePortalQuizAttempts(open ? quizId : undefined);
  const submitAttempt = useSubmitQuizAttempt();

  const [phase, setPhase] = useState<QuizPhase>('intro');
  const [currentIdx, setCurrentIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [result, setResult] = useState<QuizAttemptResult | null>(null);
  const [confirmSubmit, setConfirmSubmit] = useState(false);

  const questions = quiz?.questions ?? [];
  const totalQuestions = questions.length;
  const currentQuestion = questions[currentIdx];

  const answeredCount = Object.keys(answers).length;
  const unansweredCount = totalQuestions - answeredCount;

  // Reset local state when closing
  const handleClose = () => {
    setPhase('intro');
    setCurrentIdx(0);
    setAnswers({});
    setResult(null);
    setConfirmSubmit(false);
    onClose();
  };

  const handleStart = () => {
    setPhase('taking');
    setCurrentIdx(0);
    setAnswers({});
    setResult(null);
  };

  const handleSelectOption = (questionId: string, option: string) => {
    setAnswers((prev) => ({ ...prev, [questionId]: option }));
  };

  const handleSubmit = async () => {
    if (!quiz) return;
    setConfirmSubmit(false);

    try {
      const submissionAnswers = questions.map((q) => ({
        questionId: q.id,
        selectedOption: answers[q.id] ?? null,
      }));

      const res = await submitAttempt.mutateAsync({
        quizId: quiz.id,
        courseId,
        input: { answers: submissionAnswers },
      });

      setResult(res);
      setPhase('result');
      if (res.passed) {
        toast.success(`Congratulations! You passed with ${res.percentage.toFixed(1)}%!`);
      } else {
        toast.error(`Score: ${res.percentage.toFixed(1)}%. Strictly > 75% required to pass.`);
      }
    } catch (err) {
      toast.error(getApiError(err));
    }
  };

  const minPassCount = Math.floor(totalQuestions * 0.75) + 1;

  return (
    <Modal
      open={open}
      onClose={handleClose}
      title={
        quiz
          ? `Session ${quiz.sessionNumber} Quiz: ${quiz.title}`
          : 'Course Quiz'
      }
      maxWidth="max-w-3xl"
      bodyClassName="max-h-[85vh] flex flex-col overflow-hidden"
    >
      {isLoading && (
        <div className="space-y-4 py-8">
          <Skeleton className="h-8 w-1/2" />
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-12 w-full" />
        </div>
      )}

      {isError && (
        <div className="py-12 text-center">
          <p className="text-sm text-red-600">Failed to load quiz content. Please try again.</p>
          <button type="button" onClick={handleClose} className="btn-secondary mt-4 px-4 py-2 text-sm">
            Close
          </button>
        </div>
      )}

      {!isLoading && !isError && quiz && (
        <div className="flex flex-col flex-1 overflow-hidden">
          {/* ================= PHASE: INTRO ================= */}
          {phase === 'intro' && (
            <div className="space-y-6 overflow-y-auto py-2 pr-1">
              <div className="rounded-panel border border-brand-100 bg-brand-50/50 p-4">
                <div className="flex items-center gap-2.5 text-brand-900 font-semibold">
                  <Icon name="academic" size={18} className="text-brand-600" />
                  <span>{quiz.sessionTitle}</span>
                </div>
                {quiz.description && (
                  <p className="mt-1 text-sm text-brand-800/80">{quiz.description}</p>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div className="rounded-panel border border-slate-200/80 bg-white p-3.5 text-center shadow-soft">
                  <span className="text-xs uppercase font-semibold tracking-wider text-slate-400">
                    Questions
                  </span>
                  <p className="mt-1 text-xl font-bold text-slate-900">{totalQuestions}</p>
                </div>
                <div className="rounded-panel border border-slate-200/80 bg-white p-3.5 text-center shadow-soft">
                  <span className="text-xs uppercase font-semibold tracking-wider text-slate-400">
                    Total Marks
                  </span>
                  <p className="mt-1 text-xl font-bold text-slate-900">{quiz.totalPoints}</p>
                </div>
                <div className="rounded-panel border border-slate-200/80 bg-white p-3.5 text-center shadow-soft">
                  <span className="text-xs uppercase font-semibold tracking-wider text-slate-400">
                    Passing Mark
                  </span>
                  <p className="mt-1 text-xl font-bold text-amber-600">
                    {minPassCount} / {totalQuestions}
                  </p>
                  <span className="text-[10px] text-slate-500">&gt; 75% required</span>
                </div>
                <div className="rounded-panel border border-slate-200/80 bg-white p-3.5 text-center shadow-soft">
                  <span className="text-xs uppercase font-semibold tracking-wider text-slate-400">
                    Previous Attempts
                  </span>
                  <p className="mt-1 text-xl font-bold text-slate-900">
                    {quiz.previousAttemptsCount}
                  </p>
                </div>
              </div>

              {/* Attempt History Section */}
              {attempts && attempts.length > 0 && (
                <div className="rounded-panel border border-slate-200/80 bg-white p-4 shadow-soft">
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-3">
                    Past Attempts
                  </h4>
                  <div className="space-y-2">
                    {attempts.map((att) => (
                      <div
                        key={att.id}
                        className="flex items-center justify-between rounded-md bg-slate-50 px-3.5 py-2 text-xs"
                      >
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-slate-700">
                            Attempt #{att.attemptNumber}
                          </span>
                          <span className="text-slate-400">
                            · {new Date(att.submittedAt).toLocaleDateString()}
                          </span>
                        </div>
                        <div className="flex items-center gap-3">
                          <span className="font-bold text-slate-800">
                            {att.score} / {att.totalPoints} ({att.percentage.toFixed(1)}%)
                          </span>
                          <span
                            className={`rounded-full px-2 py-0.5 font-semibold text-[10px] uppercase tracking-wide ${
                              att.passed
                                ? 'bg-emerald-100 text-emerald-700'
                                : 'bg-red-100 text-red-700'
                            }`}
                          >
                            {att.passed ? 'PASSED' : 'FAILED'}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="rounded-panel border border-amber-200 bg-amber-50/60 p-4 text-xs text-amber-900">
                <p className="font-bold">Instructions &amp; Requirements:</p>
                <ul className="mt-1.5 list-disc list-inside space-y-1 text-amber-800/90">
                  <li>Each question carries 1 point.</li>
                  <li>
                    Strict passing score: You must score <strong>strictly higher than 75%</strong> to pass (75.0% does not pass).
                  </li>
                  <li>You may retake this quiz as many times as needed to achieve a passing grade.</li>
                  <li>All required session quizzes must be passed to be eligible for your course certificate.</li>
                  <li>
                    {quiz.isRequiredForCompletion
                      ? 'Passing this quiz is required for course completion and your certificate.'
                      : 'This quiz is optional practice and will not block course completion or certificate eligibility.'}
                  </li>
                </ul>
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button type="button" onClick={handleClose} className="btn-secondary px-4 py-2 text-sm">
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleStart}
                  className="btn-primary inline-flex items-center gap-1.5 px-6 py-2.5 text-sm font-semibold"
                >
                  <Icon name="play" size={14} />
                  Start Quiz
                </button>
              </div>
            </div>
          )}

          {/* ================= PHASE: TAKING ================= */}
          {phase === 'taking' && currentQuestion && (
            <div className="flex flex-col flex-1 overflow-hidden space-y-4">
              {/* Question Navigation Pills */}
              <div className="flex items-center gap-1.5 overflow-x-auto pb-2 border-b border-slate-100 no-scrollbar">
                {questions.map((q, idx) => {
                  const isCurrent = idx === currentIdx;
                  const isAnswered = answers[q.id] !== undefined;
                  return (
                    <button
                      key={q.id}
                      type="button"
                      onClick={() => setCurrentIdx(idx)}
                      className={`h-7 w-7 shrink-0 rounded-md text-xs font-semibold transition-all ${
                        isCurrent
                          ? 'bg-brand-600 text-white ring-2 ring-brand-300 ring-offset-1'
                          : isAnswered
                            ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200'
                            : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                      }`}
                    >
                      {q.questionNumber}
                    </button>
                  );
                })}
              </div>

              {/* Question Area */}
              <div className="flex-1 overflow-y-auto space-y-5 pr-1">
                <div>
                  <div className="flex items-center justify-between text-xs text-slate-400 font-semibold mb-1">
                    <span>
                      QUESTION {currentIdx + 1} OF {totalQuestions}
                    </span>
                    {currentQuestion.moduleTitle && (
                      <span className="truncate max-w-xs text-brand-600">
                        {currentQuestion.moduleTitle}
                      </span>
                    )}
                  </div>
                  <h3 className="text-base font-semibold text-slate-900 leading-relaxed">
                    {currentQuestion.questionText}
                  </h3>
                </div>

                {/* Options A, B, C, D */}
                <div className="space-y-2.5">
                  {(['A', 'B', 'C', 'D'] as const).map((opt) => {
                    const optKey = `option${opt}` as 'optionA' | 'optionB' | 'optionC' | 'optionD';
                    const text = currentQuestion[optKey];
                    const isSelected = answers[currentQuestion.id] === opt;

                    return (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => handleSelectOption(currentQuestion.id, opt)}
                        className={`w-full text-left flex items-start gap-3.5 p-3.5 rounded-panel border transition-all ${
                          isSelected
                            ? 'border-brand-500 bg-brand-50/70 text-slate-900 shadow-soft ring-1 ring-brand-500'
                            : 'border-slate-200/80 bg-white text-slate-700 hover:border-brand-200 hover:bg-slate-50/60'
                        }`}
                      >
                        <span
                          className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold transition-colors ${
                            isSelected
                              ? 'bg-brand-600 text-white'
                              : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          {opt}
                        </span>
                        <span className="pt-0.5 text-sm leading-snug">{text}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Taking Footer */}
              <div className="border-t border-slate-100 pt-3.5 flex items-center justify-between">
                <div className="text-xs text-slate-500">
                  <span>
                    Answered <strong className="text-slate-900">{answeredCount}</strong> of{' '}
                    <strong>{totalQuestions}</strong>
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={currentIdx === 0}
                    onClick={() => setCurrentIdx((prev) => prev - 1)}
                    className="btn-secondary px-3 py-1.5 text-xs disabled:opacity-40"
                  >
                    Previous
                  </button>

                  {currentIdx < totalQuestions - 1 ? (
                    <button
                      type="button"
                      onClick={() => setCurrentIdx((prev) => prev + 1)}
                      className="btn-primary px-4 py-1.5 text-xs"
                    >
                      Next
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        if (unansweredCount > 0) {
                          setConfirmSubmit(true);
                        } else {
                          void handleSubmit();
                        }
                      }}
                      disabled={submitAttempt.isPending}
                      className="btn-primary px-5 py-1.5 text-xs bg-emerald-600 hover:bg-emerald-700"
                    >
                      {submitAttempt.isPending ? 'Submitting…' : 'Submit Quiz'}
                    </button>
                  )}
                </div>
              </div>

              {/* Confirm Submit Dialog if questions unanswered */}
              {confirmSubmit && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
                  <div className="w-full max-w-sm rounded-panel bg-white p-5 shadow-elevated">
                    <h4 className="text-base font-bold text-slate-900">Unanswered Questions</h4>
                    <p className="mt-2 text-sm text-slate-600">
                      You have <strong>{unansweredCount}</strong> unanswered question(s). Are you sure you want to submit your quiz now?
                    </p>
                    <div className="mt-5 flex justify-end gap-3">
                      <button
                        type="button"
                        onClick={() => setConfirmSubmit(false)}
                        className="btn-secondary px-3.5 py-1.5 text-xs"
                      >
                        Review Questions
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleSubmit()}
                        disabled={submitAttempt.isPending}
                        className="btn-primary px-4 py-1.5 text-xs bg-emerald-600 hover:bg-emerald-700"
                      >
                        {submitAttempt.isPending ? 'Submitting…' : 'Yes, Submit'}
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ================= PHASE: RESULT ================= */}
          {phase === 'result' && result && (
            <div className="flex flex-col flex-1 overflow-hidden space-y-4">
              {/* Score Banner */}
              <div
                className={`rounded-panel p-5 text-center ${
                  result.passed
                    ? 'border border-emerald-200 bg-emerald-50 text-emerald-900'
                    : 'border border-amber-200 bg-amber-50 text-amber-900'
                }`}
              >
                <div className="mx-auto mb-2 flex h-12 w-12 items-center justify-center rounded-full bg-white shadow-soft">
                  <Icon
                    name={result.passed ? 'check-circle' : 'x'}
                    size={28}
                    className={result.passed ? 'text-emerald-600' : 'text-amber-600'}
                  />
                </div>
                <h3 className="text-lg font-bold">
                  {result.passed ? 'Congratulations! You Passed!' : 'Quiz Not Passed'}
                </h3>
                <p className="mt-1 text-2xl font-black">
                  {result.score} / {result.totalPoints}{' '}
                  <span className="text-base font-medium">({result.percentage.toFixed(1)}%)</span>
                </p>
                <p className="mt-1 text-xs text-slate-600">
                  {result.passed
                    ? 'Great job! You have satisfied the passing requirement for this session.'
                    : 'A score strictly greater than 75% is required to pass. You can retake this quiz anytime.'}
                </p>
              </div>

              {/* Review Per Question */}
              <div className="flex-1 overflow-y-auto space-y-3 pr-1">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Question Review &amp; Explanations
                </h4>

                {result.results.map((r) => (
                  <div
                    key={r.questionId}
                    className={`rounded-panel border p-4 text-xs space-y-2 ${
                      r.isCorrect
                        ? 'border-emerald-200 bg-emerald-50/20'
                        : 'border-red-200 bg-red-50/20'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="font-semibold text-slate-900 text-sm">
                        #{r.questionNumber}: {r.questionText}
                      </p>
                      <span
                        className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${
                          r.isCorrect
                            ? 'bg-emerald-100 text-emerald-700'
                            : 'bg-red-100 text-red-700'
                        }`}
                      >
                        {r.isCorrect ? '+1 Mark' : '0 Marks'}
                      </span>
                    </div>

                    <div className="flex flex-wrap gap-4 text-slate-700">
                      <div>
                        <span className="text-slate-400">Your Answer: </span>
                        <strong className={r.isCorrect ? 'text-emerald-700' : 'text-red-600'}>
                          {r.selectedOption ? `Option ${r.selectedOption}` : 'Not answered'}
                        </strong>
                      </div>
                      {!r.isCorrect && (
                        <div>
                          <span className="text-slate-400">Correct Answer: </span>
                          <strong className="text-emerald-700">Option {r.correctOption}</strong>
                        </div>
                      )}
                    </div>

                    {r.explanation && (
                      <div className="mt-2 rounded bg-slate-50 p-2.5 text-slate-600 border border-slate-100">
                        <strong className="text-slate-800">Explanation: </strong>
                        {r.explanation}
                      </div>
                    )}

                    {r.referenceTime && (
                      <p className="text-[11px] text-brand-600 font-medium">
                        ⏱️ Video Reference: {r.referenceTime}
                      </p>
                    )}
                  </div>
                ))}
              </div>

              {/* Result Actions */}
              <div className="border-t border-slate-100 pt-3.5 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={handleStart}
                  className="btn-secondary px-4 py-2 text-xs font-semibold"
                >
                  Retake Quiz
                </button>
                <button
                  type="button"
                  onClick={handleClose}
                  className="btn-primary px-5 py-2 text-xs font-semibold"
                >
                  Done
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </Modal>
  );
}
