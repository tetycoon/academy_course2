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
 * "Why us" background — a cybernetic-brain clip scrubbed by scroll position on
 * desktop, and a lightweight static CSS gradient on mobile/touch or data-saver
 * devices so mobile browsers never eagerly download or decode a 2.7 MB video.
 */
export function WhyUsVideoBackground({ sectionRef }: WhyUsVideoBackgroundProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const pendingFrameRef = useRef<number | null>(null);
  const reducedMotion = useReducedMotion();
  const { isMobile, isCoarsePointer, saveData } = useDeviceCapabilities();
  const skipVideo = isMobile || isCoarsePointer || saveData;

  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ['start end', 'end start'],
  });

  // A <video> that has never played will often only ever show its first
  // frame — seeking alone doesn't reliably force a browser to decode past
  // it. A muted, immediately-paused play() warms up decoding without ever
  // visibly autoplaying, which is what makes the later currentTime seeks
  // actually render on desktop.
  useEffect(() => {
    const video = videoRef.current;
    if (!video || skipVideo) return;

    const warmUp = () => {
      const playPromise = video.play();
      if (playPromise && typeof playPromise.then === 'function') {
        playPromise
          .then(() => {
            video.pause();
          })
          .catch(() => {
            // Autoplay warm-up blocked; scroll seeking still attempts best-effort decode.
          });
      }
    };

    if (video.readyState >= 2) {
      warmUp();
    } else {
      video.addEventListener('loadeddata', warmUp, { once: true });
    }

    return () => {
      video.removeEventListener('loadeddata', warmUp);
      if (pendingFrameRef.current !== null) {
        cancelAnimationFrame(pendingFrameRef.current);
        pendingFrameRef.current = null;
      }
    };
  }, [skipVideo]);

  useMotionValueEvent(scrollYProgress, 'change', (value) => {
    const video = videoRef.current;
    if (!video || skipVideo || reducedMotion) return;

    if (pendingFrameRef.current !== null) cancelAnimationFrame(pendingFrameRef.current);
    pendingFrameRef.current = requestAnimationFrame(() => {
      pendingFrameRef.current = null;
      if (!Number.isFinite(video.duration) || video.duration === 0) {
        return;
      }
      const target = Math.min(Math.max(value, 0), 1) * video.duration;
      video.currentTime = target;
    });
  });

  if (skipVideo) {
    return (
      <div
        className="pointer-events-none absolute inset-0 -z-10 overflow-hidden bg-[radial-gradient(ellipse_at_top,rgba(37,99,235,0.06),transparent_65%)]"
        aria-hidden="true"
      />
    );
  }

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
