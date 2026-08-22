import { useRef } from 'react';
import { motion, useScroll, useTransform } from 'framer-motion';
import heroVideo from '@/assets/videos/hero-learning.mp4';
import heroPoster from '@/assets/videos/hero-learning-poster.jpg';
import { MagneticButton } from '@/components/motion/MagneticButton';
import { Icon } from '@/components/ui/Icon';
import { useReducedMotion } from '@/hooks/use-reduced-motion';
import { useDeviceCapabilities } from '@/hooks/use-device-capabilities';
import { useScrollScrubVideo } from '@/hooks/use-scroll-scrub-video';

const TRUST_POINTS = [
  'Live batches with real trainers',
  'Verified, shareable certificates',
  'Lifetime access to every lesson',
];

/**
 * Cinematic scroll hero.
 *
 * The clip never plays on its own — scrolling *is* the transport. The playhead
 * is bound to scroll position and freezes the instant you stop, while the stage
 * around it performs its own choreography: a tilted 3D card on the right rotates
 * flat, scales up and expands to full-bleed, then recedes to hand focus to the
 * next section.
 *
 * `hero-learning.mp4` is encoded with a keyframe every 4 frames so each seek
 * decodes at most 3 — scrubbing stays smooth without an all-keyframe file.
 */
export function Hero() {
  const reducedMotion = useReducedMotion();
  const { isMobile, isTablet } = useDeviceCapabilities();
  /* The sticky stage needs a wide viewport to hold copy and footage side by
     side — below 1024px it becomes a stacked card instead. */
  const isCompact = isMobile || isTablet;

  const trackRef = useRef<HTMLElement>(null);

  /* Pinned range drives the desktop choreography; the pass-through range is
     what scrubs the clip on a compact layout, where there is no tall track. */
  const { scrollYProgress } = useScroll({
    target: trackRef,
    offset: ['start start', 'end end'],
  });
  const { scrollYProgress: passProgress } = useScroll({
    target: trackRef,
    offset: ['start end', 'end start'],
  });

  const { videoRef, stageRef, isReady, shouldLoad, onLoadedData } = useScrollScrubVideo(
    isCompact ? passProgress : scrollYProgress,
  );

  /* ---- Choreography ------------------------------------------------------
     Phase 1 (0 → .35)   copy fades and lifts away
     Phase 2 (0 → .62)   card rotates flat, expands to full-bleed
     Phase 3 (.55 → .75) caption resolves over the footage
     Phase 4 (.88 → 1)   stage recedes into the next section
     ---------------------------------------------------------------------- */
  const copyOpacity = useTransform(scrollYProgress, [0, 0.32], [1, 0]);
  const copyY = useTransform(scrollYProgress, [0, 0.32], [0, -48]);

  const frameTop = useTransform(scrollYProgress, [0, 0.62], ['14%', '0%']);
  const frameBottom = useTransform(scrollYProgress, [0, 0.62], ['14%', '0%']);
  const frameLeft = useTransform(scrollYProgress, [0, 0.62], ['50%', '0%']);
  const frameRight = useTransform(scrollYProgress, [0, 0.62], ['4%', '0%']);
  const frameRotateY = useTransform(scrollYProgress, [0, 0.62], [-12, 0]);
  const frameRotateX = useTransform(scrollYProgress, [0, 0.62], [8, 0]);
  const frameRadius = useTransform(scrollYProgress, [0, 0.62], [32, 0]);

  const scrimOpacity = useTransform(scrollYProgress, [0.3, 0.62], [0, 1]);
  const captionOpacity = useTransform(scrollYProgress, [0.55, 0.75], [0, 1]);
  const captionY = useTransform(scrollYProgress, [0.55, 0.75], [24, 0]);

  const stageScale = useTransform(scrollYProgress, [0.88, 1], [1, 0.95]);
  const stageOpacity = useTransform(scrollYProgress, [0.9, 1], [1, 0.55]);
  const cueOpacity = useTransform(scrollYProgress, [0, 0.12], [1, 0]);

  const videoLayer = (
    <>
      {/* The real first frame, painted immediately and kept as the permanent
          visual on data-saver connections and under reduced motion. */}
      <img
        src={heroPoster}
        alt=""
        className="absolute inset-0 h-full w-full object-cover transition-opacity duration-500 ease-out"
        style={{ opacity: isReady ? 0 : 1 }}
      />

      {shouldLoad && (
        <video
          ref={videoRef}
          className="absolute inset-0 h-full w-full object-cover transition-opacity duration-500 ease-out"
          style={{ opacity: isReady ? 1 : 0 }}
          src={heroVideo}
          poster={heroPoster}
          muted
          playsInline
          /* Scrubbing can only reach buffered data, so the clip is fetched in
             full — it is never played, only seeked. */
          preload="auto"
          disablePictureInPicture
          onLoadedData={onLoadedData}
          aria-hidden="true"
        />
      )}
    </>
  );

  /* ---------------------------------------------------------------------
     Phone and tablet: no sticky scroll stage. A tall track that hijacks the
     first two screens is hostile on a small viewport, so the clip is simply
     a rounded card under the copy.
     --------------------------------------------------------------------- */
  if (isCompact) {
    return (
      <section
        ref={trackRef}
        className="relative isolate overflow-hidden bg-hero-light"
        aria-labelledby="hero-heading"
      >
        <div className="container-page py-14 sm:py-16">
          <HeroCopy reducedMotion={reducedMotion} />

          <div
            ref={stageRef}
            className="relative mt-10 aspect-[4/3] w-full overflow-hidden rounded-hero shadow-depth sm:aspect-[16/10]"
          >
            {videoLayer}
            <div className="pointer-events-none absolute inset-0 rounded-hero ring-1 ring-inset ring-white/25" />
          </div>
        </div>
      </section>
    );
  }

  /* ---------------------------------------------------------------------
     Desktop (>= 1024px): sticky cinematic stage.
     --------------------------------------------------------------------- */
  return (
    <section
      ref={trackRef}
      className="relative"
      style={{ height: reducedMotion ? undefined : '230vh' }}
      aria-labelledby="hero-heading"
    >
      <motion.div
        ref={stageRef}
        className="sticky top-16 isolate h-[calc(100vh-4rem)] min-h-[36rem] overflow-hidden bg-hero-light [perspective:1600px]"
        style={reducedMotion ? undefined : { scale: stageScale, opacity: stageOpacity }}
      >
        <div className="pointer-events-none absolute -left-24 top-10 h-80 w-80 rounded-full bg-brand-200/25 blur-3xl" />
        <div className="pointer-events-none absolute -right-16 bottom-0 h-80 w-80 rounded-full bg-violet-200/20 blur-3xl" />

        {/* ---- Copy ---- */}
        <motion.div
          className="container-page relative z-20 flex h-full max-w-7xl items-center"
          style={reducedMotion ? undefined : { opacity: copyOpacity, y: copyY }}
        >
          {/* Width tracks the frame's start inset so copy and footage never
              collide between 1024px and ultrawide. */}
          <div className="w-[42%] max-w-xl">
            <HeroCopy reducedMotion={reducedMotion} />
          </div>
        </motion.div>

        {/* ---- Cinematic frame ---- */}
        <motion.div
          className="absolute z-10 overflow-hidden shadow-depth [transform-style:preserve-3d]"
          style={
            reducedMotion
              ? // Held in its card position: full-bleed would put dark footage
                // behind the headline, which no scrim can make safely legible.
                { top: '14%', bottom: '14%', left: '50%', right: '4%', borderRadius: 32 }
              : {
                  top: frameTop,
                  bottom: frameBottom,
                  left: frameLeft,
                  right: frameRight,
                  rotateX: frameRotateX,
                  rotateY: frameRotateY,
                  borderRadius: frameRadius,
                }
          }
        >
          {videoLayer}

          {/* Scrim resolves as the frame goes full-bleed so the caption stays
              legible over any footage. */}
          <motion.div
            className="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-950/55 via-slate-950/10 to-transparent"
            style={reducedMotion ? { opacity: 0 } : { opacity: scrimOpacity }}
          />
          <div className="pointer-events-none absolute inset-0 ring-1 ring-inset ring-white/20" />

          {/* ---- Caption over the footage ---- */}
          <motion.figcaption
            className="absolute bottom-6 left-6 max-w-md lg:bottom-10 lg:left-10"
            style={
              reducedMotion ? { opacity: 0, pointerEvents: 'none' } : { opacity: captionOpacity, y: captionY }
            }
          >
            <div className="surface-glass rounded-surface px-6 py-5">
              <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-brand-600">
                Future Learning Universe
              </p>
              <p className="mt-2 text-lg font-semibold leading-snug text-slate-900">
                Where technology meets ambition
              </p>
              <p className="mt-1.5 text-sm leading-6 text-slate-600">
                Live batches, recorded lessons and verified certificates — one continuous journey.
              </p>
            </div>
          </motion.figcaption>
        </motion.div>

        {/* ---- Scroll cue ---- */}
        {!reducedMotion && (
          <motion.div
            className="pointer-events-none absolute inset-x-0 bottom-7 z-20 flex justify-center"
            style={{ opacity: cueOpacity }}
          >
            <span className="flex flex-col items-center gap-2 text-[11px] font-medium uppercase tracking-[0.16em] text-slate-400">
              Scroll
              <span className="flex h-9 w-5 items-start justify-center rounded-full border border-slate-300 p-1">
                <span className="h-2 w-1 animate-float-soft rounded-full bg-brand-500" />
              </span>
            </span>
          </motion.div>
        )}
      </motion.div>
    </section>
  );
}

