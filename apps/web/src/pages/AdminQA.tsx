import { useState } from 'react';
import { AdminPageHeader } from '@/components/admin/AdminPageHeader';
import { ConfirmDialog } from '@/components/admin/ConfirmDialog';
import { Skeleton } from '@/components/ui/Skeleton';
import { Icon } from '@/components/ui/Icon';
import { useToast } from '@/components/ui/Toast';
import { formatDateTime } from '@/lib/format';
import {
  useAdminQuestions,
  useAdminAnswerQuestion,
  useAdminMarkBestAnswer,
  useAdminToggleFeatured,
  useAdminUpdateQuestionStatus,
  useAdminDeleteQuestion,
} from '@/hooks/use-admin-qa';
import { useAdminCourses } from '@/hooks/use-admin-courses';
import type { CourseQuestion, QuestionStatusType } from '@/types';

export default function AdminQA() {
  const toast = useToast();
  const [courseFilter, setCourseFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState<QuestionStatusType | ''>('');
  const [featuredFilter, setFeaturedFilter] = useState<boolean | ''>('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  const [expandedQuestionId, setExpandedQuestionId] = useState<string | null>(null);
  const [replyTextMap, setReplyTextMap] = useState<Record<string, string>>({});
  const [deleteTarget, setDeleteTarget] = useState<CourseQuestion | null>(null);

  const coursesQuery = useAdminCourses({ pageSize: 100 });
  const questionsQuery = useAdminQuestions({
    courseId: courseFilter || undefined,
    status: statusFilter || undefined,
    isFeatured: featuredFilter !== '' ? Boolean(featuredFilter) : undefined,
    search: search.trim() || undefined,
    page,
    pageSize: 20,
  });

  const answerMutation = useAdminAnswerQuestion();
  const markBestMutation = useAdminMarkBestAnswer();
  const toggleFeaturedMutation = useAdminToggleFeatured();
  const updateStatusMutation = useAdminUpdateQuestionStatus();
  const deleteMutation = useAdminDeleteQuestion();

  const questions = questionsQuery.data?.data ?? [];
  const meta = questionsQuery.data?.meta;

  const handlePostAnswer = (questionId: string) => {
    const text = (replyTextMap[questionId] ?? '').trim();
    if (!text) {
      toast.error('Please enter an answer before submitting.');
      return;
    }

    answerMutation.mutate(
      {
        questionId,
        input: { body: text },
      },
      {
        onSuccess: () => {
          toast.success('Answer posted successfully.');
          setReplyTextMap((prev) => ({ ...prev, [questionId]: '' }));
        },
        onError: () => toast.error('Failed to post answer.'),
      },
    );
  };

  const handleMarkBest = (questionId: string, answerId: string) => {
    markBestMutation.mutate(
      { questionId, answerId },
      {
        onSuccess: () => toast.success('Marked as Best Answer!'),
        onError: () => toast.error('Failed to mark best answer.'),
      },
    );
  };

  const handleToggleFeatured = (questionId: string) => {
    toggleFeaturedMutation.mutate(questionId, {
      onSuccess: () => toast.success('Updated featured status.'),
      onError: () => toast.error('Failed to update featured status.'),
    });
  };

  const handleStatusChange = (questionId: string, status: QuestionStatusType) => {
    updateStatusMutation.mutate(
      { questionId, status },
      {
        onSuccess: () => toast.success(`Question status updated to ${status}.`),
        onError: () => toast.error('Failed to update question status.'),
      },
    );
  };

  const handleDelete = () => {
    if (!deleteTarget) return;

    deleteMutation.mutate(deleteTarget.id, {
      onSuccess: () => {
        toast.success('Question deleted successfully.');
        setDeleteTarget(null);
      },
      onError: () => toast.error('Failed to delete question.'),
    });
  };

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Course Q&A"
        subtitle="Manage questions asked by students across all courses, provide verified answers, and highlight best solutions."
      />

      {/* Filter Bar */}
      <div className="card-surface p-4">
        <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-4">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">
              Search
            </label>
            <div className="relative">
              <input
                type="text"
                placeholder="Search title or body..."
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                className="w-full rounded-soft border border-slate-200 bg-white pl-8 pr-3 py-1.5 text-xs text-slate-900 focus:border-brand-500 focus:outline-none"
              />
              <Icon
                name="search"
                size={13}
                className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">
              Course
            </label>
            <select
              value={courseFilter}
              onChange={(e) => {
                setCourseFilter(e.target.value);
                setPage(1);
              }}
              className="w-full rounded-soft border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-900 focus:border-brand-500 focus:outline-none"
            >
              <option value="">All Courses</option>
              {coursesQuery.data?.data.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.title}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">
              Status
            </label>
            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value as QuestionStatusType | '');
                setPage(1);
              }}
              className="w-full rounded-soft border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-900 focus:border-brand-500 focus:outline-none"
            >
              <option value="">All Statuses</option>
              <option value="OPEN">Open (Unanswered)</option>
              <option value="ANSWERED">Answered</option>
              <option value="CLOSED">Closed</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">
              Featured
            </label>
            <select
              value={featuredFilter === '' ? '' : String(featuredFilter)}
              onChange={(e) => {
                setFeaturedFilter(
                  e.target.value === '' ? '' : e.target.value === 'true',
                );
                setPage(1);
              }}
              className="w-full rounded-soft border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-900 focus:border-brand-500 focus:outline-none"
            >
              <option value="">All</option>
              <option value="true">Featured Only</option>
              <option value="false">Non-Featured</option>
            </select>
          </div>
        </div>
      </div>

      {/* Questions List */}
      {questionsQuery.isLoading ? (
        <div className="space-y-4">
          <Skeleton className="h-36 w-full rounded-panel" variant="rectangular" />
          <Skeleton className="h-36 w-full rounded-panel" variant="rectangular" />
        </div>
      ) : questions.length === 0 ? (
        <div className="card-surface p-12 text-center text-slate-500">
          <Icon name="support" size={32} className="mx-auto text-slate-300 mb-3" />
          <p className="font-semibold text-slate-800">No questions found</p>
          <p className="text-xs text-slate-400 mt-1">
            Try adjusting your search query or filter selections.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {questions.map((q) => {
            const isExpanded = expandedQuestionId === q.id;
            const answersCount = q.answers?.length ?? q._count?.answers ?? 0;

            return (
              <div
                key={q.id}
                className={`panel p-5 transition-all ${
                  q.isFeatured ? 'border-amber-300 bg-amber-50/10' : ''
                }`}
              >
                {/* Question Header & Badges */}
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div className="space-y-1.5 min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      {q.course && (
                        <span className="rounded bg-brand-50 px-2 py-0.5 text-xs font-semibold text-brand-700">
                          {q.course.title}
                        </span>
                      )}
                      <span
                        className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                          q.status === 'ANSWERED'
                            ? 'bg-emerald-100 text-emerald-800'
                            : q.status === 'CLOSED'
                              ? 'bg-slate-100 text-slate-600'
                              : 'bg-blue-100 text-blue-800'
                        }`}
                      >
                        {q.status}
                      </span>
                      {q.isFeatured && (
                        <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-800">
                          ⭐ Featured
                        </span>
                      )}
                      {q.video && (
                        <span className="inline-flex items-center gap-1 rounded bg-slate-100 px-2 py-0.5 text-[11px] text-slate-600">
                          <Icon name="video" size={11} />
                          {q.video.title}
                        </span>
                      )}
                    </div>

                    <h3 className="text-base font-bold text-slate-900 pt-1">
                      {q.title}
                    </h3>
                  </div>

                  {/* Top Action Bar */}
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleToggleFeatured(q.id)}
                      disabled={toggleFeaturedMutation.isPending}
                      className={`btn-secondary p-1.5 text-xs ${
                        q.isFeatured ? 'text-amber-600 hover:text-amber-700' : 'text-slate-400'
                      }`}
                      title={q.isFeatured ? 'Remove featured' : 'Mark as featured'}
                    >
                      <Icon name="sparkles" size={14} />
                    </button>

                    <select
                      value={q.status}
                      onChange={(e) =>
                        handleStatusChange(q.id, e.target.value as QuestionStatusType)
                      }
                      className="rounded border border-slate-200 bg-white px-2 py-1 text-xs text-slate-700 font-medium focus:outline-none"
                    >
                      <option value="OPEN">OPEN</option>
                      <option value="ANSWERED">ANSWERED</option>
                      <option value="CLOSED">CLOSED</option>
                    </select>

                    <button
                      type="button"
                      onClick={() => setDeleteTarget(q)}
                      className="btn-secondary p-1.5 text-xs text-rose-500 hover:text-rose-700"
                      title="Delete question"
                    >
                      <Icon name="x" size={14} />
                    </button>
                  </div>
                </div>

                {/* Question Body */}
                <p className="mt-3 text-sm text-slate-700 whitespace-pre-line leading-relaxed">
                  {q.body}
                </p>

                {/* Author Info & Accordion Toggle */}
                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3 text-xs text-slate-500">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-slate-800">{q.customer.name}</span>
                    <span>({q.customer.email})</span>
                    <span>·</span>
                    <span>{formatDateTime(q.createdAt)}</span>
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      setExpandedQuestionId(isExpanded ? null : q.id)
                    }
                    className="inline-flex items-center gap-1.5 font-semibold text-brand-600 hover:text-brand-800 transition-colors"
                  >
                    <Icon
                      name="chevron-down"
                      size={14}
                      className={`transition-transform duration-200 ${isExpanded ? 'rotate-180' : ''}`}
                    />
                    {answersCount} {answersCount === 1 ? 'Answer' : 'Answers'}
                  </button>
                </div>

                {/* Expanded Answers & Reply */}
                {isExpanded && (
                  <div className="mt-4 rounded-soft border border-slate-200/80 bg-slate-50/50 p-4 space-y-4">
                    {answersCount > 0 ? (
                      <div className="space-y-3">
                        <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                          Answers ({answersCount})
                        </h4>
                        {q.answers.map((ans) => {
                          const isInstructor = Boolean(ans.adminId);
                          return (
                            <div
                              key={ans.id}
                              className={`rounded-soft p-3.5 text-xs sm:text-sm ${
                                ans.isBestAnswer
                                  ? 'border-2 border-emerald-400 bg-emerald-50/40 shadow-xs'
                                  : isInstructor
                                    ? 'border border-brand-200 bg-brand-50/40'
                                    : 'border border-slate-200 bg-white'
                              }`}
                            >
                              <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                                <div className="flex items-center gap-2 text-xs">
                                  <span className="font-semibold text-slate-900">
                                    {isInstructor
                                      ? ans.admin?.name || 'Instructor'
                                      : ans.customer?.name || 'Student'}
                                  </span>
                                  {isInstructor && (
                                    <span className="rounded bg-brand-100 px-1.5 py-0.5 text-[10px] font-bold text-brand-800">
                                      Instructor / Admin
                                    </span>
                                  )}
                                  {ans.isBestAnswer && (
                                    <span className="inline-flex items-center gap-1 rounded bg-emerald-600 px-1.5 py-0.5 text-[10px] font-bold text-white shadow-xs">
                                      ⭐ Best Answer
                                    </span>
                                  )}
                                </div>

                                <div className="flex items-center gap-2">
                                  <span className="text-[11px] text-slate-400">
                                    {formatDateTime(ans.createdAt)}
                                  </span>
                                  {!ans.isBestAnswer && (
                                    <button
                                      type="button"
                                      disabled={markBestMutation.isPending}
                                      onClick={() => handleMarkBest(q.id, ans.id)}
                                      className="text-xs font-medium text-emerald-700 hover:text-emerald-900 underline"
                                    >
                                      Mark as Best
                                    </button>
                                  )}
                                </div>
                              </div>
                              <p className="text-slate-700 whitespace-pre-line leading-relaxed text-xs sm:text-sm">
                                {ans.body}
                              </p>
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <p className="text-xs text-slate-500 italic">No answers yet.</p>
                    )}

                    {/* Admin Answer Box */}
                    <div className="pt-2 border-t border-slate-200 space-y-2">
                      <label className="block text-xs font-semibold text-slate-800">
                        Post an official instructor response
                      </label>
                      <textarea
                        rows={3}
                        placeholder="Write verified answer..."
                        value={replyTextMap[q.id] ?? ''}
                        onChange={(e) =>
                          setReplyTextMap((prev) => ({
                            ...prev,
                            [q.id]: e.target.value,
                          }))
                        }
                        className="w-full rounded-soft border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-brand-500 focus:outline-none"
                      />
                      <div className="flex justify-end">
                        <button
                          type="button"
                          disabled={answerMutation.isPending}
                          onClick={() => handlePostAnswer(q.id)}
                          className="btn-primary text-xs px-4 py-1.5"
                        >
                          {answerMutation.isPending ? 'Posting...' : 'Post Instructor Answer'}
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            );
          })}

          {/* Pagination */}
          {meta && meta.pageCount > 1 && (
            <div className="flex items-center justify-between border-t border-slate-200 pt-4">
              <span className="text-xs text-slate-500">
                Page {meta.page} of {meta.pageCount} ({meta.total} total)
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => p - 1)}
                  className="btn-secondary text-xs px-3 py-1.5"
                >
                  Previous
                </button>
                <button
                  type="button"
                  disabled={page >= meta.pageCount}
                  onClick={() => setPage((p) => p + 1)}
                  className="btn-secondary text-xs px-3 py-1.5"
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Delete Confirmation Dialog */}
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Question"
        message={`Are you sure you want to delete "${deleteTarget?.title}"? All replies will also be permanently deleted.`}
        confirmLabel="Delete"
        isPending={deleteMutation.isPending}
        onConfirm={handleDelete}
        onClose={() => setDeleteTarget(null)}
      />
    </div>
  );
}
