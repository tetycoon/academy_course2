import { useEffect, useRef, useState } from 'react';
import { useMotionValueEvent, type MotionValue } from 'framer-motion';
import { useDeviceCapabilities } from './use-device-capabilities';
import { useReducedMotion } from './use-reduced-motion';

interface ScrollScrubVideo {
  /** Attach to the <video> element. */
  videoRef: React.RefObject<HTMLVideoElement | null>;
  /** Attach to the element whose visibility gates the scrub loop. */
  stageRef: React.RefObject<HTMLDivElement | null>;
  /** True once enough data exists to seek — use it to cross-fade off the poster. */
  isReady: boolean;
  /** False on data-saver / reduced motion: don't mount the <video> at all. */
  shouldLoad: boolean;
  onLoadedData: () => void;
}

/** Frame duration of the source clip (24fps) — the smallest seek worth making. */
const FRAME_STEP = 1 / 24;
/** How hard the playhead chases the scroll position. Higher = snappier. */
const CHASE = 0.18;

/**
 * Binds a video's playhead to scroll position — the clip never plays on its
 * own; scrolling is what advances it, and it freezes the moment you stop.
 *
 * The playhead *chases* the scroll target through a rAF loop rather than
 * being slammed to it, so a flick of the wheel reads as motion instead of a
 * jump cut. The loop parks itself once the playhead has caught up, so a
 * stationary hero costs nothing.
 *
 * Requires a short-GOP encode to stay smooth: `hero-learning.mp4` carries a
 * keyframe every 4 frames, so each seek decodes at most 3.
 */
export function useScrollScrubVideo(progress: MotionValue<number>): ScrollScrubVideo {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const [isReady, setIsReady] = useState(false);

  const reducedMotion = useReducedMotion();
  const { saveData } = useDeviceCapabilities();
  const shouldLoad = !saveData && !reducedMotion;

  const targetRef = useRef(0);
  const playheadRef = useRef(0);
  const frameRef = useRef<number | null>(null);
  const onScreenRef = useRef(false);

  useMotionValueEvent(progress, 'change', (value) => {
    targetRef.current = Math.min(1, Math.max(0, value));
    // Scrolling is the only thing that can wake the loop.
    if (frameRef.current === null && onScreenRef.current) {
      frameRef.current = requestAnimationFrame(tick);
    }
  });

  /* Declared as a stable function so the rAF loop and the observer share it. */
  function tick() {
    const video = videoRef.current;
    frameRef.current = null;

    if (!video || !onScreenRef.current) return;

    const duration = video.duration;
    if (!Number.isFinite(duration) || duration <= 0) {
      frameRef.current = requestAnimationFrame(tick);
      return;
    }

    const target = targetRef.current * duration;
    const delta = target - playheadRef.current;
    playheadRef.current += delta * CHASE;

    if (Math.abs(delta) < FRAME_STEP / 2) {
      // Caught up — settle exactly and stop burning frames.
      playheadRef.current = target;
    }

    if (Math.abs(playheadRef.current - video.currentTime) >= FRAME_STEP / 2) {
      try {
        video.currentTime = playheadRef.current;
      } catch {
        // Seeks can be refused while the browser is still opening the stream.
      }
    }

    if (Math.abs(target - playheadRef.current) >= FRAME_STEP / 2) {
      frameRef.current = requestAnimationFrame(tick);
    }
  }

  useEffect(() => {
    const video = videoRef.current;
    const stage = stageRef.current;
    if (!video || !stage || !shouldLoad) return undefined;

    const observer = new IntersectionObserver(
      ([entry]) => {
        onScreenRef.current = entry.isIntersecting;
        if (entry.isIntersecting && frameRef.current === null) {
          frameRef.current = requestAnimationFrame(tick);
        }
      },
      { threshold: 0 },
    );

    observer.observe(stage);

    return () => {
      observer.disconnect();
      if (frameRef.current !== null) {
        cancelAnimationFrame(frameRef.current);
        frameRef.current = null;
      }
    };
    // `tick` is a stable closure over refs only.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shouldLoad]);

  const handleLoadedData = () => {
    const video = videoRef.current;
    setIsReady(true);
    if (!video) return;

    /* Some mobile browsers won't paint a seeked frame until the decoder has
       been started once. A single play/pause pair warms it without the clip
       ever visibly running. */
    void video
      .play()
      .then(() => video.pause())
      .catch(() => undefined);

    // Jump straight to wherever the page is already scrolled to.
    if (frameRef.current === null && onScreenRef.current) {
      frameRef.current = requestAnimationFrame(tick);
    }
  };

  return { videoRef, stageRef, isReady, shouldLoad, onLoadedData: handleLoadedData };
}