/** Headline block — plain HTML so it stays crawlable and screen-readable. */
function HeroCopy({ reducedMotion }: { reducedMotion: boolean }) {
  return (
    <motion.div
      initial={reducedMotion ? false : { opacity: 0, y: 28 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: reducedMotion ? 0 : 0.7, ease: [0.16, 1, 0.3, 1] }}
      className="text-center md:text-left"
    >
      <span className="eyebrow">
        <span className="relative flex h-2 w-2">
          <span className="absolute inline-flex h-full w-full animate-pulse-ring rounded-full bg-cyan-400" />
          <span className="relative inline-flex h-2 w-2 rounded-full bg-cyan-500" />
        </span>
        Premium learning, built for progress
      </span>

      <h1
        id="hero-heading"
        className="mt-6 text-[2.6rem] font-extrabold leading-[1.05] tracking-[-0.04em] text-slate-900 sm:text-5xl lg:text-6xl"
      >
        Learn without limits.
        <span className="mt-1 block text-gradient-brand">Build what&apos;s next.</span>
      </h1>

      <p className="mt-6 max-w-xl text-base leading-8 text-slate-600 sm:text-lg">
        Expert-led online courses, live batches and verified certificates — everything you need to
        turn ambition into in-demand skills.
      </p>

      <div className="mt-9 flex flex-col items-center gap-3 sm:flex-row md:justify-start">
        <MagneticButton to="/courses" className="btn-primary w-full px-7 py-3.5 sm:w-auto">
          Browse Courses
          <Icon name="arrow-right" size={16} />
        </MagneticButton>
        <a href="#categories" className="btn-secondary w-full px-7 py-3.5 sm:w-auto">
          Explore Topics
        </a>
      </div>

      <ul className="mt-10 space-y-3 border-t border-slate-200/80 pt-8 text-left">
        {TRUST_POINTS.map((point, index) => (
          <motion.li
            key={point}
            initial={reducedMotion ? false : { opacity: 0, x: -12 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{
              duration: reducedMotion ? 0 : 0.45,
              delay: reducedMotion ? 0 : 0.35 + index * 0.09,
              ease: [0.16, 1, 0.3, 1],
            }}
            className="flex items-center gap-3 text-sm text-slate-600"
          >
            <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-emerald-50 text-[11px] font-bold text-emerald-600">
              ✓
            </span>
            {point}
          </motion.li>
        ))}
      </ul>
    </motion.div>
  );
}
