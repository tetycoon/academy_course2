import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { StatusBadge } from '@/components/admin/StatusBadge';
import { Skeleton } from '@/components/ui/Skeleton';
import { useToast } from '@/components/ui/Toast';
import {
  useCourseMaterials,
  useCourseSessions,
  useCourseVideos,
  useMaterialDownload,
  useMyEnrollments,
  useSaveWatchProgress,
} from '@/hooks/use-portal';
import { formatDateTime } from '@/lib/format';

type Tab = 'videos' | 'sessions' | 'materials';

export default function CourseContent() {
  const { id = '' } = useParams<{ id: string }>();
  const toast = useToast();
  const enrollments = useMyEnrollments();

  const enrollment = enrollments.data?.data.find((item) => item.id === id);
  const courseId = enrollment?.courseId;

  const videos = useCourseVideos(courseId);
  const sessions = useCourseSessions(courseId);
  const materials = useCourseMaterials(courseId);
  const saveProgress = useSaveWatchProgress();
  const download = useMaterialDownload();

  const [tab, setTab] = useState<Tab>('videos');
  const [selectedVideoId, setSelectedVideoId] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  const videoList = useMemo(() => videos.data?.data ?? [], [videos.data]);
  const selectedVideo = useMemo(
    () => videoList.find((video) => video.id === selectedVideoId) ?? null,
    [videoList, selectedVideoId],
  );

  useEffect(() => {
    if (!selectedVideo && videoList.length > 0) {
      const resumed =
        videoList.find((video) => video.watchProgress) ?? videoList[0];
      setSelectedVideoId(resumed.id);
    }
  }, [selectedVideo, videoList]);

  useEffect(() => {
    if (selectedVideo?.watchProgress && videoRef.current) {
      const target = selectedVideo.watchProgress.secondsWatched;
      if (target > 5) {
        videoRef.current.currentTime = target;
      }
    }
  }, [selectedVideo]);

  const handleSaveProgress = (secondsWatched: number, completed = false) => {
    if (!courseId || !selectedVideoId) {
      return;
    }
    saveProgress.mutate(
      { videoId: selectedVideoId, input: { secondsWatched, completed } },
      {
        onError: () => toast.error('Failed to save progress'),
      },
    );
  };

  const groupedVideos = useMemo(() => {
    const groups = new Map<string, typeof videoList>();
    for (const video of videoList) {
      const key = video.moduleName ?? 'Videos';
      const current = groups.get(key) ?? [];
      current.push(video);
      groups.set(key, current);
    }
    return Array.from(groups.entries());
  }, [videoList]);

  const now = Date.now();
  const upcomingSessions = (sessions.data?.data ?? []).filter(
    (session) =>
      session.status === 'SCHEDULED' || session.status === 'LIVE',
  );
  const pastSessions = (sessions.data?.data ?? []).filter(
    (session) =>
      session.status === 'COMPLETED' || session.status === 'CANCELLED',
  );

  const handleDownload = (materialId: string) => {
    download.mutate(materialId, {
      onSuccess: (data) => {
        window.open(data.fileUrl, '_blank', 'noopener');
      },
      onError: () => toast.error('Failed to get download link'),
    });
  };

  if (enrollments.isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-48 w-full rounded-2xl" />
        <Skeleton className="h-80 w-full rounded-2xl" />
      </div>
    );
  }

  if (!enrollment) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center">
        <p className="text-lg font-medium text-slate-900">
          Course enrollment not found
        </p>
        <Link
          to="/portal/my-courses"
          className="btn mt-6 bg-brand-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-brand-700"
        >
          Back to My Courses
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <Link
        to="/portal/my-courses"
        className="text-sm font-medium text-brand-600 hover:underline"
      >
        ← My Courses
      </Link>

      <section className="flex flex-col gap-4 overflow-hidden rounded-2xl border border-slate-200 bg-white p-5 shadow-card sm:flex-row">
        <div className="h-36 w-full shrink-0 overflow-hidden rounded-xl bg-gradient-to-br from-brand-600 to-indigo-700 sm:w-56">
          {enrollment.course.banner ? (
            <img
              src={enrollment.course.banner}
              alt={enrollment.course.title}
              className="h-full w-full object-cover"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center p-4">
              <span className="text-center text-sm font-bold text-white/90">
                {enrollment.course.title}
              </span>
            </div>
          )}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl font-bold text-slate-900">
              {enrollment.course.title}
            </h1>
            <StatusBadge status={enrollment.status} />
          </div>
          <p className="mt-1 text-sm text-slate-500">
            {enrollment.plan ? `${enrollment.plan.planName} plan` : 'Plan'}
            {enrollment.trainer
              ? ` · Trainer: ${enrollment.trainer.name}`
              : ''}
          </p>
          {enrollment.batch && (
            <p className="mt-1 text-sm text-slate-500">
              Batch: {enrollment.batch.name}
              {enrollment.batch.slotTime ? ` (${enrollment.batch.slotTime})` : ''}
            </p>
          )}
          <div className="mt-3 max-w-sm">
            <div className="mb-1 flex justify-between text-xs text-slate-500">
              <span>
                {enrollment.watchedVideos} of {enrollment.totalVideos} videos
                watched
              </span>
              <span className="font-semibold text-brand-600">
                {enrollment.progress}%
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
              <div
                className="h-full rounded-full bg-brand-600 transition-all"
                style={{ width: `${enrollment.progress}%` }}
              />
            </div>
          </div>
        </div>
      </section>

      <div className="flex flex-wrap gap-2">
        {(
          [
            { value: 'videos', label: 'Recorded Videos' },
            { value: 'sessions', label: 'Live Sessions' },
            { value: 'materials', label: 'Materials' },
          ] as { value: Tab; label: string }[]
        ).map((item) => (
          <button
            key={item.value}
            type="button"
            onClick={() => setTab(item.value)}
            className={`rounded-full px-4 py-1.5 text-sm font-medium transition-colors ${
              tab === item.value
                ? 'bg-brand-600 text-white'
                : 'border border-slate-300 text-slate-600 hover:bg-slate-50'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {tab === 'videos' && (
        <section className="grid gap-6 lg:grid-cols-3">
          <div className="lg:col-span-2">
            {videos.isLoading ? (
              <Skeleton className="aspect-video w-full rounded-2xl" />
            ) : selectedVideo ? (
              <div className="space-y-3">
                <video
                  key={selectedVideo.id}
                  ref={videoRef}
                  src={selectedVideo.videoUrl}
                  controls
                  playsInline
                  className="aspect-video w-full rounded-2xl bg-black"
                  onPause={(event) =>
                    handleSaveProgress(
                      Math.floor(event.currentTarget.currentTime),
                      false,
                    )
                  }
                  onEnded={(event) =>
                    handleSaveProgress(
                      Math.floor(event.currentTarget.currentTime),
                      true,
                    )
                  }
                />
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="font-semibold text-slate-900">
                      {selectedVideo.title}
                    </p>
                    <p className="text-sm text-slate-500">
                      {selectedVideo.moduleName} · Duration:{' '}
                      {selectedVideo.duration ?? '—'}
                      {selectedVideo.watchProgress &&
                        selectedVideo.watchProgress.completed &&
                        ' · Completed'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      if (videoRef.current) {
                        videoRef.current.currentTime = 0;
                        videoRef.current.play();
                      }
                    }}
                    className="btn border border-slate-300 px-4 py-2 text-sm text-slate-700 hover:bg-slate-50"
                  >
                    Restart video
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex aspect-video w-full items-center justify-center rounded-2xl border border-slate-200 bg-slate-50 text-sm text-slate-500">
                Select a video to play
              </div>
            )}
          </div>

          <div className="space-y-4">
            {groupedVideos.map(([moduleName, moduleVideos]) => (
              <div
                key={moduleName}
                className="rounded-2xl border border-slate-200 bg-white p-4 shadow-card"
              >
                <h3 className="mb-2 font-semibold text-slate-900">
                  {moduleName}
                </h3>
                <ul className="divide-y divide-slate-100">
                  {moduleVideos.map((video) => (
                    <li key={video.id}>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedVideoId(video.id);
                          setTab('videos');
                        }}
                        className={`flex w-full items-center gap-3 rounded-lg px-2 py-2.5 text-left transition-colors ${
                          selectedVideoId === video.id
                            ? 'bg-brand-50'
                            : 'hover:bg-slate-50'
                        }`}
                      >
                        {video.watchProgress?.completed ? (
                          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-500 text-xs font-bold text-white">
                            ✓
                          </span>
                        ) : video.watchProgress ? (
                          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 border-brand-500 text-xs text-brand-600">
                            ▶
                          </span>
                        ) : (
                          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 border-slate-300 text-xs text-slate-400">
                            ▶
                          </span>
                        )}
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium text-slate-800">
                            {video.title}
                          </p>
                          <p className="text-xs text-slate-500">
                            {video.duration ?? '—'}
                          </p>
                        </div>
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </section>
      )}

      {tab === 'sessions' && (
        <section className="space-y-6">
          <div>
            <h2 className="mb-3 font-semibold text-slate-900">
              Upcoming Sessions
            </h2>
            {sessions.isLoading ? (
              <Skeleton className="h-24 w-full rounded-2xl" />
            ) : upcomingSessions.length > 0 ? (
              <ul className="space-y-3">
                {upcomingSessions.map((session) => {
                  const isLive =
                    session.status === 'LIVE' ||
                    (now >= new Date(session.scheduledAt).getTime() - 10 * 60 * 1000 &&
                      session.status === 'SCHEDULED');
                  return (
                    <li
                      key={session.id}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-card"
                    >
                      <div>
                        <p className="font-medium text-slate-900">
                          {session.title}
                        </p>
                        <p className="text-sm text-slate-500">
                          {formatDateTime(session.scheduledAt)}
                          {session.trainer
                            ? ` · Trainer: ${session.trainer.name}`
                            : ''}
                        </p>
                        <span className="mt-1 inline-block">
                          <StatusBadge status={session.status} />
                        </span>
                      </div>
                      <a
                        href={session.meetingLink}
                        target="_blank"
                        rel="noreferrer"
                        className={`btn px-4 py-2 text-sm font-medium ${
                          isLive
                            ? 'bg-brand-600 text-white hover:bg-brand-700'
                            : 'pointer-events-none border border-slate-200 text-slate-400'
                        }`}
                      >
                        {isLive ? 'Join Session' : 'Link available at start'}
                      </a>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
                No upcoming sessions.
              </p>
            )}
          </div>

          <div>
            <h2 className="mb-3 font-semibold text-slate-900">Past Sessions</h2>
            {pastSessions.length > 0 ? (
              <ul className="divide-y divide-slate-100 rounded-2xl border border-slate-200 bg-white shadow-card">
                {pastSessions.map((session) => (
                  <li
                    key={session.id}
                    className="flex flex-wrap items-center justify-between gap-3 px-5 py-4"
                  >
                    <div>
                      <p className="font-medium text-slate-900">
                        {session.title}
                      </p>
                      <p className="text-sm text-slate-500">
                        {formatDateTime(session.scheduledAt)}
                      </p>
                    </div>
                    <StatusBadge status={session.status} />
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-slate-500">No past sessions yet.</p>
            )}
          </div>
        </section>
      )}

      {tab === 'materials' && (
        <section className="rounded-2xl border border-slate-200 bg-white shadow-card">
          {materials.isLoading ? (
            <div className="space-y-3 p-5">
              <Skeleton className="h-14 w-full" />
              <Skeleton className="h-14 w-full" />
            </div>
          ) : materials.data && materials.data.data.length > 0 ? (
            <ul className="divide-y divide-slate-100">
              {materials.data.data.map((material) => (
                <li
                  key={material.id}
                  className="flex flex-wrap items-center justify-between gap-3 px-5 py-4"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-sm font-bold text-brand-600">
                      {material.type ?? 'FILE'}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate font-medium text-slate-900">
                        {material.title}
                      </p>
                      <p className="text-xs text-slate-500">
                        {material.type ?? 'File'}
                        {material.fileSize
                          ? ` · ${Math.round(material.fileSize / 1024)} KB`
                          : ''}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDownload(material.id)}
                    disabled={download.isPending}
                    className="btn bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700 disabled:opacity-50"
                  >
                    {download.isPending ? 'Preparing…' : 'Download'}
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="p-10 text-center text-sm text-slate-500">
              No materials available for this course.
            </p>
          )}
        </section>
      )}
    </div>
  );
}
