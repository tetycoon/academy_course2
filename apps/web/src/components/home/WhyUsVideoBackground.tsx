import { useEffect, useRef, type RefObject } from 'react';
import { useMotionValueEvent, useScroll } from 'framer-motion';
import { useReducedMotion } from '@/hooks/use-reduced-motion';
import { useDeviceCapabilities } from '@/hooks/use-device-capabilities';
import whyUsVideo from '@/assets/videos/why-us-brain.mp4';

interface WhyUsVideoBackgroundProps {
  /** The section this video scrubs against — scroll progress 0 (section just
   *  entering the viewport) to 1 (section fully scrolled past) maps directly
   *  to the video's own 0%–100% timeline. */
  sectionRef: RefObject<HTMLElement | null>;
}

/**
 * "Why us" background — a cybernetic-brain clip scrubbed by scroll position
 * rather than autoplaying, replacing the neural-constellation WebGL scene
 * this section previously reused from the hero. Muted, at reduced opacity so
 * the feature cards stay legible and the section stays on the light theme.
 */
export function WhyUsVideoBackground({ sectionRef }: WhyUsVideoBackgroundProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const pendingFrameRef = useRef<number | null>(null);
  const reducedMotion = useReducedMotion();
  const { saveData } = useDeviceCapabilities();
  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ['start end', 'end start'],
  });

  // A <video> that has never played will often only ever show its first
  // frame — seeking alone doesn't reliably force a browser to decode past
  // it. A muted, immediately-paused play() warms up decoding without ever
  // visibly autoplaying, which is what makes the later currentTime seeks
  // actually render.
  useEffect(() => {
    const video = videoRef.current;
    if (!video || saveData) return;

    // TEMP DIAGNOSTIC — remove once the root cause is confirmed.
    const tag = '[WhyUsVideo]';
    const rect = video.getBoundingClientRect();
    const style = window.getComputedStyle(video);
    // eslint-disable-next-line no-console
    console.log(tag, 'mount', {
      src: video.currentSrc,
      readyState: video.readyState,
      networkState: video.networkState,
      rectWidth: rect.width,
      rectHeight: rect.height,
      computedZIndex: style.zIndex,
      computedOpacity: style.opacity,
      computedVisibility: style.visibility,
      computedDisplay: style.display,
    });
    const logEvent = (name: string) => () => {
      // eslint-disable-next-line no-console
      console.log(tag, name, {
        readyState: video.readyState,
        networkState: video.networkState,
        duration: video.duration,
        videoWidth: video.videoWidth,
        videoHeight: video.videoHeight,
        error: video.error ? { code: video.error.code, message: video.error.message } : null,
      });
    };
    const events = ['loadstart', 'loadedmetadata', 'loadeddata', 'canplay', 'canplaythrough', 'error', 'stalled', 'suspend'];
    const handlers = events.map((name) => [name, logEvent(name)] as const);
    handlers.forEach(([name, handler]) => video.addEventListener(name, handler));

    const warmUp = () => {
      const playPromise = video.play();
      if (playPromise && typeof playPromise.then === 'function') {
        playPromise
          .then(() => {
            // eslint-disable-next-line no-console
            console.log(tag, 'warmUp play() resolved, pausing', { currentTime: video.currentTime });
            video.pause();
          })
          .catch((error) => {
            // eslint-disable-next-line no-console
            console.log(tag, 'warmUp play() rejected', error);
          });
      }
    };

    if (video.readyState >= 2) {
      warmUp();
    } else {
      video.addEventListener('loadeddata', warmUp, { once: true });
    }

    return () => {
      handlers.forEach(([name, handler]) => video.removeEventListener(name, handler));
      video.removeEventListener('loadeddata', warmUp);
    };
  }, [saveData]);

  useMotionValueEvent(scrollYProgress, 'change', (value) => {
    const video = videoRef.current;
    if (!video || reducedMotion) return;

    // Coalesce rapid scroll updates onto animation frames instead of seeking
    // on every raw scroll event, which can make the video appear stuck.
    if (pendingFrameRef.current !== null) cancelAnimationFrame(pendingFrameRef.current);
    pendingFrameRef.current = requestAnimationFrame(() => {
      pendingFrameRef.current = null;
      if (!Number.isFinite(video.duration) || video.duration === 0) {
        // eslint-disable-next-line no-console
        console.log('[WhyUsVideo] seek skipped — duration not ready', {
          value,
          duration: video.duration,
          readyState: video.readyState,
        });
        return;
      }
      const target = Math.min(Math.max(value, 0), 1) * video.duration;
      video.currentTime = target;
      // eslint-disable-next-line no-console
      console.log('[WhyUsVideo] seek', { value, target, actualAfterSet: video.currentTime });
    });
  });

  if (saveData) return null;

  return (
    <div className="pointer-events-none absolute inset-0 -z-10 overflow-hidden" aria-hidden="true">
      <video
        ref={videoRef}
        src={whyUsVideo}
        muted
        playsInline
        preload="auto"
        className="h-full w-full object-cover opacity-40"
      />
    </div>
  );
}
