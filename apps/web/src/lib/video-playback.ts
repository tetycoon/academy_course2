export interface HlsLike<TVideo extends HTMLVideoElementLike = HTMLVideoElementLike> {
  on(event: string, handler: (_event: unknown, data: { fatal?: boolean }) => void): void;
  loadSource(url: string): void;
  attachMedia(video: TVideo): void;
  destroy(): void;
}

export interface HTMLVideoElementLike {
  src: string;
  paused: boolean;
  currentTime: number;
  pause(): void;
  load(): void;
  removeAttribute(name: string): void;
  canPlayType(type: string): string;
}

export interface AttachVideoSourceOptions<
  TVideo extends HTMLVideoElementLike = HTMLVideoElementLike,
> {
  video: TVideo | null;
  currentHls: HlsLike<TVideo> | null;
  playbackUrl: string;
  playbackType: 'hls' | 'mp4';
  fallbackUrl: string;
  isHlsSupported: boolean;
  hlsFatalEvent: string;
  createHls: () => HlsLike<TVideo>;
  resolveUrl: (url: string) => string;
  onFallbackToMp4: (mp4Url: string) => void;
  onFatalError: () => void;
}

/**
 * Attaches an HLS (via hls.js or native Safari) or MP4 source to a video element
 * without calling `load()` on an empty source, and returns the active Hls instance.
 */
export function attachVideoSource<TVideo extends HTMLVideoElementLike = HTMLVideoElementLike>(
  options: AttachVideoSourceOptions<TVideo>,
): HlsLike<TVideo> | null {
  const {
    video,
    currentHls,
    playbackUrl,
    playbackType,
    fallbackUrl,
    isHlsSupported,
    hlsFatalEvent,
    createHls,
    resolveUrl,
    onFallbackToMp4,
    onFatalError,
  } = options;

  if (currentHls) {
    currentHls.destroy();
  }

  if (!video) {
    return null;
  }

  if (!playbackUrl) {
    video.pause();
    video.removeAttribute('src');
    return null;
  }

  if (playbackType === 'hls') {
    if (isHlsSupported) {
      const hls = createHls();
      hls.on(hlsFatalEvent, (_event, data) => {
        if (!data?.fatal) return;
        hls.destroy();
        if (fallbackUrl) {
          onFallbackToMp4(fallbackUrl);
          return;
        }
        onFatalError();
      });
      hls.loadSource(playbackUrl);
      hls.attachMedia(video);
      return hls;
    }

    if (video.canPlayType('application/vnd.apple.mpegurl')) {
      if (video.src !== playbackUrl) {
        video.src = playbackUrl;
      }
      try {
        video.pause();
        video.load();
      } catch (err) {
        console.warn('video.load() warning:', err);
      }
      return null;
    }

    if (fallbackUrl) {
      onFallbackToMp4(fallbackUrl);
    } else {
      onFatalError();
    }
    return null;
  }

  const resolved = resolveUrl(playbackUrl);
  if (video.src !== resolved) {
    video.src = resolved;
  }
  try {
    video.pause();
    video.load();
  } catch (err) {
    console.warn('video.load() warning:', err);
  }
  return null;
}

/**
 * Returns true when a playback URL/token is near or past its TTL and has not
 * already been refreshed during this lesson playback session.
 */
export function shouldRefreshExpiredPlayback(
  fetchedAtMs: number,
  expiresInSec: number,
  alreadyRefreshed: boolean,
  nowMs = Date.now(),
): boolean {
  if (alreadyRefreshed || fetchedAtMs <= 0 || expiresInSec <= 0) {
    return false;
  }
  const refreshThresholdMs = Math.max(60, expiresInSec - 300) * 1000;
  return nowMs - fetchedAtMs >= refreshThresholdMs;
}
