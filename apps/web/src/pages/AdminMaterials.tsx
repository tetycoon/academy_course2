import { useEffect, useState } from 'react';
import { AdminPageHeader } from '@/components/admin/AdminPageHeader';
import { Select } from '@/components/admin/Select';
import { StatusBadge } from '@/components/admin/StatusBadge';
import { Modal } from '@/components/ui/Modal';
import { ConfirmDialog } from '@/components/admin/ConfirmDialog';
import { Skeleton } from '@/components/ui/Skeleton';
import { useToast } from '@/components/ui/Toast';
import { useAdminCourses } from '@/hooks/use-admin-courses';
import { useAdminCourseVideos, useAdminVideoMutations } from '@/hooks/use-admin-videos';
import {
  useAdminCourseMaterials,
  useAdminMaterialMutations,
} from '@/hooks/use-admin-materials';
import { FileUploadInput } from '@/components/admin/FileUploadInput';
import type {
  AdminMaterial,
  AdminVideo,
  CreateMaterialInput,
  CreateVideoInput,
  MaterialTypeType,
} from '@/types';

type Tab = 'videos' | 'materials';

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

  return (
    <div>
      <AdminPageHeader
        title="Course Content"
        subtitle="Manage recorded videos and downloadable materials per course."
        actions={
          <div className="flex items-center gap-3">
            <Select value={courseId} onChange={(event) => setCourseId(event.target.value)}>
              <option value="">Select a course…</option>
              {courses.data?.data.map((course) => (
                <option key={course.id} value={course.id}>
                  {course.title}
                </option>
              ))}
            </Select>
            {courseId && (
              <button
                type="button"
                onClick={() => {
                  setEditingVideo(null);
                  setVideoFormOpen(true);
                }}
                className="btn bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700"
              >
                Add Video
              </button>
            )}
          </div>
        }
      />

      {!courseId ? (
        <div className="rounded-2xl border border-slate-200 bg-white py-16 text-center shadow-card">
          <p className="text-slate-500">Select a course to manage its content.</p>
        </div>
      ) : (
        <>
          <div className="mb-6 flex gap-2">
            {(
              [
                { value: 'videos', label: 'Recorded Videos' },
                { value: 'materials', label: 'Materials' },
              ] as { value: Tab; label: string }[]
            ).map((item) => (
              <button
                key={item.value}
                type="button"
                onClick={() => setTab(item.value)}
                className={`btn rounded-lg px-4 py-2 text-sm font-medium ${
                  tab === item.value
                    ? 'bg-brand-600 text-white'
                    : 'border border-slate-300 text-slate-700 hover:bg-slate-50'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          {tab === 'videos' ? (
            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-card">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-slate-200 bg-slate-50">
                    <tr>
                      <th className="px-5 py-3 font-medium text-slate-600">Video</th>
                      <th className="px-5 py-3 font-medium text-slate-600">Module</th>
                      <th className="px-5 py-3 font-medium text-slate-600">Duration</th>
                      <th className="px-5 py-3 font-medium text-slate-600">Order</th>
                      <th className="px-5 py-3 font-medium text-slate-600">Free</th>
                      <th className="px-5 py-3 text-right font-medium text-slate-600">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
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
                      <tr>
                        <td colSpan={6} className="px-5 py-10 text-center text-slate-500">
                          No videos yet for this course.
                        </td>
                      </tr>
                    )}
                    {!videos.isLoading &&
                      videos.data?.map((video) => (
                        <tr key={video.id} className="hover:bg-slate-50">
                          <td className="px-5 py-4">
                            <p className="font-medium text-slate-900">{video.title}</p>
                            <a
                              href={video.videoUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="text-xs text-brand-600 hover:underline"
                            >
                              Open
                            </a>
                          </td>
                          <td className="px-5 py-4 text-slate-600">
                            {video.moduleName ?? '—'}
                          </td>
                          <td className="px-5 py-4 text-slate-600">{video.duration ?? '—'}</td>
                          <td className="px-5 py-4 text-slate-600">{video.order ?? '—'}</td>
                          <td className="px-5 py-4">
                            <StatusBadge status={video.isFree ? 'Active' : 'Draft'} />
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
            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-card">
              <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3">
                <h2 className="font-semibold text-slate-900">
                  Materials · {selectedCourse?.title}
                </h2>
                <button
                  type="button"
                  onClick={() => {
                    setEditingMaterial(null);
                    setMaterialFormOpen(true);
                  }}
                  className="btn bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700"
                >
                  Add Material
                </button>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-slate-200 bg-slate-50">
                    <tr>
                      <th className="px-5 py-3 font-medium text-slate-600">Material</th>
                      <th className="px-5 py-3 font-medium text-slate-600">Type</th>
                      <th className="px-5 py-3 font-medium text-slate-600">Size</th>
                      <th className="px-5 py-3 font-medium text-slate-600">Order</th>
                      <th className="px-5 py-3 text-right font-medium text-slate-600">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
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
                        <tr>
                          <td colSpan={5} className="px-5 py-10 text-center text-slate-500">
                            No materials yet for this course.
                          </td>
                        </tr>
                      )}
                    {!materials.isLoading &&
                      materials.data?.map((material) => (
                        <tr key={material.id} className="hover:bg-slate-50">
                          <td className="px-5 py-4">
                            <p className="font-medium text-slate-900">{material.title}</p>
                            <a
                              href={material.fileUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="text-xs text-brand-600 hover:underline"
                            >
                              Open
                            </a>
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
          label="Video URL"
          value={form.videoUrl}
          onChange={(url) => setForm((prev) => ({ ...prev, videoUrl: url }))}
          accept="video/*"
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
            className="btn border border-slate-300 px-4 py-2 text-sm text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={isPending}
            className="btn bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700 disabled:opacity-50"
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
            className="btn border border-slate-300 px-4 py-2 text-sm text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={isPending}
            className="btn bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700 disabled:opacity-50"
          >
            {isPending ? 'Saving…' : material ? 'Save Changes' : 'Add Material'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
