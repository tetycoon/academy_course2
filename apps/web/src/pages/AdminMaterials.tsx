import { useEffect, useState } from 'react';
import axios from 'axios';
import { AdminPageHeader } from '@/components/admin/AdminPageHeader';
import { Select } from '@/components/admin/Select';
import { StatusBadge } from '@/components/admin/StatusBadge';
import { EmptyState } from '@/components/admin/EmptyState';
import { Modal } from '@/components/ui/Modal';
import { ConfirmDialog } from '@/components/admin/ConfirmDialog';
import { Skeleton } from '@/components/ui/Skeleton';
import { Icon, type IconName } from '@/components/ui/Icon';
import { useToast } from '@/components/ui/Toast';
import { useAdminCourses } from '@/hooks/use-admin-courses';
import {
  completeVideoR2Upload,
  initiateVideoR2Upload,
  putVideoToR2,
  retryVideoR2Upload,
  useAdminCourseVideos,
  useAdminVideoMutations,
  type R2VideoUploadOperation,
} from '@/hooks/use-admin-videos';
import {
  completeMaterialR2Upload,
  initiateMaterialR2Upload,
  putMaterialToR2,
  retryMaterialR2Upload,
  useAdminCourseMaterials,
  useAdminMaterialMutations,
  type R2MaterialUploadOperation,
} from '@/hooks/use-admin-materials';
import { FileUploadInput } from '@/components/admin/FileUploadInput';
import { httpPost } from '@/lib/axios';
import { getApiError } from '@/lib/api-error';
import { resolveMediaUrl } from '@/lib/format';
import {
  useAdminCourseQuizzes,
  useAdminQuizMutations,
} from '@/hooks/use-admin-quizzes';
import { QuizFormModal } from '@/components/admin/quizzes/QuizFormModal';
import { ManageQuestionsModal } from '@/components/admin/quizzes/ManageQuestionsModal';
import type {
  AdminMaterial,
  AdminQuiz,
  AdminVideo,
  CreateMaterialInput,
  CreateVideoInput,
  MaterialTypeType,
} from '@/types';

// Private media storage (R2) is optional — local dev typically runs without
// it configured. When initiating a presigned upload 503s for that reason,
// fall back to the plain disk-upload endpoint instead of failing outright.
function isPrivateStorageUnavailable(error: unknown): boolean {
  return axios.isAxiosError(error) && error.response?.status === 503;
}

type Tab = 'videos' | 'materials' | 'quizzes';

const TABS: { value: Tab; label: string; icon: IconName }[] = [
  { value: 'videos', label: 'Recorded Videos', icon: 'video' },
  { value: 'materials', label: 'Materials', icon: 'download' },
  { value: 'quizzes', label: 'Quizzes', icon: 'academic' },
];

const MATERIAL_TYPE_OPTIONS: { value: '' | MaterialTypeType; label: string }[] = [
  { value: '', label: 'Auto-detect' },
  { value: 'PDF', label: 'PDF' },
  { value: 'DOC', label: 'DOC' },
  { value: 'LINK', label: 'Link' },
  { value: 'ZIP', label: 'ZIP' },
];

