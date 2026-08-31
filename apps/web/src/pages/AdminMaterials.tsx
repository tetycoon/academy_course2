import { useEffect, useState } from 'react';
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
import { useAdminCourseVideos, useAdminVideoMutations } from '@/hooks/use-admin-videos';
import {
  useAdminCourseMaterials,
  useAdminMaterialMutations,
} from '@/hooks/use-admin-materials';
import { FileUploadInput } from '@/components/admin/FileUploadInput';
import { resolveMediaUrl } from '@/lib/format';
import type {
  AdminMaterial,
  AdminVideo,
  CreateMaterialInput,
  CreateVideoInput,
  MaterialTypeType,
} from '@/types';

type Tab = 'videos' | 'materials';

const TABS: { value: Tab; label: string; icon: IconName }[] = [
  { value: 'videos', label: 'Recorded Videos', icon: 'video' },
  { value: 'materials', label: 'Materials', icon: 'download' },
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
  const videoMutations = useAdminVideoMutations();
  const materialMutations = useAdminMaterialMutations();

  const [videoFormOpen, setVideoFormOpen] = useState(false);
  const [editingVideo, setEditingVideo] = useState<AdminVideo | null>(null);
  const [deleteVideoTarget, setDeleteVideoTarget] = useState<AdminVideo | null>(null);

  const [materialFormOpen, setMaterialFormOpen] = useState(false);
  const [editingMaterial, setEditingMaterial] = useState<AdminMaterial | null>(null);
  const [deleteMaterialTarget, setDeleteMaterialTarget] = useState<AdminMaterial | null>(null);

  const selectedCourse = courses.data?.data.find((course) => course.id === courseId);
  const videoCount = videos.data?.length ?? 0;
  const materialCount = materials.data?.length ?? 0;

  return (
    <div>
      <AdminPageHeader
        title="Course Content"
        subtitle="Manage recorded videos and downloadable materials per course."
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
              Choose a course above to manage its recorded lessons and downloadable materials.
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
                {materialCount === 1 ? 'material' : 'materials'}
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
                  } else {
                    setEditingMaterial(null);
                    setMaterialFormOpen(true);
                  }
                }}
                className="btn-primary shrink-0 px-4 py-2"
              >
                {tab === 'videos' ? 'Add Video' : 'Add Material'}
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
                      <th className="px-5 py-3 text-right font-medium text-slate-600">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {videos.isLoading && (
                      <tr>
                        <td colSpan={6} className="px-5 py-4">
                          <Skeleton className="h-5 w-full" />
                        </td>
                      </tr>
                    )}
                    {videos.isError && (
                      <tr>
                        <td colSpan={6} className="px-5 py-10 text-center text-slate-500">
                          Failed to load videos.
                        </td>
                      </tr>
                    )}
                    {!videos.isLoading && !videos.isError && videos.data && videos.data.length === 0 && (
                      <EmptyState
                        colSpan={6}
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
                                <a
                                  href={resolveMediaUrl(video.videoUrl)}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="text-xs text-brand-600 hover:underline"
                                >
                                  Open
                                </a>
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
                      <th className="px-5 py-3.5">Type</th>
                      <th className="px-5 py-3.5">Size</th>
                      <th className="px-5 py-3.5">Order</th>
                      <th className="px-5 py-3 text-right font-medium text-slate-600">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {materials.isLoading && (
                      <tr>
                        <td colSpan={5} className="px-5 py-4">
                          <Skeleton className="h-5 w-full" />
                        </td>
                      </tr>
                    )}
                    {materials.isError && (
                      <tr>
                        <td colSpan={5} className="px-5 py-10 text-center text-slate-500">
                          Failed to load materials.
                        </td>
                      </tr>
                    )}
                    {!materials.isLoading &&
                      !materials.isError &&
                      materials.data &&
                      materials.data.length === 0 && (
                        <EmptyState
                          colSpan={5}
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
                                <a
                                  href={resolveMediaUrl(material.fileUrl)}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="text-xs text-brand-600 hover:underline"
                                >
                                  Open
                                </a>
                              </div>
                            </div>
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
          onClose={() => setMaterialFormOpen(false)}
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

  useEffect(() => {
    if (video) {
      setForm({
        moduleName: video.moduleName ?? '',
        title: video.title,
        videoUrl: video.videoUrl,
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

  const isPending = mutations.createVideo.isPending || mutations.updateVideo.isPending;

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();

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
    const onError = () => toast.error('Something went wrong. Please try again.');

    if (video) {
      mutations.updateVideo.mutate({ id: video.id, input }, { onSuccess, onError });
    } else {
      mutations.createVideo.mutate(input, { onSuccess, onError });
    }
  };

  return (
    <Modal open onClose={onClose} title={video ? 'Edit Video' : 'Add Video'} maxWidth="max-w-xl">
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
        />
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
  onClose: () => void;
}

function MaterialFormModal({ courseId, material, onClose }: MaterialFormModalProps) {
  const toast = useToast();
  const mutations = useAdminMaterialMutations();
  const [form, setForm] = useState({
    title: '',
    fileUrl: '',
    type: '' as '' | MaterialTypeType,
    order: '',
  });

  useEffect(() => {
    if (material) {
      setForm({
        title: material.title,
        fileUrl: material.fileUrl,
        type: material.type ?? '',
        order: material.order != null ? String(material.order) : '',
      });
    } else {
      setForm({ title: '', fileUrl: '', type: '', order: '' });
    }
  }, [material]);

  const isPending =
    mutations.createMaterial.isPending || mutations.updateMaterial.isPending;

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();

    const input: CreateMaterialInput = {
      courseId,
      title: form.title,
      fileUrl: form.fileUrl,
      type: form.type || undefined,
      order: form.order ? Number(form.order) : undefined,
    };

    const onSuccess = () => {
      toast.success(material ? 'Material updated' : 'Material added');
      onClose();
    };
    const onError = () => toast.error('Something went wrong. Please try again.');

    if (material) {
      mutations.updateMaterial.mutate({ id: material.id, input }, { onSuccess, onError });
    } else {
      mutations.createMaterial.mutate(input, { onSuccess, onError });
    }
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={material ? 'Edit Material' : 'Add Material'}
      maxWidth="max-w-xl"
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
        <FileUploadInput
          label="File URL"
          value={form.fileUrl}
          onChange={(url) => setForm((prev) => ({ ...prev, fileUrl: url }))}
          accept=".pdf,.doc,.docx,.zip,.txt"
        />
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
