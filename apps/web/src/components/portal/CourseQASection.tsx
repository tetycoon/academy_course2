import { useState } from 'react';
import { Icon } from '@/components/ui/Icon';
import { useToast } from '@/components/ui/Toast';
import { Skeleton } from '@/components/ui/Skeleton';
import { formatDateTime } from '@/lib/format';
import { FormErrorSummary } from '@/components/ui/FormErrorSummary';
import { getApiError } from '@/lib/api-error';
import {
  useCourseQuestions,
  useCreateQuestion,
  useCreateStudentAnswer,
} from '@/hooks/use-portal';
import type { QuestionStatusType } from '@/types';

interface CourseQASectionProps {
  courseId: string;
  activeVideo?: { id: string; title: string } | null;
}

/**
 * Q&A is a private thread between the student and the trainer team, so there is
 * no "mine vs everyone" choice to make — the API only ever returns the signed-in
 * student's own questions. These tabs filter that personal list by status.
 */
type FilterTab = 'all' | 'answered' | 'unanswered';

export function CourseQASection({ courseId, activeVideo }: CourseQASectionProps) {
  const toast = useToast();
  const [filterTab, setFilterTab] = useState<FilterTab>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [showAskForm, setShowAskForm] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newBody, setNewBody] = useState('');
  const [attachVideo, setAttachVideo] = useState(true);
  const [expandedQuestionId, setExpandedQuestionId] = useState<string | null>(null);
  const [replyBodyMap, setReplyBodyMap] = useState<Record<string, string>>({});

  const queryParams = {
    search: searchQuery.trim() || undefined,
    status:
      filterTab === 'answered'
        ? ('ANSWERED' as QuestionStatusType)
        : filterTab === 'unanswered'
          ? ('OPEN' as QuestionStatusType)
          : undefined,
  };

  const { data, isLoading } = useCourseQuestions(courseId, queryParams);
  const createQuestionMutation = useCreateQuestion(courseId);
  const createAnswerMutation = useCreateStudentAnswer(courseId);

  const questions = data?.data ?? [];

  const handleAskQuestion = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || !newBody.trim()) {
      toast.error('Please provide both a title and description for your question.');
      return;
    }

    createQuestionMutation.mutate(
      {
        title: newTitle.trim(),
        body: newBody.trim(),
        videoId: attachVideo && activeVideo ? activeVideo.id : undefined,
      },
      {
        onSuccess: () => {
          toast.success('Your question has been posted successfully!');
          setNewTitle('');
          setNewBody('');
          setShowAskForm(false);
        },
        onError: (error) => {
          toast.error(getApiError(error) ?? 'Failed to post question. Please try again.');
        },
      },
    );
  };

  const handleReply = (questionId: string) => {
    const text = (replyBodyMap[questionId] ?? '').trim();
    if (!text) {
      toast.error('Please write a reply before submitting.');
      return;
    }

    createAnswerMutation.mutate(
      {
        questionId,
        input: { body: text },
      },
      {
        onSuccess: () => {
          toast.success('Reply submitted!');
          setReplyBodyMap((prev) => ({ ...prev, [questionId]: '' }));
        },
        onError: (error) => {
          toast.error(getApiError(error) ?? 'Failed to post reply.');
        },
      },
    );
  };

  return (
    <div className="card-surface p-5 sm:p-6 space-y-6">
      {/* Header & Ask Button */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-5">
        <div>
          <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
            <Icon name="support" size={20} className="text-brand-600" />
            Questions & Answers
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            Ask your trainer directly. Your questions and answers are private to
            you — no other student can see them.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowAskForm((prev) => !prev)}
          className="btn-primary text-xs px-4 py-2 self-start sm:self-auto shrink-0 inline-flex items-center gap-1.5"
        >
          <Icon name={showAskForm ? 'x' : 'sparkles'} size={14} />
          {showAskForm ? 'Cancel' : 'Ask a Question'}
        </button>
      </div>

      {/* Ask Question Collapsible Card */}
      {showAskForm && (
        <form
          onSubmit={handleAskQuestion}
          className="rounded-panel border border-brand-200 bg-brand-50/40 p-4 sm:p-5 space-y-4 animate-in fade-in"
        >
          <h3 className="text-sm font-semibold text-slate-900">Ask a new question</h3>
          {createQuestionMutation.error && (
            <FormErrorSummary
              error={createQuestionMutation.error}
              onDismiss={() => createQuestionMutation.reset()}
            />
          )}
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Question Title
            </label>
            <input
              type="text"
              placeholder="e.g. How does the prompt caching mechanism work?"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              className="w-full rounded-soft border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Details & Context
            </label>
            <textarea
              rows={4}
              placeholder="Explain what you are trying to do, what you expected, or paste error details..."
              value={newBody}
              onChange={(e) => setNewBody(e.target.value)}
              className="w-full rounded-soft border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
              required
            />
          </div>

          {activeVideo && (
            <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={attachVideo}
                onChange={(e) => setAttachVideo(e.target.checked)}
                className="rounded border-slate-300 text-brand-600 focus:ring-brand-500"
              />
              <span>
                Link this question to current lesson: <strong className="text-slate-900">{activeVideo.title}</strong>
              </span>
            </label>
          )}

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => setShowAskForm(false)}
              className="btn-secondary text-xs px-3 py-1.5"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={createQuestionMutation.isPending}
              className="btn-primary text-xs px-4 py-1.5"
            >
              {createQuestionMutation.isPending ? 'Posting...' : 'Post Question'}
            </button>
          </div>
        </form>
      )}

      {/* Filter Tabs & Search */}
      <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
        <div className="flex flex-wrap gap-1 p-1 bg-slate-100 rounded-soft text-xs">
          <button
            type="button"
            onClick={() => setFilterTab('all')}
            className={`px-3 py-1.5 rounded font-medium transition-colors ${
              filterTab === 'all'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            All
          </button>
          <button
            type="button"
            onClick={() => setFilterTab('answered')}
            className={`px-3 py-1.5 rounded font-medium transition-colors ${
              filterTab === 'answered'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Answered
          </button>
          <button
            type="button"
            onClick={() => setFilterTab('unanswered')}
            className={`px-3 py-1.5 rounded font-medium transition-colors ${
              filterTab === 'unanswered'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Unanswered
          </button>
        </div>

        <div className="relative min-w-[200px] sm:w-64">
          <input
            type="text"
            placeholder="Search questions..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full rounded-soft border border-slate-200 bg-white pl-8 pr-3 py-1.5 text-xs text-slate-800 placeholder:text-slate-400 focus:border-brand-500 focus:outline-none"
          />
          <Icon
            name="search"
            size={13}
            className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400"
          />
        </div>
      </div>

      {/* Questions List */}
      {isLoading ? (
        <div className="space-y-3">
          <Skeleton className="h-20 w-full rounded-soft" variant="rectangular" />
          <Skeleton className="h-20 w-full rounded-soft" variant="rectangular" />
        </div>
      ) : questions.length === 0 ? (
        <div className="text-center py-10 px-4 rounded-panel border border-dashed border-slate-200 bg-slate-50/50">
          <Icon name="support" size={28} className="mx-auto text-slate-300 mb-2" />
          <p className="text-sm font-medium text-slate-700">No questions found</p>
          <p className="text-xs text-slate-400 mt-1">
            {searchQuery
              ? 'Try adjusting your search query or filters.'
              : 'Have a doubt? Click "Ask a Question" above to start a discussion.'}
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
                className={`rounded-panel border transition-all ${
                  q.isFeatured
                    ? 'border-amber-200 bg-amber-50/20 shadow-xs'
                    : 'border-slate-200/80 bg-white hover:border-slate-300'
                }`}
              >
                {/* Question Summary */}
                <div className="p-4 sm:p-5">
                  <div className="flex flex-wrap items-center gap-2 mb-2">
                    {q.isFeatured && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-800">
                        ⭐ Featured
                      </span>
                    )}
                    <span
                      className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium ${
                        q.status === 'ANSWERED'
                          ? 'bg-emerald-100 text-emerald-800'
                          : q.status === 'CLOSED'
                            ? 'bg-slate-100 text-slate-600'
                            : 'bg-blue-100 text-blue-800'
                      }`}
                    >
                      {q.status === 'ANSWERED'
                        ? 'Answered'
                        : q.status === 'CLOSED'
                          ? 'Closed'
                          : 'Open'}
                    </span>
                    {q.video && (
                      <span className="inline-flex items-center gap-1 rounded bg-slate-100 px-2 py-0.5 text-[11px] text-slate-600">
                        <Icon name="video" size={11} />
                        {q.video.title}
                      </span>
                    )}
                  </div>

                  <h3 className="text-base font-semibold text-slate-900 leading-snug">
                    {q.title}
                  </h3>
                  <p className="mt-2 text-sm text-slate-600 whitespace-pre-line leading-relaxed">
                    {q.body}
                  </p>

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-400 border-t border-slate-100 pt-3">
                    <div className="flex items-center gap-2">
                      <span className="font-medium text-slate-700">{q.customer.name}</span>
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
                        name={isExpanded ? 'chevron-down' : 'arrow-right'}
                        size={13}
                        className={isExpanded ? 'rotate-180' : ''}
                      />
                      {answersCount === 0
                        ? 'Reply'
                        : `${answersCount} ${answersCount === 1 ? 'Answer' : 'Answers'}`}
                    </button>
                  </div>
                </div>

                {/* Answers Section */}
                {isExpanded && (
                  <div className="border-t border-slate-100 bg-slate-50/50 p-4 sm:p-5 space-y-4">
                    {answersCount > 0 ? (
                      <div className="space-y-3">
                        <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                          Answers ({answersCount})
                        </h4>
                        {q.answers.map((ans) => {
                          const isInstructor = Boolean(ans.adminId);
                          return (
                            <div
                              key={ans.id}
                              className={`rounded-soft p-3.5 text-sm transition-colors ${
                                ans.isBestAnswer
                                  ? 'border-2 border-emerald-400 bg-emerald-50/40 shadow-xs'
                                  : isInstructor
                                    ? 'border border-brand-200 bg-brand-50/30'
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
                                <span className="text-[11px] text-slate-400">
                                  {formatDateTime(ans.createdAt)}
                                </span>
                              </div>
                              <p className="text-slate-700 whitespace-pre-line leading-relaxed text-xs sm:text-sm">
                                {ans.body}
                              </p>
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <p className="text-xs text-slate-500 italic">
                        No answers yet. Share your knowledge or wait for the instructor!
                      </p>
                    )}

                    {/* Reply Form */}
                    {q.status !== 'CLOSED' ? (
                      <div className="pt-2 border-t border-slate-200/60 space-y-2">
                        <label className="block text-xs font-medium text-slate-700">
                          Write a reply
                        </label>
                        <textarea
                          rows={2}
                          placeholder="Type your response here..."
                          value={replyBodyMap[q.id] ?? ''}
                          onChange={(e) =>
                            setReplyBodyMap((prev) => ({
                              ...prev,
                              [q.id]: e.target.value,
                            }))
                          }
                          className="w-full rounded-soft border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-brand-500 focus:outline-none"
                        />
                        <div className="flex justify-end">
                          <button
                            type="button"
                            disabled={createAnswerMutation.isPending}
                            onClick={() => handleReply(q.id)}
                            className="btn-primary text-xs px-3.5 py-1.5"
                          >
                            {createAnswerMutation.isPending ? 'Sending...' : 'Post Reply'}
                          </button>
                        </div>
                      </div>
                    ) : (
                      <p className="text-xs text-slate-400 italic pt-2">
                        This discussion is closed for new replies.
                      </p>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