export default function AdminMaterials() {
  const toast = useToast();
  const [courseId, setCourseId] = useState('');
  const [tab, setTab] = useState<Tab>('videos');

  const courses = useAdminCourses({ page: 1, pageSize: 100 });
  const videos = useAdminCourseVideos(courseId || undefined);
  const materials = useAdminCourseMaterials(courseId || undefined);
  const quizzes = useAdminCourseQuizzes(courseId || undefined);
  const videoMutations = useAdminVideoMutations();
  const materialMutations = useAdminMaterialMutations();
  const quizMutations = useAdminQuizMutations();

  const [videoFormOpen, setVideoFormOpen] = useState(false);
  const [editingVideo, setEditingVideo] = useState<AdminVideo | null>(null);
  const [deleteVideoTarget, setDeleteVideoTarget] = useState<AdminVideo | null>(null);

  const [materialFormOpen, setMaterialFormOpen] = useState(false);
  const [editingMaterial, setEditingMaterial] = useState<AdminMaterial | null>(null);
  const [deleteMaterialTarget, setDeleteMaterialTarget] = useState<AdminMaterial | null>(null);

  const [quizFormOpen, setQuizFormOpen] = useState(false);
  const [editingQuiz, setEditingQuiz] = useState<AdminQuiz | null>(null);
  const [deleteQuizTarget, setDeleteQuizTarget] = useState<AdminQuiz | null>(null);
  const [manageQuestionsQuiz, setManageQuestionsQuiz] = useState<AdminQuiz | null>(null);

  const selectedCourse = courses.data?.data.find((course) => course.id === courseId);
  const videoCount = videos.data?.length ?? 0;
  const materialCount = materials.data?.length ?? 0;
  const quizCount = quizzes.data?.length ?? 0;

  return (
    <div>
      <AdminPageHeader
        title="Course Content"
        subtitle="Manage recorded videos, downloadable materials, and quizzes per course."
        actions={
          <Select
            value={courseId}
            onChange={(event) => setCourseId(event.target.value)}
            className="sm:w-72"
          >
            <option value="">Select a course…</option>
            {courses.data?.data.map((course) => (
              <option key={course.id} value={course.id}>
                {course.title}
              </option>
            ))}
          </Select>
        }
      />

      {!courseId ? (
        <div className="card-surface flex flex-col items-center gap-3 py-20 text-center">
          <span className="flex h-14 w-14 items-center justify-center rounded-panel bg-slate-50 text-slate-300">
            <Icon name="video" size={26} />
          </span>
          <div>
            <p className="text-lg font-semibold text-slate-900">Select a course to get started</p>
            <p className="mx-auto mt-1.5 max-w-sm text-sm text-slate-500">
              Choose a course above to manage its recorded lessons, downloadable materials, and quizzes.
            </p>
          </div>
        </div>
      ) : (
        <>
          <div className="mb-6 flex flex-wrap items-center justify-between gap-4 rounded-panel border border-slate-200/70 bg-white px-5 py-4 shadow-soft">
            <div className="min-w-0">
              <p className="truncate font-semibold text-slate-900">{selectedCourse?.title}</p>
              <p className="mt-0.5 text-xs text-slate-500">
                {videoCount} {videoCount === 1 ? 'video' : 'videos'} · {materialCount}{' '}
                {materialCount === 1 ? 'material' : 'materials'} · {quizCount}{' '}
                {quizCount === 1 ? 'quiz' : 'quizzes'}
              </p>
            </div>

            <div className="flex items-center gap-3">
              <div className="inline-flex gap-1 rounded-full border border-slate-200 bg-slate-50 p-1">
                {TABS.map((item) => (
                  <button
                    key={item.value}
                    type="button"
                    onClick={() => setTab(item.value)}
                    className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-medium transition-colors ${
                      tab === item.value
                        ? 'bg-white text-brand-700 shadow-soft'
                        : 'text-slate-500 hover:text-slate-700'
                    }`}
                  >
                    <Icon name={item.icon} size={14} />
                    {item.label}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => {
                  if (tab === 'videos') {
                    setEditingVideo(null);
                    setVideoFormOpen(true);
                  } else if (tab === 'materials') {
                    setEditingMaterial(null);
                    setMaterialFormOpen(true);
                  } else {
                    setEditingQuiz(null);
                    setQuizFormOpen(true);
                  }
                }}
                className="btn-primary shrink-0 px-4 py-2"
              >
                {tab === 'videos' ? 'Add Video' : tab === 'materials' ? 'Add Material' : 'Add Quiz'}
              </button>
            </div>
          </div>

          {tab === 'videos' ? (
            <div className="table-shell">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="table-head">
                    <tr>
                      <th className="px-5 py-3.5">Video</th>
                      <th className="px-5 py-3.5">Module</th>
                      <th className="px-5 py-3.5">Duration</th>
                      <th className="px-5 py-3.5">Order</th>
                      <th className="px-5 py-3.5">Access</th>
                      <th className="px-5 py-3.5">Media status</th>
                      <th className="px-5 py-3 text-right font-medium text-slate-600">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {videos.isLoading && (
                      <tr>
                        <td colSpan={7} className="px-5 py-4">
                          <Skeleton className="h-5 w-full" />
                        </td>
                      </tr>
                    )}
                    {videos.isError && (
                      <tr>
                        <td colSpan={7} className="px-5 py-10 text-center text-slate-500">
                          Failed to load videos.
                        </td>
                      </tr>
                    )}
                    {!videos.isLoading && !videos.isError && videos.data && videos.data.length === 0 && (
                      <EmptyState
                          colSpan={7}
                        icon="video"
                        title="No lessons yet"
                        message="Add the first recorded video for this course."
                      />
                    )}
                    {!videos.isLoading &&
                      videos.data?.map((video) => (
                        <tr key={video.id} className="table-row">
                          <td className="px-5 py-4">
                            <div className="flex items-center gap-3">
                              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-soft bg-brand-50 text-brand-600">
                                <Icon name="video" size={14} />
                              </span>
                              <div className="min-w-0">
                                <p className="truncate font-medium text-slate-900">{video.title}</p>
                                {video.isR2Backed ? (
                                  <p className="text-xs text-slate-500">
                                    {video.uploadStatus === 'READY'
                                      ? 'Private learner media'
                                      : video.uploadStatus === 'FAILED'
                                        ? 'Upload failed'
                                        : 'Upload pending'}
                                  </p>
                                ) : video.videoUrl ? (
                                  <a
                                    href={resolveMediaUrl(video.videoUrl)}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="text-xs text-brand-600 hover:underline"
                                  >
                                    Open
                                  </a>
                                ) : null}
                              </div>
                            </div>
                          </td>
                          <td className="px-5 py-4 text-slate-600">
                            {video.moduleName ?? '—'}
                          </td>
                          <td className="px-5 py-4 text-slate-600">{video.duration ?? '—'}</td>
                          <td className="px-5 py-4 text-slate-600">{video.order ?? '—'}</td>
                          <td className="px-5 py-4">
                            {video.isFree ? (
                              <StatusBadge status="Free preview" />
                            ) : (
                              <span className="inline-flex items-center gap-1.5 text-xs text-slate-400">
                                <Icon name="lock" size={12} />
                                Enrolled only
                              </span>
                            )}
                          </td>
                          <td className="px-5 py-4">
                            {video.isR2Backed ? (
                              <StatusBadge status={video.uploadStatus ?? 'PENDING'} />
                            ) : (
                              <span className="text-xs text-slate-400">Legacy media</span>
                            )}
                          </td>
                          <td className="px-5 py-4">
                            <div className="flex items-center justify-end gap-3">
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingVideo(video);
                                  setVideoFormOpen(true);
                                }}
                                className="text-xs font-medium text-brand-600 hover:underline"
                              >
                                Edit
                              </button>
                              <button
                                type="button"
                                onClick={() => setDeleteVideoTarget(video)}
                                className="text-xs font-medium text-red-600 hover:underline"
                              >
                                Delete
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : (
            <div className="table-shell">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="table-head">
                    <tr>
                      <th className="px-5 py-3.5">Material</th>
                      <th className="px-5 py-3.5">Module</th>
                      <th className="px-5 py-3.5">Type</th>
                      <th className="px-5 py-3.5">Size</th>
                      <th className="px-5 py-3.5">Order</th>
                      <th className="px-5 py-3.5">Media status</th>
                      <th className="px-5 py-3 text-right font-medium text-slate-600">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {materials.isLoading && (
                      <tr>
                        <td colSpan={7} className="px-5 py-4">
                          <Skeleton className="h-5 w-full" />
                        </td>
                      </tr>
                    )}
                    {materials.isError && (
                      <tr>
                        <td colSpan={7} className="px-5 py-10 text-center text-slate-500">
                          Failed to load materials.
                        </td>
                      </tr>
                    )}
                    {!materials.isLoading &&
                      !materials.isError &&
                      materials.data &&
                      materials.data.length === 0 && (
                        <EmptyState
                          colSpan={7}
                          icon="download"
                          title="No materials yet"
                          message="Add downloadable notes, slides, or resources for this course."
                        />
                      )}
                    {!materials.isLoading &&
                      materials.data?.map((material) => (
                        <tr key={material.id} className="table-row">
                          <td className="px-5 py-4">
                            <div className="flex items-center gap-3">
                              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-soft bg-brand-50 text-brand-600">
                                <Icon name="download" size={14} />
                              </span>
                              <div className="min-w-0">
                                <p className="truncate font-medium text-slate-900">{material.title}</p>
                                {material.isR2Backed ? (
                                  <p className="text-xs text-slate-500">
                                    {material.uploadStatus === 'READY'
                                      ? 'Private learner material'
                                      : material.uploadStatus === 'FAILED'
                                        ? 'Upload failed'
                                        : 'Upload pending'}
                                  </p>
                                ) : material.fileUrl ? (
                                  <a
                                    href={resolveMediaUrl(material.fileUrl)}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="text-xs text-brand-600 hover:underline"
                                  >
                                    Open
                                  </a>
                                ) : null}
                              </div>
                            </div>
                          </td>
                          <td className="px-5 py-4 text-slate-600">
                            {material.moduleName ?? '—'}
                          </td>
                          <td className="px-5 py-4">
                            {material.type ? (
                              <StatusBadge status={material.type} />
                            ) : (
                              <span className="text-slate-400">—</span>
                            )}
                          </td>
                          <td className="px-5 py-4 text-slate-600">
                            {material.fileSize
                              ? `${(material.fileSize / 1024).toFixed(1)} KB`
                              : '—'}
                          </td>
                          <td className="px-5 py-4 text-slate-600">
                            {material.order ?? '—'}
                          </td>
                          <td className="px-5 py-4">
                            {material.isR2Backed ? (
                              <StatusBadge status={material.uploadStatus ?? 'PENDING'} />
                            ) : (
                              <span className="text-xs text-slate-400">Legacy media</span>
                            )}
                          </td>
                          <td className="px-5 py-4">
                            <div className="flex items-center justify-end gap-3">
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingMaterial(material);
                                  setMaterialFormOpen(true);
                                }}
                                className="text-xs font-medium text-brand-600 hover:underline"
                              >
                                Edit
                              </button>
                              <button
                                type="button"
                                onClick={() => setDeleteMaterialTarget(material)}
                                className="text-xs font-medium text-red-600 hover:underline"
                              >
                                Delete
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {tab === 'quizzes' && (
            <div className="table-shell">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="table-head">
                    <tr>
                      <th className="px-5 py-3.5">Session / Title</th>
                      <th className="px-5 py-3.5">Module</th>
                      <th className="px-5 py-3.5">Questions</th>
                      <th className="px-5 py-3.5">Passing Score</th>
                      <th className="px-5 py-3.5">Order</th>
                      <th className="px-5 py-3.5">Status</th>
                      <th className="px-5 py-3 text-right font-medium text-slate-600">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {quizzes.isLoading && (
                      <tr>
                        <td colSpan={7} className="px-5 py-4">
                          <Skeleton className="h-5 w-full" />
                        </td>
                      </tr>
                    )}
                    {quizzes.isError && (
                      <tr>
                        <td colSpan={7} className="px-5 py-10 text-center text-slate-500">
                          Failed to load quizzes.
                        </td>
                      </tr>
                    )}
                    {!quizzes.isLoading && !quizzes.isError && quizzes.data && quizzes.data.length === 0 && (
                      <EmptyState
                        colSpan={7}
                        icon="academic"
                        title="No quizzes yet"
                        message="Add the first quiz for this course."
                      />
                    )}
                    {!quizzes.isLoading &&
                      quizzes.data?.map((quiz) => (
                        <tr key={quiz.id} className="table-row">
                          <td className="px-5 py-4">
                            <div className="flex items-center gap-3">
                              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-soft bg-purple-50 text-purple-600">
                                <Icon name="academic" size={14} />
                              </span>
                              <div className="min-w-0">
                                <p className="truncate font-medium text-slate-900">
                                  {quiz.sessionNumber ? `Session ${quiz.sessionNumber}: ` : ''}
                                  {quiz.title}
                                </p>
                                {quiz.description && (
                                  <p className="truncate text-xs text-slate-500">{quiz.description}</p>
                                )}
                              </div>
                            </div>
                          </td>
                          <td className="px-5 py-4 text-slate-600">
                            {quiz.sessionTitle ?? '—'}
                          </td>
                          <td className="px-5 py-4 text-slate-600">
                            {quiz.questionCount ?? 0} questions
                          </td>
                          <td className="px-5 py-4">
                            <div className="flex flex-col items-start gap-1">
                              <span className="inline-flex items-center gap-1 text-xs font-medium text-amber-700 bg-amber-50 px-2 py-0.5 rounded">
                                &gt; {quiz.passingScore}%
                              </span>
                              {quiz.isRequiredForCompletion ? (
                                <span className="inline-flex items-center text-[10px] font-semibold text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-200">
                                  Required
                                </span>
                              ) : (
                                <span className="inline-flex items-center text-[10px] font-semibold text-slate-500 bg-slate-100 px-1.5 py-0.5 rounded border border-slate-200">
                                  Optional
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="px-5 py-4 text-slate-600">{quiz.order ?? '—'}</td>
                          <td className="px-5 py-4">
                            <StatusBadge status="Active" />
                          </td>
                          <td className="px-5 py-4">
                            <div className="flex items-center justify-end gap-3">
                              <button
                                type="button"
                                onClick={() => setManageQuestionsQuiz(quiz)}
                                className="text-xs font-semibold text-brand-600 hover:underline"
                              >
                                Questions ({quiz.questionCount ?? 0})
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingQuiz(quiz);
                                  setQuizFormOpen(true);
                                }}
                                className="text-xs font-medium text-slate-600 hover:text-slate-900 hover:underline"
                              >
                                Edit
                              </button>
                              <button
                                type="button"
                                onClick={() => setDeleteQuizTarget(quiz)}
                                className="text-xs font-medium text-red-600 hover:underline"
                              >
                                Delete
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      )}

      {courseId && videoFormOpen && (
        <VideoFormModal
          courseId={courseId}
          video={editingVideo}
          onClose={() => setVideoFormOpen(false)}
        />
      )}

      {courseId && materialFormOpen && (
        <MaterialFormModal
          courseId={courseId}
          material={editingMaterial}
          existingModules={Array.from(new Set([
            ...(videos.data?.map((v) => v.moduleName).filter(Boolean) as string[] ?? []),
            ...(materials.data?.map((m) => m.moduleName).filter(Boolean) as string[] ?? []),
          ]))}
          onClose={() => setMaterialFormOpen(false)}
        />
      )}

      {courseId && quizFormOpen && (
        <QuizFormModal
          open={quizFormOpen}
          courseId={courseId}
          quiz={editingQuiz}
          onClose={() => setQuizFormOpen(false)}
        />
      )}

      {manageQuestionsQuiz && (
        <ManageQuestionsModal
          open={Boolean(manageQuestionsQuiz)}
          quiz={manageQuestionsQuiz}
          onClose={() => setManageQuestionsQuiz(null)}
        />
      )}

      <ConfirmDialog
        open={deleteVideoTarget !== null}
        onClose={() => setDeleteVideoTarget(null)}
        onConfirm={() => {
          if (!deleteVideoTarget) {
            return;
          }
          videoMutations.deleteVideo.mutate(deleteVideoTarget.id, {
            onSuccess: () => {
              toast.success(`Deleted "${deleteVideoTarget.title}"`);
              setDeleteVideoTarget(null);
            },
            onError: () => toast.error('Failed to delete video'),
          });
        }}
        title="Delete Video"
        message={`Delete "${deleteVideoTarget?.title}"?`}
        isPending={videoMutations.deleteVideo.isPending}
      />

      <ConfirmDialog
        open={deleteMaterialTarget !== null}
        onClose={() => setDeleteMaterialTarget(null)}
        onConfirm={() => {
          if (!deleteMaterialTarget) {
            return;
          }
          materialMutations.deleteMaterial.mutate(deleteMaterialTarget.id, {
            onSuccess: () => {
              toast.success(`Deleted "${deleteMaterialTarget.title}"`);
              setDeleteMaterialTarget(null);
            },
            onError: () => toast.error('Failed to delete material'),
          });
        }}
        title="Delete Material"
        message={`Delete "${deleteMaterialTarget?.title}"?`}
        isPending={materialMutations.deleteMaterial.isPending}
      />

      <ConfirmDialog
        open={deleteQuizTarget !== null}
        onClose={() => setDeleteQuizTarget(null)}
        onConfirm={() => {
          if (!deleteQuizTarget) {
            return;
          }
          quizMutations.deleteQuiz.mutate(
            deleteQuizTarget.id,
            {
              onSuccess: () => {
                toast.success(`Deleted "${deleteQuizTarget.title}"`);
                setDeleteQuizTarget(null);
              },
              onError: () => toast.error('Failed to delete quiz'),
            },
          );
        }}
        title="Delete Quiz"
        message={`Delete "${deleteQuizTarget?.title}" and all its questions and attempt records?`}
        isPending={quizMutations.deleteQuiz.isPending}
      />
    </div>
  );
}

interface VideoFormModalProps {
  courseId: string;
  video: AdminVideo | null;
  onClose: () => void;
}

function VideoFormModal({ courseId, video, onClose }: VideoFormModalProps) {
  const toast = useToast();
  const mutations = useAdminVideoMutations();
  const [form, setForm] = useState({
    moduleName: '',
    title: '',
    videoUrl: '',
    duration: '',
    order: '',
    isFree: false,
  });
  const [privateFile, setPrivateFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [legacyUploading, setLegacyUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadError, setUploadError] = useState('');
  const [formError, setFormError] = useState<unknown>(null);
  const [r2Operation, setR2Operation] = useState<R2VideoUploadOperation | null>(null);
  const [objectUploaded, setObjectUploaded] = useState(false);
  const [uploadStage, setUploadStage] = useState<'idle' | 'initiating' | 'uploading' | 'completing' | 'failed'>('idle');

  useEffect(() => {
    if (video) {
      setForm({
        moduleName: video.moduleName ?? '',
        title: video.title,
        videoUrl: video.videoUrl ?? '',
        duration: video.duration ?? '',
        order: video.order != null ? String(video.order) : '',
        isFree: video.isFree,
      });
    } else {
      setForm({
        moduleName: '',
        title: '',
        videoUrl: '',
        duration: '',
        order: '',
        isFree: false,
      });
    }
  }, [video]);

  const isPending = uploading || legacyUploading || mutations.createVideo.isPending || mutations.updateVideo.isPending;

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setFormError(null);

    const input: CreateVideoInput = {
      courseId,
      moduleName: form.moduleName || undefined,
      title: form.title,
      videoUrl: form.videoUrl,
      duration: form.duration || undefined,
      order: form.order ? Number(form.order) : undefined,
      isFree: form.isFree,
    };

    const onSuccess = () => {
      toast.success(video ? 'Video updated' : 'Video added');
      onClose();
    };
    const onError = (error: unknown) => {
      const msg = getApiError(error) ?? 'Something went wrong. Please try again.';
      setFormError(msg);
      toast.error(msg);
    };

    if (!video && privateFile) {
      await submitPrivateVideo(false);
    } else if (video) {
      // A private/R2 video has no public video URL. Sending its empty form
      // value fails the backend's URL validation and prevents metadata edits.
      // courseId is intentionally immutable for an existing video as well.
      const { videoUrl, ...rest } = input;
      const updateInput = { ...rest };
      delete (updateInput as { courseId?: string }).courseId;
      mutations.updateVideo.mutate(
        {
          id: video.id,
          input: {
            ...updateInput,
            ...(videoUrl ? { videoUrl } : {}),
          },
        },
        { onSuccess, onError },
      );
    } else {
      mutations.createVideo.mutate(input, { onSuccess, onError });
    }
  };

  const submitPrivateVideo = async (isRetry: boolean) => {
    if (!privateFile || uploading) return;
    if (privateFile.size > 500 * 1024 * 1024) {
      setUploadError('Video files must be 500 MB or smaller.');
      setFormError('Video files must be 500 MB or smaller.');
      return;
    }

    const input = {
      courseId,
      title: form.title,
      moduleName: form.moduleName || undefined,
      duration: form.duration || undefined,
      order: form.order ? Number(form.order) : undefined,
      isFree: form.isFree,
      filename: privateFile.name,
      mimeType: privateFile.type,
      fileSize: privateFile.size,
    };

    setUploading(true);
    setUploadError('');
    setFormError(null);
    let uploaded = objectUploaded;
    try {
      let operation = r2Operation;
      if (objectUploaded && operation) {
        setUploadStage('completing');
        await completeVideoR2Upload(operation.videoId);
      } else {
        if (!operation) {
          setUploadStage('initiating');
          try {
            operation = await initiateVideoR2Upload(input);
          } catch (initiateError) {
            if (!isRetry && isPrivateStorageUnavailable(initiateError)) {
              await uploadVideoToLocalDisk();
              return;
            }
            throw initiateError;
          }
          setR2Operation(operation);
        } else if (isRetry) {
          setUploadStage('initiating');
          operation = await retryVideoR2Upload(operation.videoId);
          setR2Operation(operation);
        }
        setUploadStage('uploading');
        await putVideoToR2(operation.uploadUrl, privateFile, setUploadProgress);
        setObjectUploaded(true);
        uploaded = true;
        setUploadStage('completing');
        await completeVideoR2Upload(operation.videoId);
      }
      setUploadStage('idle');
      setR2Operation(null);
      setObjectUploaded(false);
      mutations.invalidate();
      toast.success('Video uploaded');
      onClose();
    } catch (err: unknown) {
      setUploadStage('failed');
      const msg = getApiError(err) ?? (
        uploaded
          ? 'Upload completed, but verification failed. Retry verification.'
          : 'Upload failed. Retry using the existing pending upload.'
      );
      setUploadError(msg);
      setFormError(msg);
    } finally {
      setUploading(false);
    }
  };

  const uploadVideoToLocalDisk = async () => {
    if (!privateFile) return;
    try {
      setUploadStage('uploading');
      const formData = new FormData();
      formData.append('file', privateFile);
      const { url } = await httpPost<{ url: string }>('/uploads/video', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
        onUploadProgress: (event) => {
          if (event.total) setUploadProgress(Math.round((event.loaded * 100) / event.total));
        },
      });
      setUploadStage('completing');
      await new Promise<void>((resolve, reject) => {
        mutations.createVideo.mutate(
          {
            courseId,
            moduleName: form.moduleName || undefined,
            title: form.title,
            videoUrl: url,
            duration: form.duration || undefined,
            order: form.order ? Number(form.order) : undefined,
            isFree: form.isFree,
          },
          { onSuccess: () => resolve(), onError: reject },
        );
      });
      setUploadStage('idle');
      toast.success('Video uploaded');
      onClose();
    } catch (diskErr: unknown) {
      setUploadStage('failed');
      const msg = getApiError(diskErr) ?? 'Failed to save uploaded video. Please try again.';
      setUploadError(msg);
      setFormError(msg);
    }
  };

  const activeModalError = formError || uploadError || mutations.createVideo.error || mutations.updateVideo.error;
  const handleClearModalError = () => {
    setFormError(null);
    setUploadError('');
    mutations.createVideo.reset();
    mutations.updateVideo.reset();
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={video ? 'Edit Video' : 'Add Video'}
      maxWidth="max-w-xl"
      error={activeModalError}
      onClearError={handleClearModalError}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="video-title" className="input-label">
            Title <span className="text-red-500">*</span>
          </label>
          <input
            id="video-title"
            required
            minLength={2}
            value={form.title}
            onChange={(event) => setForm((prev) => ({ ...prev, title: event.target.value }))}
            className="input-base"
          />
        </div>
        <div>
          <label htmlFor="video-module" className="input-label">
            Module Name
          </label>
          <input
            id="video-module"
            value={form.moduleName}
            onChange={(event) => setForm((prev) => ({ ...prev, moduleName: event.target.value }))}
            placeholder="e.g. Module 1"
            className="input-base"
          />
        </div>
        <FileUploadInput
          label="Video file or URL"
          value={form.videoUrl}
          onChange={(url) => setForm((prev) => ({ ...prev, videoUrl: url }))}
          accept="video/*"
          kind="video"
          onUploadingChange={setLegacyUploading}
          privateUploadProgress={uploadProgress}
          privateUploadState={uploadStage}
          privateUploadError={uploadError}
          onFileSelected={!video ? (file) => {
            setPrivateFile(file);
            setR2Operation(null);
            setObjectUploaded(false);
            setUploadStage('idle');
            setUploadError('');
            setUploadProgress(0);
          } : undefined}
        />
        {privateFile && (
          <p className="text-xs text-slate-500">
            {privateFile.name}
            {uploading ? ` — ${uploadProgress}% (${uploadStage})` : ''}
          </p>
        )}
        {uploadError && (
          <div className="flex items-center gap-3">
            <p className="input-error">{uploadError}</p>
            {!video && privateFile && r2Operation && (
              <button type="button" className="text-xs font-medium text-brand-600 hover:underline" onClick={() => void submitPrivateVideo(true)}>
                Retry
              </button>
            )}
          </div>
        )}
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="video-duration" className="input-label">
              Duration
            </label>
            <input
              id="video-duration"
              value={form.duration}
              onChange={(event) => setForm((prev) => ({ ...prev, duration: event.target.value }))}
              placeholder="e.g. 2:15:30"
              className="input-base"
            />
          </div>
          <div>
            <label htmlFor="video-order" className="input-label">
              Order
            </label>
            <input
              id="video-order"
              type="number"
              value={form.order}
              onChange={(event) => setForm((prev) => ({ ...prev, order: event.target.value }))}
              placeholder="e.g. 1"
              className="input-base"
            />
          </div>
        </div>
        <label className="flex items-center gap-2 text-sm text-slate-700">
          <input
            type="checkbox"
            checked={form.isFree}
            onChange={(event) => setForm((prev) => ({ ...prev, isFree: event.target.checked }))}
            className="h-4 w-4 rounded border-slate-300 text-brand-600"
          />
          Free preview video
        </label>
        <div className="flex justify-end gap-3 border-t border-slate-100 pt-4">
          <button
            type="button"
            onClick={onClose}
            disabled={isPending}
            className="btn-secondary px-4 py-2"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={isPending}
            className="btn-primary px-4 py-2"
          >
            {isPending ? 'Saving…' : video ? 'Save Changes' : 'Add Video'}
          </button>
        </div>
      </form>
    </Modal>
  );
}

interface MaterialFormModalProps {
  courseId: string;
  material: AdminMaterial | null;
  existingModules?: string[];
  onClose: () => void;
}

function MaterialFormModal({ courseId, material, existingModules = [], onClose }: MaterialFormModalProps) {
  const toast = useToast();
  const mutations = useAdminMaterialMutations();
  const [form, setForm] = useState({
    moduleName: '',
    title: '',
    fileUrl: '',
    type: '' as '' | MaterialTypeType,
    order: '',
  });
  const [privateFile, setPrivateFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [legacyUploading, setLegacyUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadError, setUploadError] = useState('');
  const [formError, setFormError] = useState<unknown>(null);
  const [r2Operation, setR2Operation] = useState<R2MaterialUploadOperation | null>(null);
  const [objectUploaded, setObjectUploaded] = useState(false);
  const [uploadStage, setUploadStage] = useState<'idle' | 'initiating' | 'uploading' | 'completing' | 'failed'>('idle');

  useEffect(() => {
    if (material) {
      setForm({
        moduleName: material.moduleName ?? '',
        title: material.title,
        fileUrl: material.fileUrl ?? '',
        type: material.type ?? '',
        order: material.order != null ? String(material.order) : '',
      });
    } else {
      setForm({ moduleName: '', title: '', fileUrl: '', type: '', order: '' });
    }
  }, [material]);

  const isPending =
    uploading || legacyUploading || mutations.createMaterial.isPending || mutations.updateMaterial.isPending;

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setFormError(null);

    const input: CreateMaterialInput = {
      courseId,
      moduleName: form.moduleName || undefined,
      title: form.title,
      fileUrl: form.fileUrl,
      type: form.type || undefined,
      order: form.order ? Number(form.order) : undefined,
    };

    const onSuccess = () => {
      toast.success(material ? 'Material updated' : 'Material added');
      onClose();
    };
    const onError = (error: unknown) => {
      const msg = getApiError(error) ?? 'Something went wrong. Please try again.';
      setFormError(msg);
      toast.error(msg);
    };

    if (!material && privateFile) {
      await submitPrivateMaterial(false);
    } else if (material) {
      mutations.updateMaterial.mutate({ id: material.id, input }, { onSuccess, onError });
    } else {
      mutations.createMaterial.mutate(input, { onSuccess, onError });
    }
  };

  const submitPrivateMaterial = async (isRetry: boolean) => {
    if (!privateFile || uploading) return;
    if (privateFile.size > 20 * 1024 * 1024) {
      setUploadError('Material files must be 20 MB or smaller.');
      setFormError('Material files must be 20 MB or smaller.');
      return;
    }

    const input = {
      courseId,
      moduleName: form.moduleName || undefined,
      title: form.title,
      filename: privateFile.name,
      mimeType: privateFile.type,
      fileSize: privateFile.size,
      order: form.order ? Number(form.order) : undefined,
    };

    setUploading(true);
    setUploadError('');
    setFormError(null);
    let uploaded = objectUploaded;
    try {
      let operation = r2Operation;
      if (objectUploaded && operation) {
        setUploadStage('completing');
        await completeMaterialR2Upload(operation.materialId);
      } else {
        if (!operation) {
          setUploadStage('initiating');
          try {
            operation = await initiateMaterialR2Upload(input);
          } catch (initiateError) {
            if (!isRetry && isPrivateStorageUnavailable(initiateError)) {
              await uploadMaterialToLocalDisk();
              return;
            }
            throw initiateError;
          }
          setR2Operation(operation);
        } else if (isRetry) {
          setUploadStage('initiating');
          operation = await retryMaterialR2Upload(operation.materialId);
          setR2Operation(operation);
        }
        setUploadStage('uploading');
        await putMaterialToR2(operation.uploadUrl, privateFile, setUploadProgress);
        setObjectUploaded(true);
        uploaded = true;
        setUploadStage('completing');
        await completeMaterialR2Upload(operation.materialId);
      }
      setUploadStage('idle');
      setR2Operation(null);
      setObjectUploaded(false);
      mutations.invalidate();
      toast.success('Material uploaded');
      onClose();
    } catch (err: unknown) {
      setUploadStage('failed');
      const msg = getApiError(err) ?? (
        uploaded
          ? 'Upload completed, but verification failed. Retry verification.'
          : 'Upload failed. Retry using the existing pending upload.'
      );
      setUploadError(msg);
      setFormError(msg);
    } finally {
      setUploading(false);
    }
  };

  const uploadMaterialToLocalDisk = async () => {
    if (!privateFile) return;
    try {
      setUploadStage('uploading');
      const formData = new FormData();
      formData.append('file', privateFile);
      const { url } = await httpPost<{ url: string }>('/uploads/file', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
        onUploadProgress: (event) => {
          if (event.total) setUploadProgress(Math.round((event.loaded * 100) / event.total));
        },
      });
      setUploadStage('completing');
      await new Promise<void>((resolve, reject) => {
        mutations.createMaterial.mutate(
          {
            courseId,
            moduleName: form.moduleName || undefined,
            title: form.title,
            fileUrl: url,
            type: form.type || undefined,
            order: form.order ? Number(form.order) : undefined,
          },
          { onSuccess: () => resolve(), onError: reject },
        );
      });
      setUploadStage('idle');
      toast.success('Material uploaded');
      onClose();
    } catch (diskErr: unknown) {
      setUploadStage('failed');
      const msg = getApiError(diskErr) ?? 'Failed to save uploaded material. Please try again.';
      setUploadError(msg);
      setFormError(msg);
    }
  };

  const activeModalError = formError || uploadError || mutations.createMaterial.error || mutations.updateMaterial.error;
  const handleClearModalError = () => {
    setFormError(null);
    setUploadError('');
    mutations.createMaterial.reset();
    mutations.updateMaterial.reset();
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={material ? 'Edit Material' : 'Add Material'}
      maxWidth="max-w-xl"
      error={activeModalError}
      onClearError={handleClearModalError}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="material-title" className="input-label">
            Title <span className="text-red-500">*</span>
          </label>
          <input
            id="material-title"
            required
            minLength={2}
            value={form.title}
            onChange={(event) => setForm((prev) => ({ ...prev, title: event.target.value }))}
            className="input-base"
          />
        </div>
        <div>
          <label htmlFor="material-module" className="input-label">
            Module Name
          </label>
          <input
            id="material-module"
            list="material-modules-list"
            value={form.moduleName}
            onChange={(event) => setForm((prev) => ({ ...prev, moduleName: event.target.value }))}
            placeholder="e.g. Module 1 – Claude Fundamentals"
            className="input-base"
          />
          {existingModules.length > 0 && (
            <datalist id="material-modules-list">
              {existingModules.map((m) => (
                <option key={m} value={m} />
              ))}
            </datalist>
          )}
        </div>
        <FileUploadInput
          label="File URL"
          value={form.fileUrl}
          onChange={(url) => setForm((prev) => ({ ...prev, fileUrl: url }))}
          accept=".pdf,.doc,.docx,.txt"
          onUploadingChange={setLegacyUploading}
          privateUploadProgress={uploadProgress}
          privateUploadState={uploadStage}
          privateUploadError={uploadError}
          onFileSelected={!material ? (file) => {
            setPrivateFile(file);
            setR2Operation(null);
            setObjectUploaded(false);
            setUploadStage('idle');
            setUploadError('');
            setUploadProgress(0);
          } : undefined}
        />
        {privateFile && (
          <p className="text-xs text-slate-500">
            {privateFile.name}
            {uploading ? ` — ${uploadProgress}% (${uploadStage})` : ''}
          </p>
        )}
        {uploadError && (
          <div className="flex items-center gap-3">
            <p className="input-error">{uploadError}</p>
            {!material && privateFile && r2Operation && (
              <button type="button" className="text-xs font-medium text-brand-600 hover:underline" onClick={() => void submitPrivateMaterial(true)}>
                Retry
              </button>
            )}
          </div>
        )}
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="material-type" className="input-label">
              Type
            </label>
            <Select
              id="material-type"
              value={form.type}
              onChange={(event) => setForm((prev) => ({ ...prev, type: event.target.value as '' | MaterialTypeType }))}
            >
              {MATERIAL_TYPE_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <label htmlFor="material-order" className="input-label">
              Order
            </label>
            <input
              id="material-order"
              type="number"
              value={form.order}
              onChange={(event) => setForm((prev) => ({ ...prev, order: event.target.value }))}
              placeholder="e.g. 1"
              className="input-base"
            />
          </div>
        </div>
        <div className="flex justify-end gap-3 border-t border-slate-100 pt-4">
          <button
            type="button"
            onClick={onClose}
            disabled={isPending}
            className="btn-secondary px-4 py-2"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={isPending}
            className="btn-primary px-4 py-2"
          >
            {isPending ? 'Saving…' : material ? 'Save Changes' : 'Add Material'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
