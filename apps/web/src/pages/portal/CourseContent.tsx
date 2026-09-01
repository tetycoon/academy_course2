import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { StatusBadge } from '@/components/admin/StatusBadge';
import { Skeleton } from '@/components/ui/Skeleton';
import { Icon, type IconName } from '@/components/ui/Icon';
import { useToast } from '@/components/ui/Toast';
import { ProgressRing } from '@/components/portal/ProgressRing';
import { Reveal } from '@/components/motion/Reveal';
import { useReducedMotion } from '@/hooks/use-reduced-motion';
import {
  useCourseMaterials,
  useCourseSessions,
  useCourseVideos,
  useMaterialDownload,
  useMyEnrollments,
  useSaveWatchProgress,
} from '@/hooks/use-portal';
import { formatDateTime, resolveMediaUrl } from '@/lib/format';

type Tab = 'videos' | 'sessions' | 'materials';

const TABS: { value: Tab; label: string; icon: IconName }[] = [
  { value: 'videos', label: 'Recorded videos', icon: 'video' },
  { value: 'sessions', label: 'Live sessions', icon: 'calendar' },
  { value: 'materials', label: 'Materials', icon: 'download' },
];

/** Maps a material type to an icon so the list reads at a glance. */
function materialIcon(type: string | null): IconName {
  if (!type) return 'book';
  const value = type.toLowerCase();
  if (value.includes('video')) return 'video';
  if (value.includes('link')) return 'arrow-right';
  if (value.includes('zip')) return 'layers';
  return 'book';
}

function youtubeEmbedUrl(url: string) {
  try {
    const parsed = new URL(url);
    const videoId =
      parsed.hostname === 'youtu.be'
        ? parsed.pathname.slice(1)
        : parsed.searchParams.get('v') ??
          (parsed.pathname.startsWith('/embed/')
            ? parsed.pathname.split('/')[2]
            : null);
    return videoId
      ? `https://www.youtube-nocookie.com/embed/${videoId}?rel=0&modestbranding=1&controls=0&disablekb=1`
      : null;
  } catch {
    return null;
  }
}

