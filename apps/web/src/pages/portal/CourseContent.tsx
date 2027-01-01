import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import Hls from 'hls.js';
import { StatusBadge } from '@/components/admin/StatusBadge';
import { Skeleton } from '@/components/ui/Skeleton';
import { Icon, type IconName } from '@/components/ui/Icon';
import { useToast } from '@/components/ui/Toast';
import { ProgressRing } from '@/components/portal/ProgressRing';
import { CourseQASection } from '@/components/portal/CourseQASection';
import { DeviceLockedNotice } from '@/components/portal/DeviceLockedNotice';
import { readDeviceLock } from '@/hooks/use-device-access';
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
import { usePortalCourseQuizzes } from '@/hooks/use-portal-quizzes';
import { QuizModal } from '@/components/portal/QuizModal';
import { formatDateTime, resolveMediaUrl } from '@/lib/format';
import { customerHttpGet } from '@/lib/customer-axios';
import {
  attachVideoSource,
  shouldRefreshExpiredPlayback,
  type HlsLike,
} from '@/lib/video-playback';
import type { PortalMaterial, PortalQuizItem } from '@/types';

type Tab = 'videos' | 'sessions' | 'materials' | 'quizzes';

/** How much playback may elapse between persisted checkpoints. */
const SAVE_INTERVAL_SECONDS = 10;

/** Speeds offered in the player. */
const PLAYBACK_SPEEDS = [1, 1.25, 1.5] as const;

const TABS: { value: Tab; label: string; icon: IconName }[] = [
  { value: 'videos', label: 'Recorded videos', icon: 'video' },
  { value: 'sessions', label: 'Live sessions', icon: 'calendar' },
  { value: 'materials', label: 'Materials', icon: 'download' },
  { value: 'quizzes', label: 'Quizzes', icon: 'academic' },
];

function formatPlaybackTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const total = Math.floor(seconds);
  const hrs = Math.floor(total / 3600);
  const mins = Math.floor((total % 3600) / 60);
  const secs = total % 60;
  const paddedSecs = secs.toString().padStart(2, '0');
  return hrs > 0 ? `${hrs}:${mins.toString().padStart(2, '0')}:${paddedSecs}` : `${mins}:${paddedSecs}`;
}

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

/** Safari (desktop + iOS) still only exposes the vendor-prefixed Fullscreen API. */
interface PrefixedFullscreenDocument extends Document {
  webkitFullscreenElement?: Element | null;
  webkitExitFullscreen?: () => Promise<void>;
}
interface PrefixedFullscreenElement extends HTMLElement {
  webkitRequestFullscreen?: () => Promise<void>;
}

function fullscreenElement(): Element | null {
  const doc = document as PrefixedFullscreenDocument;
  return doc.fullscreenElement ?? doc.webkitFullscreenElement ?? null;
}

function exitFullscreen(): Promise<void> {
  const doc = document as PrefixedFullscreenDocument;
  if (doc.exitFullscreen) return doc.exitFullscreen();
  if (doc.webkitExitFullscreen) return doc.webkitExitFullscreen();
  return Promise.reject(new Error('Fullscreen is not supported'));
}

