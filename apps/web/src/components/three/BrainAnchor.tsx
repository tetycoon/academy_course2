import { useEffect, useRef, type MutableRefObject } from 'react';
import { motion, type MotionValue } from 'framer-motion';
import heroBrainVideo from '@/assets/videos/hero-brain-scroll.mp4';
import heroBrainPoster from '@/assets/images/hero-brain-scroll-poster.jpg';

const HERO_BRAIN_VIDEO_SRC = heroBrainVideo;
const HERO_BRAIN_POSTER_SRC = heroBrainPoster;

/**
 * The supplied clip has a burned-in demo nav bar across the very top and a
 * small watermark in the bottom-right corner — neither can be toggled off,
 * they're baked into the footage. The nav bar occupies roughly the top 9.7%
 * of the 720px source (~70px); the previous 10% crop left almost no margin
 * and text was still visible during scrolling. Raised to 15% for real
 * headroom, plus a dark gradient mask right at the crop edge as a second,
 * belt-and-suspenders layer of coverage in case the crop percentage is still
 * imprecise (it hasn't been visually re-confirmed in a browser). The
 * brain's own crown gets shaved a bit more in the clip's closing frames as a
 * result — an accepted trade-off given the alternative is visible text.
 */
const TOP_CROP_PERCENT = 15;

interface BrainAnchorProps {
  /** 0 → 1 grade intensity (cool blue/cyan tint) tracking the same scroll progress as the cybernetic layer. */
  gradeOpacity: MotionValue<number>;
  /** Same live 0–1 progress ref fed to the Hero's WebGL scene — reused here instead of a second scroll subscription. */
  sceneProgress: MutableRefObject<number>;
  /** Off in the short/reduced-motion/low-tier Hero path: the video just shows its poster frame, no RAF loop, no warm-up. */
  scrubbingEnabled: boolean;
}

/**
 * The stable visual anchor for the hero (spec sections 11, 13, 83): now a
 * scroll-scrubbed video instead of a static image — its own `currentTime` is
 * driven by the same progress ref the cybernetic layer reads, so the two
 * never fall out of sync and there's only one RAF loop for the whole
 * composition beyond React Three Fiber's own render loop.
 *
 * IMPORTANT CAVEAT: `CyberneticLayer`'s anchor points (temple/ear/neck/...)
 * were tuned against the OLD static image's one fixed camera angle. This
 * clip has its own independent camera zoom/rotation over time, so those
 * anchors will very likely no longer land on the brain consistently across
 * the timeline. Left untouched per explicit instruction not to modify
 * `CyberneticLayer` — flagging here so it isn't a silent surprise.
 */
/** Minimum time between seeks — caps how often we ask the browser to decode
 *  an arbitrary video frame. Seeking on every animation frame (up to 60/sec)
 *  is what was originally causing the reported lag. `hero-brain-scroll.mp4`
 *  is now encoded with a keyframe every 6 frames (0.25s) specifically so a
 *  seek never needs to decode more than 5 frames forward — much cheaper than
 *  the original's long keyframe interval, so this can run closer to full
 *  frame rate without reintroducing the lag. */
const MIN_SEEK_INTERVAL_MS = 33;
/** Below this many seconds of drift, skip the seek entirely — avoids
 *  re-seeking to a target the video has already effectively reached. */
const MIN_SEEK_DELTA_SECONDS = 0.035;

export function BrainAnchor({ gradeOpacity, sceneProgress, scrubbingEnabled }: BrainAnchorProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const appliedTimeRef = useRef(0);
  const lastSeekAtRef = useRef(0);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    if (!scrubbingEnabled) {
      video.currentTime = 0;
      return;
    }

    // Warm-up: a <video> that has never played will often only ever decode
    // its first frame. A muted, immediately-paused play() forces the decoder
    // pipeline to start without ever visibly autoplaying.
    const warmUp = () => {
      const playPromise = video.play();
      if (playPromise && typeof playPromise.then === 'function') {
        playPromise.then(() => video.pause()).catch(() => {});
      }
    };
    if (video.readyState >= 2) {
      warmUp();
    } else {
      video.addEventListener('loadeddata', warmUp, { once: true });
    }

    let rafId: number;
    const tick = (now: number) => {
      rafId = requestAnimationFrame(tick);
      const duration = video.duration;
      if (!Number.isFinite(duration) || duration <= 0) return;

      // The lerp toward the scroll target runs every frame (cheap, just
      // arithmetic) so it stays responsive; only the actual video.currentTime
      // WRITE — the expensive part, since it triggers a decode — is throttled.
      // A lower factor here trades a little immediacy for a visibly silkier
      // catch-up — the video eases toward the scroll position instead of
      // snapping to it.
      const targetTime = sceneProgress.current * duration;
      appliedTimeRef.current += (targetTime - appliedTimeRef.current) * 0.18;

      const dueForSeek = now - lastSeekAtRef.current >= MIN_SEEK_INTERVAL_MS;
      if (dueForSeek && Math.abs(video.currentTime - appliedTimeRef.current) > MIN_SEEK_DELTA_SECONDS) {
        video.currentTime = appliedTimeRef.current;
        lastSeekAtRef.current = now;
      }
    };
    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      video.removeEventListener('loadeddata', warmUp);
    };
  }, [scrubbingEnabled, sceneProgress]);

  return (
    <div className="absolute inset-0 overflow-hidden" aria-hidden="true">
      <video
        ref={videoRef}
        src={HERO_BRAIN_VIDEO_SRC}
        poster={HERO_BRAIN_POSTER_SRC}
        muted
        playsInline
        preload="auto"
        className="absolute left-0 w-full object-cover"
        style={{
          top: `-${TOP_CROP_PERCENT}%`,
          height: `${100 + TOP_CROP_PERCENT}%`,
        }}
      />
      <motion.div
        className="pointer-events-none absolute inset-0 bg-gradient-to-br from-brand-500/25 via-cyan-400/15 to-violet-500/20 mix-blend-color"
        style={{ opacity: gradeOpacity }}
      />
      {/* Soft vignette over the clip's burned-in corner watermark. */}
      <div className="pointer-events-none absolute bottom-0 right-0 h-[18%] w-[18%] bg-[radial-gradient(circle_at_bottom_right,rgba(255,255,255,0.85),transparent_72%)]" />
      {/* Second, belt-and-suspenders layer over the nav-bar crop edge — dark
          (matching the clip's own background) so any residual sliver of text
          right at the crop boundary is covered rather than relying on the
          crop percentage alone being pixel-perfect. */}
      <div className="pointer-events-none absolute inset-x-0 top-0 h-[6%] bg-gradient-to-b from-slate-950 via-slate-950/70 to-transparent" />
    </div>
  );
}