export default function CourseContent() {
  const { id = '' } = useParams<{ id: string }>();
  const toast = useToast();
  const enrollments = useMyEnrollments();
  const reducedMotion = useReducedMotion();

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
  const videoFrameRef = useRef<HTMLDivElement | null>(null);
  const lastAllowedTimeRef = useRef(0);
  const lastSavedTimeRef = useRef(0);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const videoList = useMemo(() => videos.data?.data ?? [], [videos.data]);
  const selectedVideo = useMemo(
    () => videoList.find((video) => video.id === selectedVideoId) ?? null,
    [videoList, selectedVideoId],
  );
  const selectedYoutubeEmbed = selectedVideo ? youtubeEmbedUrl(selectedVideo.videoUrl) : null;

  useEffect(() => {
    if (!selectedVideo && videoList.length > 0) {
      const resumed = videoList.find((video) => video.watchProgress) ?? videoList[0];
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
      {
        videoId: selectedVideoId,
        input: {
          secondsWatched: Math.floor(secondsWatched),
          completed,
          durationSeconds: videoRef.current ? Math.floor(videoRef.current.duration) : undefined,
        },
      },
      {
        onError: () => toast.error('Failed to save progress'),
      },
    );
  };

  useEffect(() => {
    const video = videoRef.current;
    if (!video || !selectedVideoId) return;

    const saveCheckpoint = () => {
      if (
        !video.paused &&
        video.currentTime - lastSavedTimeRef.current >= 10
      ) {
        lastSavedTimeRef.current = video.currentTime;
        handleSaveProgress(video.currentTime);
      }
    };

    video.addEventListener('timeupdate', saveCheckpoint);
    return () => video.removeEventListener('timeupdate', saveCheckpoint);
  }, [selectedVideoId]);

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
    (session) => session.status === 'SCHEDULED' || session.status === 'LIVE',
  );
  const pastSessions = (sessions.data?.data ?? []).filter(
    (session) => session.status === 'COMPLETED' || session.status === 'CANCELLED',
  );

  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullscreen(document.fullscreenElement === videoFrameRef.current);
    };
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', handleFullscreenChange);
  }, []);

  const toggleFullscreen = () => {
    if (document.fullscreenElement) {
      void document.exitFullscreen();
    } else {
      void videoFrameRef.current?.requestFullscreen();
    }
  };

  const handleDownload = (materialId: string) => {
    download.mutate(materialId, {
      onSuccess: (data) => {
        window.open(resolveMediaUrl(data.fileUrl), '_blank', 'noopener');
      },
      onError: () => toast.error('Failed to get download link'),
    });
  };

  if (enrollments.isLoading) {
    return (
      <div className="space-y-5">
        <Skeleton className="h-48 w-full rounded-surface" variant="rectangular" />
        <Skeleton className="h-80 w-full rounded-surface" variant="rectangular" />
      </div>
    );
  }

  if (!enrollment) {
    return (
      <div className="card-surface p-14 text-center">
        <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-panel bg-slate-50 text-slate-300">
          <Icon name="search" size={26} />
        </span>
        <p className="mt-5 text-lg font-semibold text-slate-900">Course enrollment not found</p>
        <Link to="/portal/my-courses" className="btn-primary mt-7 px-6 py-3">
          Back to My Courses
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <Link
        to="/portal/my-courses"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 transition-colors hover:text-brand-700"
      >
        <Icon name="arrow-right" size={15} className="rotate-180" />
        My Courses
      </Link>

      {/* ---------------- Course header ---------------- */}
      <Reveal distance={16}>
        <section className="card-elevated flex flex-col gap-6 overflow-hidden p-5 sm:flex-row sm:items-center">
          <div className="h-36 w-full shrink-0 overflow-hidden rounded-panel bg-gradient-brand sm:w-56">
            {enrollment.course.banner ? (
              <img
                src={resolveMediaUrl(enrollment.course.banner)}
                alt=""
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center p-4">
                <span className="line-clamp-3 text-center text-sm font-bold text-white/95">
                  {enrollment.course.title}
                </span>
              </div>
            )}
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
                {enrollment.course.title}
              </h1>
              <StatusBadge status={enrollment.status} />
            </div>

            <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1.5 text-sm text-slate-500">
              {enrollment.plan && (
                <span className="inline-flex items-center gap-1.5">
                  <Icon name="layers" size={14} className="text-slate-400" />
                  {enrollment.plan.planName} plan
                </span>
              )}
              {enrollment.trainer && (
                <span className="inline-flex items-center gap-1.5">
                  <Icon name="academic" size={14} className="text-slate-400" />
                  {enrollment.trainer.name}
                </span>
              )}
              {enrollment.batch && (
                <span className="inline-flex items-center gap-1.5">
                  <Icon name="calendar" size={14} className="text-slate-400" />
                  {enrollment.batch.name}
                  {enrollment.batch.slotTime ? ` · ${enrollment.batch.slotTime}` : ''}
                </span>
              )}
            </div>

            <div className="mt-4 max-w-sm">
              <div className="mb-1.5 flex justify-between text-xs">
                <span className="text-slate-500">
                  {enrollment.watchedVideos} of {enrollment.totalVideos} lessons watched
                </span>
                <span className="font-bold tabular-nums text-brand-600">
                  {enrollment.progress}%
                </span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                <div
                  className="h-full rounded-full bg-gradient-brand transition-[width] duration-700 ease-emphasized"
                  style={{ width: `${Math.max(2, enrollment.progress)}%` }}
                />
              </div>
            </div>
          </div>

          <div className="hidden shrink-0 sm:block">
            <ProgressRing value={enrollment.progress} size={104} thickness={8} caption="done" />
          </div>
        </section>
      </Reveal>

      {/* ---------------- Tabs ---------------- */}
      <div
        className="flex w-full gap-1.5 overflow-x-auto rounded-panel border border-slate-200/70 bg-white p-1.5 shadow-soft no-scrollbar"
        role="tablist"
      >
        {TABS.map((item) => {
          const isActive = tab === item.value;
          return (
            <button
              key={item.value}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => setTab(item.value)}
              className={`relative shrink-0 rounded-soft px-4 py-2.5 text-sm font-medium transition-colors ${
                isActive ? 'text-white' : 'text-slate-600 hover:text-brand-700'
              }`}
            >
              {isActive && (
                <motion.span
                  layoutId={reducedMotion ? undefined : 'portal-tab'}
                  className="absolute inset-0 rounded-soft bg-gradient-brand shadow-[0_6px_16px_rgba(37,99,235,0.26)]"
                  transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
                />
              )}
              <span className="relative inline-flex items-center gap-2">
                <Icon name={item.icon} size={15} />
                {item.label}
              </span>
            </button>
          );
        })}
      </div>

      {/* ---------------- Videos ---------------- */}
      {tab === 'videos' && (
        <section className="grid gap-6 lg:grid-cols-3">
          <div className="lg:col-span-2">
            {videos.isLoading ? (
              <Skeleton className="aspect-video w-full rounded-surface" variant="rectangular" />
            ) : selectedVideo ? (
              <div className="space-y-4">
                {/* Glass frame around a completely standard HTML5 player */}
                <div
                  ref={videoFrameRef}
                  className="overflow-hidden rounded-surface border border-slate-900/10 bg-slate-950 p-1.5 shadow-depth [&:fullscreen]:flex [&:fullscreen]:items-center [&:fullscreen]:rounded-none [&:fullscreen]:border-0 [&:fullscreen]:p-0"
                >
                  {selectedYoutubeEmbed ? (
                    <iframe
                      src={selectedYoutubeEmbed}
                      title={selectedVideo.title}
                      className="aspect-video w-full rounded-panel bg-black"
                      allow="accelerometer; autoplay; encrypted-media; picture-in-picture"
                      allowFullScreen
                    />
                  ) : (
                  <video
                    key={selectedVideo.id}
                    ref={videoRef}
                    src={resolveMediaUrl(selectedVideo.videoUrl)}
                    playsInline
                    className="aspect-video w-full rounded-panel bg-black"
                    onLoadedMetadata={(event) => {
                      const saved = selectedVideo.watchProgress?.secondsWatched ?? 0;
                      event.currentTarget.currentTime = saved;
                      lastAllowedTimeRef.current = saved;
                      lastSavedTimeRef.current = saved;
                    }}
                    onTimeUpdate={(event) => {
                      lastAllowedTimeRef.current = event.currentTarget.currentTime;
                    }}
                    onSeeking={(event) => {
                      if (event.currentTarget.currentTime > lastAllowedTimeRef.current + 1) {
                        event.currentTarget.currentTime = lastAllowedTimeRef.current;
                        toast.error('Forward seeking is disabled for completion-tracked lessons.');
                      }
                    }}
                    onPause={(event) =>
                      handleSaveProgress(Math.floor(event.currentTarget.currentTime), false)
                    }
                    onEnded={(event) =>
                      handleSaveProgress(Math.floor(event.currentTarget.currentTime), true)
                    }
                  />
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-semibold text-slate-900">{selectedVideo.title}</p>
                    <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-sm text-slate-500">
                      {selectedVideo.moduleName && <span>{selectedVideo.moduleName}</span>}
                      <span>· {selectedVideo.duration ?? '—'}</span>
                      {selectedVideo.watchProgress?.completed && (
                        <span className="inline-flex items-center gap-1 text-emerald-600">
                          <Icon name="check-circle" size={13} />
                          Completed
                        </span>
                      )}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    {selectedYoutubeEmbed ? (
                      <p className="text-xs text-amber-700">YouTube videos can be viewed here, but must be uploaded as course video files for verified, no-skip certificate completion.</p>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            if (videoRef.current) {
                              videoRef.current.currentTime = Math.max(0, videoRef.current.currentTime - 10);
                            }
                          }}
                          className="btn-secondary px-4 py-2 text-xs"
                        >
                          Back 10s
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (videoRef.current) {
                              videoRef.current.currentTime = 0;
                              void videoRef.current.play();
                            }
                          }}
                          className="btn-secondary px-4 py-2 text-xs"
                        >
                          Restart
                        </button>
                      </>
                    )}
                    <button
                      type="button"
                      onClick={toggleFullscreen}
                      className="btn-secondary flex items-center gap-1.5 px-4 py-2 text-xs"
                      aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
                    >
                      <Icon name={isFullscreen ? 'minimize' : 'expand'} size={14} />
                      {isFullscreen ? 'Exit fullscreen' : 'Fullscreen'}
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <div className="flex aspect-video w-full items-center justify-center rounded-surface border border-dashed border-slate-200 bg-white text-sm text-slate-500">
                Select a lesson to play
              </div>
            )}
          </div>

          {/* Learning timeline: completed → current → not started */}
          <div className="space-y-4">
            {groupedVideos.map(([moduleName, moduleVideos]) => (
              <div key={moduleName} className="panel p-4">
                <h3 className="mb-3 flex items-center gap-2 px-1 text-sm font-semibold text-slate-900">
                  <Icon name="layers" size={15} className="text-slate-400" />
                  {moduleName}
                </h3>
                <ul className="relative">
                  {moduleVideos.map((video, index) => {
                    const isCurrent = selectedVideoId === video.id;
                    const isCompleted = Boolean(video.watchProgress?.completed);
                    const isStarted = Boolean(video.watchProgress);

                    return (
                      <li key={video.id} className="relative">
                        {index < moduleVideos.length - 1 && (
                          <span
                            className={`absolute left-[19px] top-9 h-[calc(100%-1.25rem)] w-0.5 ${
                              isCompleted ? 'bg-emerald-200' : 'bg-slate-100'
                            }`}
                          />
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedVideoId(video.id);
                            setTab('videos');
                          }}
                          aria-current={isCurrent ? 'true' : undefined}
                          className={`flex w-full items-center gap-3 rounded-soft px-2 py-2.5 text-left transition-colors ${
                            isCurrent ? 'bg-brand-50' : 'hover:bg-slate-50'
                          }`}
                        >
                          <span
                            className={`relative z-10 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[10px] font-bold ring-4 ring-white ${
                              isCompleted
                                ? 'bg-emerald-500 text-white'
                                : isCurrent
                                  ? 'bg-violet-500 text-white'
                                  : isStarted
                                    ? 'border-2 border-brand-400 bg-white text-brand-600'
                                    : 'border-2 border-slate-200 bg-white text-slate-300'
                            }`}
                          >
                            {isCompleted ? <Icon name="check" size={11} /> : index + 1}
                          </span>
                          <div className="min-w-0 flex-1">
                            <p
                              className={`truncate text-sm font-medium ${
                                isCurrent ? 'text-brand-700' : 'text-slate-800'
                              }`}
                            >
                              {video.title}
                            </p>
                            <p className="text-xs text-slate-400">{video.duration ?? '—'}</p>
                          </div>
                          {isCurrent && (
                            <Icon name="play" size={13} className="shrink-0 text-violet-500" />
                          )}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* ---------------- Sessions ---------------- */}
      {tab === 'sessions' && (
        <section className="space-y-6">
          <div>
            <h2 className="mb-3 text-base font-semibold text-slate-900">Upcoming sessions</h2>
            {sessions.isLoading ? (
              <Skeleton className="h-24 w-full rounded-surface" variant="rectangular" />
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
                      className={`flex flex-wrap items-center justify-between gap-4 rounded-surface border bg-white p-5 shadow-soft transition-all duration-300 ${
                        isLive
                          ? 'border-red-200 shadow-[0_0_0_3px_rgba(239,68,68,0.06)]'
                          : 'border-slate-200/70 hover:border-brand-200 hover:shadow-lift'
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="flex items-center gap-2 font-semibold text-slate-900">
                          {isLive && (
                            <span className="inline-flex items-center gap-1.5 rounded-full bg-red-50 px-2 py-0.5 text-[11px] font-bold uppercase tracking-wide text-red-600">
                              <span className="relative flex h-1.5 w-1.5">
                                <span className="absolute inline-flex h-full w-full animate-pulse-ring rounded-full bg-red-400" />
                                <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-red-500" />
                              </span>
                              Live
                            </span>
                          )}
                          {session.title}
                        </p>
                        <p className="mt-1 text-sm text-slate-500">
                          {formatDateTime(session.scheduledAt)}
                          {session.trainer ? ` · ${session.trainer.name}` : ''}
                        </p>
                        <span className="mt-2 inline-block">
                          <StatusBadge status={session.status} />
                        </span>
                      </div>
                      <a
                        href={session.meetingLink}
                        target="_blank"
                        rel="noreferrer"
                        className={
                          isLive
                            ? 'btn-primary shrink-0 px-5 py-2.5 text-sm'
                            : 'btn pointer-events-none shrink-0 border border-slate-200 px-5 py-2.5 text-sm text-slate-400'
                        }
                      >
                        {isLive ? 'Join Session' : 'Link available at start'}
                      </a>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="card-surface p-10 text-center text-sm text-slate-500">
                No upcoming sessions.
              </p>
            )}
          </div>

          <div>
            <h2 className="mb-3 text-base font-semibold text-slate-900">Past sessions</h2>
            {pastSessions.length > 0 ? (
              <ul className="table-shell divide-y divide-slate-100">
                {pastSessions.map((session) => (
                  <li
                    key={session.id}
                    className="flex flex-wrap items-center justify-between gap-3 px-5 py-4"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-medium text-slate-900">{session.title}</p>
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

      {/* ---------------- Materials ---------------- */}
      {tab === 'materials' && (
        <section className="table-shell">
          {materials.isLoading ? (
            <div className="space-y-3 p-5">
              <Skeleton className="h-14 w-full rounded-panel" variant="rectangular" />
              <Skeleton className="h-14 w-full rounded-panel" variant="rectangular" />
            </div>
          ) : materials.data && materials.data.length > 0 ? (
            <ul className="divide-y divide-slate-100">
              {materials.data.map((material) => (
                <li
                  key={material.id}
                  className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 transition-colors hover:bg-brand-50/40"
                >
                  <div className="flex min-w-0 items-center gap-3.5">
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-panel bg-brand-50 text-brand-600">
                      <Icon name={materialIcon(material.type)} size={19} />
                    </span>
                    <div className="min-w-0">
                      <p className="truncate font-medium text-slate-900">{material.title}</p>
                      <p className="text-xs uppercase tracking-wide text-slate-400">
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
                    className="btn-soft shrink-0"
                  >
                    <Icon name="download" size={15} />
                    {download.isPending ? 'Preparing…' : 'Download'}
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="p-12 text-center text-sm text-slate-500">
              No materials available for this course.
            </p>
          )}
        </section>
      )}
    </div>
  );
}