function requestFullscreen(element: HTMLElement | null): Promise<void> {
  const el = element as PrefixedFullscreenElement | null;
  if (el?.requestFullscreen) return el.requestFullscreen();
  if (el?.webkitRequestFullscreen) return el.webkitRequestFullscreen();
  return Promise.reject(new Error('Fullscreen is not supported'));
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
  const quizzes = usePortalCourseQuizzes(courseId);
  const saveProgress = useSaveWatchProgress();
  const download = useMaterialDownload();

  const [tab, setTab] = useState<Tab>('videos');
  const [activeQuizId, setActiveQuizId] = useState<string | null>(null);
  const [selectedVideoId, setSelectedVideoId] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const videoFrameRef = useRef<HTMLDivElement | null>(null);
  // Highest playback position ever reached for this video — only ever grows.
  // Rewinding to re-watch a section and then seeking forward again is always
  // allowed up to this mark; only jumping into never-watched territory blocks.
  const furthestWatchedRef = useRef(0);
  const lastSavedTimeRef = useRef(0);
  // Last whole second pushed into React state, so `timeupdate` re-renders at
  // most once per second instead of on every frame.
  const displayedSecondRef = useRef(-1);
  // Guards the one-shot resume seek per loaded source.
  const resumeAppliedRef = useRef(false);
  const lastBlockedSeekToastRef = useRef(0);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [playbackRate, setPlaybackRate] = useState<number>(1);
  const [isBuffering, setIsBuffering] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [playbackUrl, setPlaybackUrl] = useState('');
  const [playbackType, setPlaybackType] = useState<'hls' | 'mp4'>('mp4');
  const [fallbackUrl, setFallbackUrl] = useState('');
  const hlsRef = useRef<HlsLike<HTMLVideoElement> | null>(null);
  const lastLoadedVideoIdRef = useRef<string | null>(null);
  const playbackFetchedAtRef = useRef(0);
  const playbackExpiresInRef = useRef(3600);
  const tokenRefreshAttemptedRef = useRef(false);
  const [isLoadingUrl, setIsLoadingUrl] = useState(false);
  const [playbackError, setPlaybackError] = useState(false);
  const [playbackErrorMessage, setPlaybackErrorMessage] = useState('');
  const [retryNonce, setRetryNonce] = useState(0);
  const [expandedModule, setExpandedModule] = useState<string | null>(null);
  const [isVideoEnded, setIsVideoEnded] = useState(false);

  const videoList = useMemo(() => videos.data?.data ?? [], [videos.data]);
  const selectedVideo = useMemo(
    () => videoList.find((video) => video.id === selectedVideoId) ?? null,
    [videoList, selectedVideoId],
  );
  const selectedYoutubeEmbed = selectedVideo ? youtubeEmbedUrl(selectedVideo.videoUrl) : null;
  const selectedVideoUnavailable = Boolean(
    selectedVideo?.uploadStatus && selectedVideo.uploadStatus !== 'READY',
  );
  const activeVideoId = selectedVideo?.id;

  useEffect(() => {
    if (!selectedVideo && videoList.length > 0) {
      const resumed = videoList.find((video) => video.watchProgress) ?? videoList[0];
      setSelectedVideoId(resumed.id);
    }
  }, [selectedVideo, videoList]);

  // Fetch signed playback URL whenever active lesson changes or retry is clicked
  useEffect(() => {
    let active = true;
    if (!activeVideoId || selectedVideoUnavailable || selectedYoutubeEmbed) {
      setPlaybackUrl('');
      setPlaybackType('mp4');
      setFallbackUrl('');
      setIsLoadingUrl(false);
      setPlaybackError(false);
      setIsPlaying(false);
      setIsBuffering(false);
      return;
    }

    setPlaybackUrl('');
    setPlaybackType('mp4');
    setFallbackUrl('');
    setIsLoadingUrl(true);
    setPlaybackError(false);
    setPlaybackErrorMessage('');
    setIsPlaying(false);
    setIsBuffering(false);
    setIsVideoEnded(false);
    setCurrentTime(0);
    setDuration(0);

    const saved = selectedVideo?.watchProgress?.secondsWatched ?? 0;
    const isSameVideoRetry = lastLoadedVideoIdRef.current === activeVideoId;
    lastLoadedVideoIdRef.current = activeVideoId;
    if (isSameVideoRetry) {
      furthestWatchedRef.current = Math.max(furthestWatchedRef.current, saved);
    } else {
      furthestWatchedRef.current = saved;
      lastSavedTimeRef.current = saved;
      tokenRefreshAttemptedRef.current = false;
    }
    // A new or refreshed source is loading: allow exactly one resume seek for it.
    resumeAppliedRef.current = false;
    displayedSecondRef.current = -1;

    customerHttpGet<{
      type?: 'hls' | 'mp4';
      url: string;
      fallbackUrl?: string;
      expiresIn?: number;
    }>(`/recorded-videos/${activeVideoId}/playback`)
      .then((result) => {
        if (!active) return;
        playbackFetchedAtRef.current = Date.now();
        playbackExpiresInRef.current = result.expiresIn ?? 3600;
        setPlaybackError(false);
        setPlaybackErrorMessage('');
        setPlaybackType(result.type === 'hls' ? 'hls' : 'mp4');
        setFallbackUrl(result.fallbackUrl ?? '');
        setPlaybackUrl(result.url);
        setIsLoadingUrl(false);
      })
      .catch((err) => {
        if (!active) return;
        setIsLoadingUrl(false);
        setPlaybackError(true);
        setPlaybackErrorMessage(
          err?.response?.data?.message || 'Failed to prepare video playback.',
        );
      });

    return () => {
      active = false;
    };
  }, [activeVideoId, selectedVideoUnavailable, selectedYoutubeEmbed, retryNonce]);

  const triggerFallbackOrRefresh = useCallback(
    (mp4Url?: string) => {
      const video = videoRef.current;
      if (video && Number.isFinite(video.currentTime) && video.currentTime > furthestWatchedRef.current) {
        furthestWatchedRef.current = video.currentTime;
      }

      if (
        shouldRefreshExpiredPlayback(
          playbackFetchedAtRef.current,
          playbackExpiresInRef.current,
          tokenRefreshAttemptedRef.current,
        )
      ) {
        tokenRefreshAttemptedRef.current = true;
        resumeAppliedRef.current = false;
        setRetryNonce((n) => n + 1);
        return true;
      }

      if (mp4Url) {
        resumeAppliedRef.current = false;
        setPlaybackType('mp4');
        setPlaybackUrl(mp4Url);
        setFallbackUrl('');
        return true;
      }

      return false;
    },
    [],
  );

  // Attach HLS (via hls.js or native Safari) or MP4 source cleanly without calling load() on empty src
  useEffect(() => {
    hlsRef.current = attachVideoSource<HTMLVideoElement>({
      video: videoRef.current,
      currentHls: hlsRef.current,
      playbackUrl,
      playbackType,
      fallbackUrl,
      isHlsSupported: Hls.isSupported(),
      hlsFatalEvent: Hls.Events.ERROR,
      createHls: () => new Hls({ enableWorker: true }),
      resolveUrl: resolveMediaUrl,
      onFallbackToMp4: (mp4Url) => {
        hlsRef.current = null;
        if (!triggerFallbackOrRefresh(mp4Url)) {
          setIsBuffering(false);
          setIsPlaying(false);
          setPlaybackError(true);
          setPlaybackErrorMessage('Video stream error. Click Retry to reload.');
        }
      },
      onFatalError: () => {
        hlsRef.current = null;
        if (!triggerFallbackOrRefresh()) {
          setIsBuffering(false);
          setIsPlaying(false);
          setPlaybackError(true);
          setPlaybackErrorMessage('Video stream error. Click Retry to reload.');
        }
      },
    });

    return () => {
      if (hlsRef.current) {
        hlsRef.current.destroy();
        hlsRef.current = null;
      }
    };
  }, [playbackUrl, playbackType, fallbackUrl, triggerFallbackOrRefresh]);

  // A single drag or a held arrow key re-triggers the forward-seek block many
  // times a second — cool down so the user sees one toast, not a stack of them.
  const notifyForwardSeekBlocked = useCallback(() => {
    const now = Date.now();
    if (now - lastBlockedSeekToastRef.current < 2000) return;
    lastBlockedSeekToastRef.current = now;
    toast.error('You can rewatch anything up to where you left off — skipping ahead of that is disabled.');
  }, [toast]);

  const handleSaveProgress = useCallback((secondsWatched: number, completed = false) => {
    if (!courseId || !selectedVideoId) {
      return;
    }
    const isNearEnd =
      videoRef.current &&
      videoRef.current.duration > 0 &&
      secondsWatched >= Math.floor(videoRef.current.duration * 0.90);
    saveProgress.mutate(
      {
        videoId: selectedVideoId,
        input: {
          secondsWatched: Math.floor(secondsWatched),
          completed: completed || Boolean(isNearEnd),
          durationSeconds: videoRef.current ? Math.floor(videoRef.current.duration) : undefined,
        },
      },
      {
        onError: (err) => {
          console.warn('Failed to save watch progress in background:', err);
        },
      },
    );
  }, [courseId, saveProgress, selectedVideoId]);

  /**
   * Seek a freshly loaded element to the student's saved position, once.
   *
   * Resume previously required a finite, non-zero `duration` at the moment
   * `loadedmetadata` fired; when the browser had not resolved it yet (`NaN`),
   * the saved position was discarded and playback restarted from zero. The
   * saved position alone is enough — duration is only used to clamp it when it
   * happens to be known.
   */
  const applyResume = useCallback(
    (el: HTMLVideoElement) => {
      if (resumeAppliedRef.current) return;

      const saved = selectedVideo?.watchProgress?.secondsWatched ?? 0;
      if (saved <= 0) {
        resumeAppliedRef.current = true;
        return;
      }

      const duration = Number.isFinite(el.duration) && el.duration > 0 ? el.duration : null;
      // Leave a little room before the very end so resuming never lands on a
      // position that immediately fires `ended`.
      const target = duration ? Math.min(saved, Math.max(0, duration - 1)) : saved;
      if (target <= 0) {
        resumeAppliedRef.current = true;
        return;
      }

      try {
        el.currentTime = target;
      } catch {
        // Not seekable yet — leave the flag unset so the next media event retries.
        return;
      }

      resumeAppliedRef.current = true;
      furthestWatchedRef.current = Math.max(furthestWatchedRef.current, target);
      lastSavedTimeRef.current = target;
      displayedSecondRef.current = Math.floor(target);
      setCurrentTime(target);
    },
    [selectedVideo],
  );

  /*
   * Flush the furthest position reached before this player goes away.
   *
   * The periodic checkpoint only runs while the tab is visible and playing, so
   * a student who signs out (or navigates away) between checkpoints would lose
   * up to `SAVE_INTERVAL_SECONDS` of progress — and, before the checkpoint moved
   * onto the always-attached `onTimeUpdate` handler, could lose the entire
   * session and come back to 00:00. Persisting on hide and on unmount closes
   * that window.
   */
  useEffect(() => {
    if (!selectedVideoId) return;

    const flush = () => {
      const position = furthestWatchedRef.current;
      if (position <= 0 || position <= lastSavedTimeRef.current) return;
      lastSavedTimeRef.current = position;
      handleSaveProgress(position, false);
    };

    const onVisibilityChange = () => {
      if (document.visibilityState === 'hidden') flush();
    };

    window.addEventListener('pagehide', flush);
    document.addEventListener('visibilitychange', onVisibilityChange);

    return () => {
      window.removeEventListener('pagehide', flush);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      flush();
    };
  }, [handleSaveProgress, selectedVideoId]);

  const { moduleGroups, generalMaterials } = useMemo(() => {
    const map = new Map<string, { videos: typeof videoList; materials: PortalMaterial[] }>();
    const courseMaterials = materials.data ?? [];

    for (const video of videoList) {
      const key = video.moduleName?.trim() || 'Videos';
      if (!map.has(key)) {
        map.set(key, { videos: [], materials: [] });
      }
      map.get(key)!.videos.push(video);
    }

    const unassignedMaterials: PortalMaterial[] = [];
    for (const mat of courseMaterials) {
      const key = mat.moduleName?.trim();
      if (key) {
        if (!map.has(key)) {
          map.set(key, { videos: [], materials: [] });
        }
        map.get(key)!.materials.push(mat);
      } else {
        unassignedMaterials.push(mat);
      }
    }

    return {
      moduleGroups: Array.from(map.entries()).map(([moduleName, data]) => ({
        moduleName,
        videos: data.videos,
        materials: data.materials,
      })),
      generalMaterials: unassignedMaterials,
    };
  }, [videoList, materials.data]);

  /**
   * Dynamically match quizzes to their corresponding session module group.
   * Matches by session number, session/quiz title, module number, or timeline position.
   */
  const getQuizzesForGroup = useCallback(
    (moduleName: string, groupIndex: number): PortalQuizItem[] => {
      const allQuizzes = quizzes.data ?? [];
      if (allQuizzes.length === 0) return [];

      // 1. Match by explicit session number in moduleName (e.g., "Session 1", "Session 01", "SESSION 1: Intro", "S1")
      const sessionMatch = moduleName.match(/(?:Session|S)\s*0*(\d+)\b/i);
      if (sessionMatch) {
        const sessionNum = parseInt(sessionMatch[1], 10);
        const matches = allQuizzes.filter((q) => q.sessionNumber === sessionNum);
        if (matches.length > 0) return matches;
      }

      // 2. Match by session title or quiz title substring
      const normGroupName = moduleName.toLowerCase().trim();
      const titleMatches = allQuizzes.filter((q) => {
        const sTitle = q.sessionTitle?.toLowerCase().trim();
        const qTitle = q.title?.toLowerCase().trim();
        return (
          (sTitle && (normGroupName.includes(sTitle) || sTitle.includes(normGroupName))) ||
          (qTitle && (normGroupName.includes(qTitle) || qTitle.includes(normGroupName)))
        );
      });
      if (titleMatches.length > 0) return titleMatches;

      // 3. Match by "Module X" if no "Session" keyword exists in the group title
      const moduleMatch = moduleName.match(/(?:Module|M)\s*0*(\d+)\b/i);
      if (moduleMatch) {
        const moduleNum = parseInt(moduleMatch[1], 10);
        const matches = allQuizzes.filter((q) => q.sessionNumber === moduleNum);
        if (matches.length > 0) return matches;
      }

      // 4. Match by leading number (e.g. "1. Introduction" -> 1)
      const leadingNumMatch = moduleName.match(/^0*(\d+)\b/);
      if (leadingNumMatch) {
        const leadingNum = parseInt(leadingNumMatch[1], 10);
        const matches = allQuizzes.filter((q) => q.sessionNumber === leadingNum);
        if (matches.length > 0) return matches;
      }

      // 5. Fallback: match by position (groupIndex + 1 == sessionNumber)
      if (groupIndex >= 0) {
        const posMatches = allQuizzes.filter((q) => q.sessionNumber === groupIndex + 1);
        if (posMatches.length > 0) return posMatches;
      }

      return [];
    },
    [quizzes.data],
  );

  useEffect(() => {
    if (selectedVideo?.moduleName) {
      setExpandedModule(selectedVideo.moduleName.trim());
    } else if (moduleGroups.length > 0 && !expandedModule) {
      setExpandedModule(moduleGroups[0].moduleName);
    }
  }, [selectedVideo?.moduleName, moduleGroups]);

  // Complete ordered list of course lessons across all modules
  const orderedVideos = useMemo(() => {
    if (moduleGroups.length > 0) {
      const flattened = moduleGroups.flatMap((group) => group.videos);
      if (flattened.length > 0) return flattened;
    }
    return videoList;
  }, [moduleGroups, videoList]);

  const currentVideoIndex = useMemo(() => {
    if (!selectedVideoId) return -1;
    return orderedVideos.findIndex((v) => v.id === selectedVideoId);
  }, [orderedVideos, selectedVideoId]);

  const previousVideo = currentVideoIndex > 0 ? orderedVideos[currentVideoIndex - 1] : null;
  const nextVideo =
    currentVideoIndex >= 0 && currentVideoIndex < orderedVideos.length - 1
      ? orderedVideos[currentVideoIndex + 1]
      : null;

  const handleNavigateVideo = useCallback(
    (targetVideo: (typeof videoList)[number]) => {
      if (!targetVideo) return;

      // If currently playing, pause and record progress before switching
      const currentEl = videoRef.current;
      if (currentEl && !currentEl.paused && selectedVideoId) {
        currentEl.pause();
        handleSaveProgress(Math.floor(currentEl.currentTime), isVideoEnded);
      }

      setIsVideoEnded(false);
      setSelectedVideoId(targetVideo.id);
      setTab('videos');

      const targetModule =
        targetVideo.moduleName?.trim() ||
        (moduleGroups.length > 0 ? moduleGroups[0].moduleName : null);
      if (targetModule) {
        setExpandedModule(targetModule);
      }

      if (videoFrameRef.current) {
        videoFrameRef.current.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }
    },
    [handleSaveProgress, isVideoEnded, moduleGroups, selectedVideoId],
  );

  const totalVideosCount = enrollment?.totalVideos ?? videoList.length;
  const watchedVideosCount =
    enrollment?.watchedVideos ??
    videoList.filter((v) => Boolean(v.watchProgress?.completed)).length;
  const displayProgressPercentage =
    totalVideosCount > 0
      ? Math.min(100, Math.round((watchedVideosCount / totalVideosCount) * 100))
      : (enrollment?.progress ?? 0);

  const now = Date.now();
  const upcomingSessions = (sessions.data?.data ?? []).filter(
    (session) => session.status === 'SCHEDULED' || session.status === 'LIVE',
  );
  const pastSessions = (sessions.data?.data ?? []).filter(
    (session) => session.status === 'COMPLETED' || session.status === 'CANCELLED',
  );

  useEffect(() => {
    const handleFullscreenChange = () => {
      const active = fullscreenElement();
      setIsFullscreen(active === videoFrameRef.current || active === videoRef.current);
    };
    ['fullscreenchange', 'webkitfullscreenchange'].forEach((event) =>
      document.addEventListener(event, handleFullscreenChange),
    );
    return () => {
      ['fullscreenchange', 'webkitfullscreenchange'].forEach((event) =>
        document.removeEventListener(event, handleFullscreenChange),
      );
    };
  }, []);

  const toggleFullscreen = () => {
    if (fullscreenElement()) {
      void exitFullscreen().catch(() => toast.error('Could not exit fullscreen.'));
      return;
    }
    // iOS Safari can't fullscreen an arbitrary <div> — it only supports the
    // dedicated webkitEnterFullscreen API on the <video> element itself.
    const videoEl = videoRef.current as (HTMLVideoElement & { webkitEnterFullscreen?: () => void }) | null;
    if (videoEl?.webkitEnterFullscreen && !videoFrameRef.current?.requestFullscreen) {
      videoEl.webkitEnterFullscreen();
      return;
    }
    void requestFullscreen(videoFrameRef.current).catch(() =>
      toast.error('Fullscreen is not available on this device.'),
    );
  };

  // Space to play/pause, arrows to seek — skipped while a real form field has
  // focus so typing " " or arrow keys elsewhere on the page still works normally.
  useEffect(() => {
    if (!activeVideoId || selectedYoutubeEmbed) return;

    const isTypingTarget = (target: EventTarget | null) => {
      if (!(target instanceof HTMLElement)) return false;
      return target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable;
    };

    const handleKeydown = (event: KeyboardEvent) => {
      const video = videoRef.current;
      if (!video || isTypingTarget(event.target)) return;

      if (event.code === 'Space') {
        event.preventDefault();
        if (video.paused) void video.play();
        else video.pause();
      } else if (event.code === 'ArrowLeft') {
        event.preventDefault();
        video.currentTime = Math.max(0, video.currentTime - 5);
      } else if (event.code === 'ArrowRight') {
        event.preventDefault();
        const requested = video.currentTime + 5;
        if (requested > furthestWatchedRef.current + 1) {
          notifyForwardSeekBlocked();
          video.currentTime = furthestWatchedRef.current;
        } else {
          video.currentTime = requested;
        }
      }
    };

    document.addEventListener('keydown', handleKeydown);
    return () => document.removeEventListener('keydown', handleKeydown);
  }, [activeVideoId, selectedYoutubeEmbed, notifyForwardSeekBlocked]);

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

  // A completed course opened from a device it was not completed on. Every tab
  // is gated by the same backend rule, so the whole page is replaced with the
  // explanation and the request button rather than showing broken sections.
  const deviceLock = readDeviceLock(videos.error);
  if (deviceLock) {
    return (
      <div className="space-y-6">
        <Link
          to="/portal/my-courses"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 transition-colors hover:text-brand-700"
        >
          <Icon name="arrow-right" size={15} className="rotate-180" />
          My Courses
        </Link>
        <DeviceLockedNotice
          enrollmentId={deviceLock.enrollmentId ?? id}
          courseTitle={enrollment?.course.title}
        />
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
                  {watchedVideosCount} of {totalVideosCount} lessons watched
                </span>
                <span className="font-bold tabular-nums text-brand-600">
                  {displayProgressPercentage}%
                </span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                <div
                  className="h-full rounded-full bg-gradient-brand transition-[width] duration-700 ease-emphasized"
                  style={{ width: `${displayProgressPercentage > 0 ? Math.max(2, displayProgressPercentage) : 0}%` }}
                />
              </div>
            </div>
          </div>

          <div className="hidden shrink-0 sm:block">
            <ProgressRing value={displayProgressPercentage} size={104} thickness={8} caption="done" />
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
          <div className="lg:col-span-2 space-y-6">
            {videos.isLoading ? (
              <Skeleton className="aspect-video w-full rounded-surface" variant="rectangular" />
            ) : selectedVideo ? (
              <div className="space-y-4">
                {/* Glass frame around a custom-controls HTML5 player — no native
                    seekbar, so completion-tracked lessons can't be skipped ahead. */}
                <div
                  ref={videoFrameRef}
                  className="relative overflow-hidden rounded-surface border border-slate-900/10 bg-slate-950 p-1.5 shadow-depth [&:fullscreen]:flex [&:fullscreen]:items-center [&:fullscreen]:rounded-none [&:fullscreen]:border-0 [&:fullscreen]:p-0"
                >
                  {selectedVideoUnavailable ? (
                    <div className="flex aspect-video items-center justify-center text-sm text-white/75">
                      This video is not available yet.
                    </div>
                  ) : selectedYoutubeEmbed ? (
                    <iframe
                      src={selectedYoutubeEmbed}
                      title={selectedVideo.title}
                      className="aspect-video w-full rounded-panel bg-black"
                      allow="accelerometer; autoplay; encrypted-media; picture-in-picture"
                      allowFullScreen
                    />
                  ) : (
                    <>
                      <video
                        ref={videoRef}
                        src={playbackType === 'mp4' && playbackUrl ? resolveMediaUrl(playbackUrl) : undefined}
                        playsInline
                        preload="metadata"
                        className="aspect-video w-full rounded-panel bg-black [&:fullscreen]:h-full [&:fullscreen]:w-auto"
                        onClick={() => {
                          const el = videoRef.current;
                          if (!el) return;
                          if (el.paused) void el.play();
                          else el.pause();
                        }}
                        onLoadedMetadata={(event) => {
                          const el = event.currentTarget;
                          const dur = Number.isFinite(el.duration) ? el.duration : 0;
                          setDuration(dur);
                          applyResume(el);
                          // Browsers reset the rate whenever the source changes,
                          // so the student's choice is reapplied per lesson.
                          el.playbackRate = playbackRate;
                          setIsBuffering(false);
                        }}
                        onLoadedData={(event) => {
                          // Some sources (and R2 range responses) report a usable
                          // duration only after the first data arrives. Retry the
                          // resume here so a not-yet-seekable element at metadata
                          // time doesn't silently strand the student at 00:00.
                          applyResume(event.currentTarget);
                          setIsBuffering(false);
                        }}
                        onCanPlay={() => {
                          setIsBuffering(false);
                          setIsLoadingUrl(false);
                        }}
                        onCanPlayThrough={() => {
                          setIsBuffering(false);
                        }}
                        onPlaying={() => {
                          setIsPlaying(true);
                          setIsBuffering(false);
                        }}
                        onPlay={() => {
                          setIsPlaying(true);
                          setIsVideoEnded(false);
                        }}
                        onPause={(event) => {
                          setIsPlaying(false);
                          setIsBuffering(false);
                          handleSaveProgress(Math.floor(event.currentTarget.currentTime), false);
                        }}
                        onWaiting={(event) => {
                          // Only show buffering indicator if the video is actually trying to play
                          if (!event.currentTarget.paused) {
                            setIsBuffering(true);
                          }
                        }}
                        onStalled={(event) => {
                          const el = event.currentTarget;
                          // In modern browsers, 'stalled' fires even when playback is normal and the
                          // socket is temporarily idle because the forward buffer is satisfied.
                          // Only mark buffering if we truly have no data to play (readyState < HAVE_FUTURE_DATA)
                          // and the video is playing.
                          if (!el.paused && el.readyState < 3) {
                            setIsBuffering(true);
                          }
                        }}
                        onProgress={(event) => {
                          const el = event.currentTarget;
                          // If browser just downloaded buffered chunks ahead of current position, clear buffering
                          if (el.readyState >= 3) {
                            setIsBuffering(false);
                          }
                        }}
                        onError={(event) => {
                          const el = event.currentTarget;
                          const err = el.error;
                          if (!playbackUrl || isLoadingUrl || (err && err.code === 1)) {
                            // Ignore empty-source resets and MEDIA_ERR_ABORTED during lesson switch / load()
                            return;
                          }
                          if (
                            triggerFallbackOrRefresh(
                              playbackType === 'hls' && fallbackUrl ? fallbackUrl : undefined,
                            )
                          ) {
                            return;
                          }
                          console.warn('Video element error', {
                            code: err?.code ?? null,
                            networkState: el.networkState,
                            readyState: el.readyState,
                          });
                          setIsBuffering(false);
                          setIsPlaying(false);
                          setPlaybackError(true);
                          setPlaybackErrorMessage('Video stream error. Click Retry to reload.');
                        }}
                        onTimeUpdate={(event) => {
                          const el = event.currentTarget;
                          const t = el.currentTime;
                          if (t > furthestWatchedRef.current) {
                            furthestWatchedRef.current = t;
                          }
                          // If playback is progressing, make sure buffering spinner is cleared
                          if (el.readyState >= 3) {
                            setIsBuffering(false);
                          }

                          // `timeupdate` fires several times a second. Re-rendering
                          // this whole page that often is what made playback feel
                          // laggy, so the clock only advances on a whole-second
                          // boundary — the visible readout is identical.
                          const whole = Math.floor(t);
                          if (whole !== displayedSecondRef.current) {
                            displayedSecondRef.current = whole;
                            setCurrentTime(t);
                          }

                          // Periodic persistence lives here, on a handler that is
                          // always attached, rather than in an effect that could
                          // run before the <video> element exists.
                          if (!el.paused && t - lastSavedTimeRef.current >= SAVE_INTERVAL_SECONDS) {
                            lastSavedTimeRef.current = t;
                            const isNearEnd =
                              Number.isFinite(el.duration) &&
                              el.duration > 0 &&
                              t >= Math.floor(el.duration * 0.9);
                            handleSaveProgress(t, isNearEnd);
                          }
                        }}
                        onSeeking={(event) => {
                          setIsVideoEnded(false);
                          if (event.currentTarget.currentTime > furthestWatchedRef.current + 1) {
                            event.currentTarget.currentTime = furthestWatchedRef.current;
                            notifyForwardSeekBlocked();
                          }
                        }}
                        onSeeked={() => {
                          setIsBuffering(false);
                        }}
                        onEnded={(event) => {
                          setIsPlaying(false);
                          setIsBuffering(false);
                          setIsVideoEnded(true);
                          handleSaveProgress(Math.floor(event.currentTarget.currentTime), true);
                        }}
                      />

                      {/* Loading Presigned URL overlay */}
                      {isLoadingUrl && (
                        <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-slate-950/80 text-white z-10">
                          <div className="h-8 w-8 animate-spin rounded-full border-2 border-brand-500 border-t-transparent" />
                          <p className="text-xs font-medium text-slate-300">Preparing secure playback…</p>
                        </div>
                      )}

                      {/* Buffering from R2 spinner */}
                      {isBuffering && !isLoadingUrl && !playbackError && isPlaying && (
                        <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/20 z-10">
                          <div className="h-10 w-10 animate-spin rounded-full border-2 border-white/80 border-t-transparent" />
                        </div>
                      )}

                      {/* Play button overlay */}
                      {!isPlaying && !isLoadingUrl && !playbackError && (
                        <button
                          type="button"
                          aria-label="Play"
                          onClick={() => void videoRef.current?.play()}
                          className="absolute inset-0 flex items-center justify-center bg-black/20 transition-colors hover:bg-black/30"
                        >
                          <span className="flex h-16 w-16 items-center justify-center rounded-full bg-white/90 text-slate-900 shadow-depth transition-transform hover:scale-105">
                            <Icon name="play" size={28} />
                          </span>
                        </button>
                      )}

                      {/* Playback Error overlay with Retry button */}
                      {playbackError && !isLoadingUrl && (
                        <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-slate-950/90 p-4 text-center text-white z-10">
                          <p className="text-sm font-medium text-slate-200">
                            {playbackErrorMessage || 'Unable to play this video.'}
                          </p>
                          <button
                            type="button"
                            onClick={() => {
                              setPlaybackError(false);
                              setRetryNonce((n) => n + 1);
                            }}
                            className="rounded-panel bg-brand-600 px-4 py-2 text-xs font-semibold text-white shadow-soft transition-colors hover:bg-brand-500"
                          >
                            Retry Video
                          </button>
                        </div>
                      )}

                      {/* All player controls live inside the video frame itself. */}
                      <div className="absolute inset-x-0 bottom-0 flex flex-col gap-1 bg-gradient-to-t from-black/80 via-black/50 to-transparent px-3 pb-2 pt-6">
                        <div className="flex items-center gap-2">
                          <span className="w-10 shrink-0 text-right text-[11px] tabular-nums text-white/80">
                            {formatPlaybackTime(currentTime)}
                          </span>
                          <input
                            type="range"
                            className="video-seek-range"
                            min={0}
                            max={duration || 0}
                            step={0.1}
                            value={Math.min(currentTime, duration || 0)}
                            aria-label="Video position"
                            disabled={isLoadingUrl || playbackError}
                            onChange={(event) => {
                              const el = videoRef.current;
                              if (!el) return;
                              const requested = Number(event.target.value);
                              if (requested > furthestWatchedRef.current + 1) {
                                el.currentTime = furthestWatchedRef.current;
                                setCurrentTime(furthestWatchedRef.current);
                                notifyForwardSeekBlocked();
                                return;
                              }
                              el.currentTime = requested;
                              setCurrentTime(requested);
                            }}
                          />
                          <span className="w-10 shrink-0 text-[11px] tabular-nums text-white/80">
                            {formatPlaybackTime(duration)}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            aria-label={isPlaying ? 'Pause' : 'Play'}
                            disabled={isLoadingUrl || playbackError}
                            onClick={() => {
                              const el = videoRef.current;
                              if (!el) return;
                              if (el.paused) void el.play();
                              else el.pause();
                            }}
                            className="video-control-btn"
                          >
                            <Icon name={isPlaying ? 'pause' : 'play'} size={15} />
                          </button>
                          <button
                            type="button"
                            disabled={isLoadingUrl || playbackError}
                            onClick={() => {
                              if (videoRef.current) {
                                videoRef.current.currentTime = Math.max(0, videoRef.current.currentTime - 10);
                              }
                            }}
                            className="video-control-btn px-2.5 text-xs font-medium"
                          >
                            Back 10s
                          </button>
                          <button
                            type="button"
                            disabled={isLoadingUrl || playbackError}
                            onClick={() => {
                              if (videoRef.current) {
                                videoRef.current.currentTime = 0;
                                void videoRef.current.play();
                              }
                            }}
                            className="video-control-btn px-2.5 text-xs font-medium"
                          >
                            Restart
                          </button>
                          {/* Playback speed. Only the rate the browser plays at
                              changes — the file on R2 is untouched, and the
                              anti-skip guard keeps working because it compares
                              positions in the video's own timeline, which speed
                              does not alter. */}
                          <label className="ml-auto flex items-center gap-1.5 text-[11px] text-white/70">
                            <span className="sr-only">Playback speed</span>
                            <select
                              value={playbackRate}
                              disabled={isLoadingUrl || playbackError}
                              onChange={(event) => {
                                const rate = Number(event.target.value);
                                setPlaybackRate(rate);
                                if (videoRef.current) {
                                  videoRef.current.playbackRate = rate;
                                }
                              }}
                              className="video-control-btn cursor-pointer bg-transparent px-2 py-1 text-[11px] font-medium text-white/90 [&>option]:bg-slate-900"
                              aria-label="Playback speed"
                            >
                              {PLAYBACK_SPEEDS.map((speed) => (
                                <option key={speed} value={speed}>
                                  {speed}x
                                </option>
                              ))}
                            </select>
                          </label>
                          <button
                            type="button"
                            onClick={toggleFullscreen}
                            aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
                            className="video-control-btn"
                          >
                            <Icon name={isFullscreen ? 'minimize' : 'expand'} size={15} />
                          </button>
                        </div>
                      </div>
                    </>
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
                  {selectedVideo.moduleName && (() => {
                    const currentSessionQuizzes = getQuizzesForGroup(selectedVideo.moduleName, -1);
                    const currentQuiz = currentSessionQuizzes[0];
                    if (!currentQuiz) return null;
                    return (
                      <button
                        type="button"
                        onClick={() => setActiveQuizId(currentQuiz.id)}
                        className={`inline-flex items-center gap-1.5 rounded-soft px-3 py-1.5 text-xs font-semibold shadow-xs transition-colors ${
                          currentQuiz.status === 'PASSED'
                            ? 'btn-secondary'
                            : currentQuiz.status === 'FAILED'
                              ? 'btn-danger'
                              : 'btn-primary'
                        }`}
                        title={currentQuiz.title}
                      >
                        <Icon name={currentQuiz.status === 'PASSED' ? 'check' : 'academic'} size={13} />
                        <span>{currentQuiz.title}</span>
                        {currentQuiz.status === 'PASSED' && (
                          <span className="rounded-full bg-emerald-100 text-emerald-800 text-[10px] px-1.5 py-0.5 font-bold">
                            Passed
                          </span>
                        )}
                      </button>
                    );
                  })()}
                  {selectedYoutubeEmbed && (
                    <p className="text-xs text-amber-700">YouTube videos can be viewed here, but must be uploaded as course video files for verified, no-skip certificate completion.</p>
                  )}
                </div>

                {/* ---------------- Previous / Next Video Navigation ---------------- */}
                <div className="flex items-center justify-between gap-3 border-y border-slate-200/80 py-3.5 sm:py-4">
                  <button
                    type="button"
                    onClick={() => previousVideo && handleNavigateVideo(previousVideo)}
                    disabled={!previousVideo}
                    aria-label={previousVideo ? `Previous Video: ${previousVideo.title}` : 'Previous Video'}
                    className="btn-secondary inline-flex items-center justify-center gap-2 px-3.5 sm:px-4 py-2 text-xs sm:text-sm font-semibold transition-all disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-white"
                  >
                    <Icon name="arrow-right" size={15} className="rotate-180 shrink-0" />
                    <span>Previous Video</span>
                  </button>

                  <div className="flex items-center justify-center gap-1.5 text-xs font-medium text-slate-500 tabular-nums">
                    <span>Lesson</span>
                    <span className="font-bold text-slate-800">{currentVideoIndex + 1}</span>
                    <span>of</span>
                    <span className="font-bold text-slate-800">{orderedVideos.length}</span>
                  </div>

                  <button
                    type="button"
                    onClick={() => nextVideo && handleNavigateVideo(nextVideo)}
                    disabled={!nextVideo}
                    aria-label={nextVideo ? `Next Video: ${nextVideo.title}` : 'Next Video'}
                    className={`inline-flex items-center justify-center gap-2 px-3.5 sm:px-4 py-2 text-xs sm:text-sm font-semibold transition-all ${
                      nextVideo
                        ? isVideoEnded
                          ? 'btn-primary shadow-md ring-2 ring-brand-400/50'
                          : 'btn-primary'
                        : 'btn-secondary opacity-40 cursor-not-allowed hover:bg-white'
                    }`}
                  >
                    <span>Next Video</span>
                    <Icon name="arrow-right" size={15} className="shrink-0" />
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex aspect-video w-full items-center justify-center rounded-surface border border-dashed border-slate-200 bg-white text-sm text-slate-500">
                Select a lesson to play
              </div>
            )}

            {/* Course Description */}
            {enrollment.course.description && (
              <div className="card-surface p-5 sm:p-6 space-y-2.5">
                <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <Icon name="book" size={17} className="text-brand-600" />
                  About this course
                </h2>
                <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-line">
                  {enrollment.course.description}
                </p>
              </div>
            )}

            {/* Course Q&A */}
            <CourseQASection
              courseId={enrollment.courseId}
              activeVideo={selectedVideo}
            />
          </div>

          {/* Learning timeline: single-expanded accordion */}
          <div className="space-y-3">
            {moduleGroups.map(({ moduleName, videos: moduleVideos, materials: moduleMaterials }, groupIndex) => {
              const isExpanded = expandedModule === moduleName;
              const groupQuizzes = getQuizzesForGroup(moduleName, groupIndex);
              return (
                <div key={moduleName} className="panel overflow-hidden transition-all">
                  <button
                    type="button"
                    onClick={() => setExpandedModule(isExpanded ? null : moduleName)}
                    className="flex w-full items-center justify-between p-4 text-left hover:bg-slate-50/75 transition-colors focus:outline-none"
                  >
                    <div className="min-w-0 flex-1 pr-3">
                      <div className="flex items-center gap-2">
                        <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-900 truncate">
                          <Icon name="layers" size={15} className="shrink-0 text-slate-400" />
                          {moduleName}
                        </h3>
                        {groupQuizzes.length > 0 && groupQuizzes.every((q) => q.status === 'PASSED') && (
                          <span className="shrink-0 rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                            Quiz Passed
                          </span>
                        )}
                        {groupQuizzes.length > 0 && groupQuizzes.some((q) => q.status === 'FAILED') && !groupQuizzes.every((q) => q.status === 'PASSED') && (
                          <span className="shrink-0 rounded-full bg-red-50 border border-red-200 px-2 py-0.5 text-[10px] font-bold text-red-700">
                            Quiz Failed
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {moduleVideos.length} {moduleVideos.length === 1 ? 'lesson' : 'lessons'}
                        {moduleMaterials.length > 0 && ` · ${moduleMaterials.length} ${moduleMaterials.length === 1 ? 'material' : 'materials'}`}
                        {groupQuizzes.length > 0 && ` · ${groupQuizzes.length === 1 ? '1 quiz' : `${groupQuizzes.length} quizzes`}`}
                      </p>
                    </div>
                    <Icon
                      name="chevron-down"
                      size={16}
                      className={`shrink-0 text-slate-400 transition-transform duration-200 ${
                        isExpanded ? 'rotate-180 text-brand-600' : ''
                      }`}
                    />
                  </button>

                  {isExpanded && (
                    <div className="border-t border-slate-100 p-4 pt-3">
                      {moduleVideos.length > 0 && (
                        <ul className="relative">
                          {moduleVideos.map((video, index) => {
                            const isCurrent = selectedVideoId === video.id;
                            const isCompleted = Boolean(video.watchProgress?.completed);
                            const isStarted = Boolean(video.watchProgress);
                            const isUnavailable = Boolean(
                              video.uploadStatus && video.uploadStatus !== 'READY',
                            );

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
                                    if (isUnavailable) return;
                                    handleNavigateVideo(video);
                                  }}
                                  disabled={isUnavailable}
                                  aria-current={isCurrent ? 'true' : undefined}
                                  className={`flex w-full items-center gap-3 rounded-soft px-2 py-2.5 text-left transition-colors ${
                                    isUnavailable
                                      ? 'cursor-not-allowed opacity-55'
                                      : isCurrent ? 'bg-brand-50' : 'hover:bg-slate-50'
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
                                    <p className="text-xs text-slate-400">
                                      {isUnavailable ? 'Unavailable' : video.duration ?? '—'}
                                    </p>
                                  </div>
                                  {isCurrent && (
                                    <Icon name="play" size={13} className="shrink-0 text-violet-500" />
                                  )}
                                </button>
                              </li>
                            );
                          })}
                        </ul>
                      )}

                      {moduleMaterials.length > 0 && (
                        <div className={`pt-3 ${moduleVideos.length > 0 ? 'mt-3 border-t border-slate-100' : ''}`}>
                          <p className="mb-2 px-1 text-xs font-semibold uppercase tracking-wider text-slate-400">
                            Module Materials
                          </p>
                          <ul className="space-y-1.5">
                            {moduleMaterials.map((mat) => {
                              const isUnavailable = Boolean(
                                mat.uploadStatus && mat.uploadStatus !== 'READY',
                              );
                              return (
                                <li
                                  key={mat.id}
                                  className="flex items-center justify-between gap-2 rounded-soft bg-slate-50/80 px-2.5 py-2 transition-colors hover:bg-slate-100/80"
                                >
                                  <div className="flex min-w-0 items-center gap-2.5">
                                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded bg-white text-brand-600 shadow-xs">
                                      <Icon name={materialIcon(mat.type)} size={13} />
                                    </span>
                                    <div className="min-w-0">
                                      <p className="truncate text-xs font-medium text-slate-800">{mat.title}</p>
                                      <p className="text-[10px] text-slate-400">
                                        {mat.type ?? 'File'}
                                        {mat.fileSize ? ` · ${Math.round(mat.fileSize / 1024)} KB` : ''}
                                      </p>
                                    </div>
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() => handleDownload(mat.id)}
                                    disabled={download.isPending || isUnavailable}
                                    className="btn-soft inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium"
                                    title="Download material"
                                  >
                                    <Icon name="download" size={12} />
                                    <span>{isUnavailable ? 'Unavailable' : 'Download'}</span>
                                  </button>
                                </li>
                              );
                            })}
                          </ul>
                        </div>
                      )}

                      {/* Session Quizzes at the end of the session's recorded content */}
                      {groupQuizzes.length > 0 && (
                        <div className={`pt-3.5 ${moduleVideos.length > 0 || moduleMaterials.length > 0 ? 'mt-3.5 border-t border-slate-100' : ''}`}>
                          <div className="mb-2 flex items-center justify-between px-1">
                            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                              {groupQuizzes.length === 1 ? 'Session Quiz' : 'Session Quizzes'}
                            </p>
                            <span className="text-[11px] text-slate-400">
                              Pass mark: &gt; 75%
                            </span>
                          </div>
                          <div className="space-y-2.5">
                            {groupQuizzes.map((quiz) => {
                              const isPassed = quiz.status === 'PASSED';
                              const isFailed = quiz.status === 'FAILED';

                              return (
                                <div
                                  key={quiz.id}
                                  className={`rounded-panel border p-3.5 transition-all ${
                                    isPassed
                                      ? 'border-emerald-200 bg-emerald-50/40'
                                      : isFailed
                                        ? 'border-red-200 bg-red-50/30'
                                        : 'border-purple-200/80 bg-purple-50/30 hover:border-purple-300'
                                  }`}
                                >
                                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                    <div className="flex items-start gap-3 min-w-0">
                                      <span
                                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
                                          isPassed
                                            ? 'bg-emerald-100 text-emerald-700'
                                            : isFailed
                                              ? 'bg-red-100 text-red-700'
                                              : 'bg-purple-100 text-purple-700'
                                        }`}
                                      >
                                        <Icon
                                          name={isPassed ? 'check-circle' : 'academic'}
                                          size={18}
                                        />
                                      </span>
                                      <div className="min-w-0">
                                        <div className="flex flex-wrap items-center gap-2">
                                          <span className="text-xs font-bold text-slate-900 truncate">
                                            {quiz.title}
                                          </span>
                                          {quiz.isRequiredForCompletion ? (
                                            <span className="text-[10px] font-semibold text-brand-700 bg-brand-50 border border-brand-200/80 rounded px-1.5 py-0.5">
                                              Required
                                            </span>
                                          ) : (
                                            <span className="text-[10px] font-semibold text-slate-500 bg-slate-100 border border-slate-200 rounded px-1.5 py-0.5">
                                              Optional Practice
                                            </span>
                                          )}
                                          {isPassed && (
                                            <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                                              PASSED ({quiz.bestPercentage?.toFixed(1)}%)
                                            </span>
                                          )}
                                          {isFailed && (
                                            <span className="rounded-full bg-red-100 px-2 py-0.5 text-[10px] font-bold text-red-800">
                                              FAILED ({quiz.bestPercentage?.toFixed(1)}%)
                                            </span>
                                          )}
                                          {!isPassed && !isFailed && (
                                            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-600">
                                              Not Started
                                            </span>
                                          )}
                                        </div>
                                        <p className="text-xs text-slate-500 mt-1">
                                          {quiz.questionCount} questions ({quiz.totalPoints} marks) · Passing mark: &gt; {quiz.passingScore}%
                                          {quiz.attemptCount > 0 && ` · Attempts: ${quiz.attemptCount}`}
                                          {quiz.bestPercentage !== null && ` · Best score: ${quiz.bestPercentage.toFixed(1)}%`}
                                        </p>
                                      </div>
                                    </div>

                                    <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                                      <button
                                        type="button"
                                        onClick={() => setActiveQuizId(quiz.id)}
                                        className={`inline-flex items-center gap-1.5 rounded-soft px-3.5 py-1.5 text-xs font-semibold shadow-xs transition-colors ${
                                          isPassed
                                            ? 'btn-secondary'
                                            : isFailed
                                              ? 'btn-danger'
                                              : 'btn-primary'
                                        }`}
                                      >
                                        <Icon
                                          name={isPassed ? 'check' : 'play'}
                                          size={12}
                                        />
                                        <span>
                                          {isPassed
                                            ? 'Review / Retake'
                                            : isFailed
                                              ? 'Retake Quiz'
                                              : 'Start Quiz'}
                                        </span>
                                      </button>
                                    </div>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}

            {generalMaterials.length > 0 && (
              <div className="panel p-4">
                <div className="mb-3 flex items-center justify-between px-1">
                  <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                    <Icon name="book" size={15} className="text-slate-400" />
                    Course Resources
                  </h3>
                  <span className="text-xs text-slate-400">
                    {generalMaterials.length} {generalMaterials.length === 1 ? 'material' : 'materials'}
                  </span>
                </div>
                <ul className="space-y-1.5">
                  {generalMaterials.map((mat) => {
                    const isUnavailable = Boolean(
                      mat.uploadStatus && mat.uploadStatus !== 'READY',
                    );
                    return (
                      <li
                        key={mat.id}
                        className="flex items-center justify-between gap-2 rounded-soft bg-slate-50/80 px-2.5 py-2 transition-colors hover:bg-slate-100/80"
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded bg-white text-brand-600 shadow-xs">
                            <Icon name={materialIcon(mat.type)} size={13} />
                          </span>
                          <div className="min-w-0">
                            <p className="truncate text-xs font-medium text-slate-800">{mat.title}</p>
                            <p className="text-[10px] text-slate-400">
                              {mat.type ?? 'File'}
                              {mat.fileSize ? ` · ${Math.round(mat.fileSize / 1024)} KB` : ''}
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleDownload(mat.id)}
                          disabled={download.isPending || isUnavailable}
                          className="btn-soft inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium"
                          title="Download resource"
                        >
                          <Icon name="download" size={12} />
                          <span>{isUnavailable ? 'Unavailable' : 'Download'}</span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}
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
              {materials.data.map((material) => {
                const isUnavailable = Boolean(
                  material.uploadStatus && material.uploadStatus !== 'READY',
                );
                return (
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
                        {material.moduleName ? `${material.moduleName} · ` : ''}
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
                    disabled={download.isPending || isUnavailable}
                    className="btn-soft shrink-0"
                  >
                    <Icon name="download" size={15} />
                    {isUnavailable ? 'Unavailable' : download.isPending ? 'Preparing…' : 'Download'}
                  </button>
                </li>
                );
              })}
            </ul>
          ) : (
            <p className="p-12 text-center text-sm text-slate-500">
              No materials available for this course.
            </p>
          )}
        </section>
      )}

      {/* ---------------- Quizzes ---------------- */}
      {tab === 'quizzes' && (
        <section className="space-y-4">
          <div className="rounded-panel border border-brand-100 bg-brand-50/50 p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-brand-900">Session Quizzes</h3>
                <p className="mt-0.5 text-xs text-brand-800/80">
                  Pass all required session quizzes with strictly more than 75% to complete the course and unlock your certificate.
                </p>
              </div>
              {quizzes.data && (
                <div className="text-right text-xs">
                  <span className="font-bold text-brand-700">
                    {quizzes.data.filter((q) => q.status === 'PASSED' && q.isRequiredForCompletion).length} of {quizzes.data.filter((q) => q.isRequiredForCompletion).length} Required Passed
                  </span>
                </div>
              )}
            </div>
          </div>

          <div className="table-shell">
            {quizzes.isLoading ? (
              <div className="space-y-3 p-5">
                <Skeleton className="h-16 w-full rounded-panel" variant="rectangular" />
                <Skeleton className="h-16 w-full rounded-panel" variant="rectangular" />
                <Skeleton className="h-16 w-full rounded-panel" variant="rectangular" />
              </div>
            ) : quizzes.data && quizzes.data.length > 0 ? (
              <ul className="divide-y divide-slate-100">
                {quizzes.data.map((quiz) => {
                  const isPassed = quiz.status === 'PASSED';
                  const isFailed = quiz.status === 'FAILED';

                  return (
                    <li
                      key={quiz.id}
                      className="flex flex-wrap items-center justify-between gap-4 p-5 transition-colors hover:bg-slate-50/60"
                    >
                      <div className="flex min-w-0 items-center gap-3.5">
                        <span
                          className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-panel ${
                            isPassed
                              ? 'bg-emerald-50 text-emerald-600'
                              : isFailed
                                ? 'bg-red-50 text-red-600'
                                : 'bg-purple-50 text-purple-600'
                          }`}
                        >
                          <Icon
                            name={isPassed ? 'check-circle' : 'academic'}
                            size={20}
                          />
                        </span>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-xs font-bold uppercase tracking-wider text-purple-700 bg-purple-50 px-2 py-0.5 rounded">
                              Session {quiz.sessionNumber}
                            </span>
                            <p className="truncate font-semibold text-slate-900">{quiz.title}</p>
                            {!quiz.isRequiredForCompletion && (
                              <span className="text-[10px] font-semibold text-slate-500 bg-slate-100 px-1.5 py-0.5 rounded border border-slate-200">
                                Optional Practice
                              </span>
                            )}
                          </div>
                          <p className="mt-1 text-xs text-slate-500">
                            {quiz.sessionTitle} · {quiz.questionCount} questions ({quiz.totalPoints} marks) · Passing mark: &gt; {quiz.passingScore}%{quiz.isRequiredForCompletion ? ' · Required' : ' · Optional'}
                          </p>
                          {quiz.attemptCount > 0 && (
                            <p className="mt-0.5 text-xs text-slate-400">
                              Attempts: {quiz.attemptCount}
                              {quiz.bestPercentage !== null ? ` · Best score: ${quiz.bestPercentage.toFixed(1)}%` : ''}
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-3 shrink-0">
                        {isPassed && (
                          <span className="rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-bold text-emerald-800">
                            PASSED ({quiz.bestPercentage?.toFixed(1)}%)
                          </span>
                        )}
                        {isFailed && (
                          <span className="rounded-full bg-red-100 px-2.5 py-1 text-xs font-bold text-red-800">
                            FAILED ({quiz.bestPercentage?.toFixed(1)}%)
                          </span>
                        )}
                        {!isPassed && !isFailed && (
                          <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600">
                            Not Started
                          </span>
                        )}

                        <button
                          type="button"
                          onClick={() => setActiveQuizId(quiz.id)}
                          className={
                            isPassed
                              ? 'btn-secondary px-3.5 py-1.5 text-xs'
                              : 'btn-primary px-4 py-1.5 text-xs'
                          }
                        >
                          {isPassed ? 'Review / Retake' : isFailed ? 'Retake Quiz' : 'Start Quiz'}
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="p-12 text-center text-sm text-slate-500">
                No quizzes available for this course yet.
              </p>
            )}
          </div>
        </section>
      )}

      {activeQuizId && courseId && (
        <QuizModal
          open={Boolean(activeQuizId)}
          onClose={() => setActiveQuizId(null)}
          quizId={activeQuizId}
          courseId={courseId}
        />
      )}
    </div>
  );
}
