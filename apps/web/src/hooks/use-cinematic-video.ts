import { useCallback, useEffect, useRef, useState } from 'react';
import { useDeviceCapabilities } from './use-device-capabilities';
import { useReducedMotion } from './use-reduced-motion';

interface CinematicVideoState {
  /** Attach to the <video> element. */
  videoRef: React.RefObject<HTMLVideoElement | null>;
  /** Attach to the element whose visibility gates playback. */
  stageRef: React.RefObject<HTMLDivElement | null>;
  /** True once the first frame is decodable — use it to cross-fade from the poster layer. */
  isReady: boolean;
  /** False on data-saver / no-media devices: don't mount the <video> at all. */
  shouldLoad: boolean;
  /** Reduced-motion users get a held first frame instead of a looping clip. */
  shouldAutoplay: boolean;
  onCanPlay: () => void;
}

/**
 * Drives a decorative background clip:
 *
 * - never downloaded on a data-saver connection,
 * - held on its first frame for reduced-motion users,
 * - played only while it is actually on screen (an off-screen <video> still
 *   burns decode time and battery),
 * - and paused whenever the tab is hidden.
 */
export function useCinematicVideo(): CinematicVideoState {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const [isReady, setIsReady] = useState(false);

  const reducedMotion = useReducedMotion();
  const { saveData, tier } = useDeviceCapabilities();

  const shouldLoad = !saveData;
  const shouldAutoplay = shouldLoad && !reducedMotion && tier !== 'low';

  const onCanPlay = useCallback(() => setIsReady(true), []);

  useEffect(() => {
    const video = videoRef.current;
    const stage = stageRef.current;
    if (!video || !stage || !shouldLoad) return undefined;

    if (!shouldAutoplay) {
      // Hold the opening frame — a still image, effectively.
      video.pause();
      try {
        video.currentTime = 0;
      } catch {
        // Seeking can fail before metadata lands; the poster layer covers it.
      }
      return undefined;
    }

    let onScreen = false;

    const sync = () => {
      if (onScreen && !document.hidden) {
        // Autoplay can be refused (low power mode); the poster layer stays visible.
        void video.play().catch(() => undefined);
      } else {
        video.pause();
      }
    };

    const observer = new IntersectionObserver(
      ([entry]) => {
        onScreen = entry.isIntersecting;
        sync();
      },
      { threshold: 0.05 },
    );

    observer.observe(stage);
    document.addEventListener('visibilitychange', sync);

    return () => {
      observer.disconnect();
      document.removeEventListener('visibilitychange', sync);
    };
  }, [shouldAutoplay, shouldLoad]);

  return { videoRef, stageRef, isReady, shouldLoad, shouldAutoplay, onCanPlay };
}
