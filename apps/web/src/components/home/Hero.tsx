import { useEffect, useRef, useState, type MutableRefObject } from 'react';
import { motion, useMotionValueEvent, useScroll, useSpring, useTransform, type MotionValue } from 'framer-motion';
import { Scene3D } from '@/components/three/Scene3D';
import { HeroStaticVisual } from '@/components/three/StaticVisuals';
import { BrainAnchor } from '@/components/three/BrainAnchor';
import { MAX_IMPLEMENTED_PROGRESS } from '@/components/three/hero-transformation';
import { LazyHeroScene } from '@/scenes/lazy-scenes';
import { MagneticButton } from '@/components/motion/MagneticButton';
import { CountUp } from '@/components/motion/CountUp';
import { Icon } from '@/components/ui/Icon';
import { useReducedMotion } from '@/hooks/use-reduced-motion';
import { useDeviceCapabilities } from '@/hooks/use-device-capabilities';

const TRUST_POINTS: Array<{ icon: 'video' | 'academic' | 'award'; label: string }> = [
  { icon: 'video', label: 'Live & recorded' },
  { icon: 'academic', label: 'Expert mentors' },
  { icon: 'award', label: 'Verified certificate' },
];

function HeroCopy({
  reducedMotion,
  style,
}: {
  reducedMotion: boolean;
  style?: { y: MotionValue<number>; opacity: MotionValue<number> };
}) {
  return (
    <motion.div
      initial={reducedMotion ? false : { opacity: 0, y: 28 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: reducedMotion ? 0 : 0.7, ease: [0.16, 1, 0.3, 1] }}
      style={reducedMotion ? undefined : style}
      className="relative z-10 max-w-2xl text-center lg:text-left"
    >
      <span className="eyebrow border-white/25 bg-white/10 text-white backdrop-blur">
        <span className="relative flex h-2 w-2">
          <span className="absolute inline-flex h-full w-full animate-pulse-ring rounded-full bg-cyan-400" />
          <span className="relative inline-flex h-2 w-2 rounded-full bg-cyan-400" />
        </span>
        Premium learning, built for progress
      </span>

      <h1
        id="hero-heading"
        className="mt-6 text-[2.6rem] font-extrabold leading-[1.05] tracking-[-0.04em] text-white sm:text-5xl lg:text-6xl"
      >
        Learn without limits.
        <span className="mt-1 block bg-[length:200%_200%] bg-gradient-to-r from-brand-400 via-violet-400 to-cyan-300 bg-clip-text text-transparent animate-gradient-pan">
          Build what&apos;s next.
        </span>
      </h1>

      <p className="mt-6 max-w-xl text-base leading-8 text-slate-200 sm:text-lg">
        Expert-led online courses, live batches and verified certificates — everything you need
        to turn ambition into in-demand skills.
      </p>

      <div className="mt-9 flex flex-col items-center gap-3 sm:flex-row lg:justify-start">
        <MagneticButton to="/courses" className="btn-primary w-full px-7 py-3.5 sm:w-auto">
          Explore Courses
          <Icon name="arrow-right" size={16} />
        </MagneticButton>
        <a href="#categories" className="btn-secondary w-full px-7 py-3.5 sm:w-auto">
          Explore Topics
        </a>
      </div>

      {/* Light-weight trust row — supports the CTA without competing
          with the brain for visual weight. */}
      <div className="mt-8 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 border-t border-white/20 pt-6 lg:justify-start">
        {TRUST_POINTS.map((point, index) => (
          <motion.span
            key={point.label}
            initial={reducedMotion ? false : { opacity: 0, x: -10 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{
              duration: reducedMotion ? 0 : 0.4,
              delay: reducedMotion ? 0 : 0.35 + index * 0.08,
              ease: [0.16, 1, 0.3, 1],
            }}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-200"
          >
            <Icon name={point.icon} size={14} className="text-cyan-300" />
            {point.label}
          </motion.span>
        ))}
      </div>
    </motion.div>
  );
}

function HeroVideoBackground({
  reducedMotion,
  gradeOpacity,
  cameraStyle,
  sceneProgress,
  scrubbingEnabled,
  active,
}: {
  reducedMotion: boolean;
  gradeOpacity: MotionValue<number>;
  cameraStyle?: { scale: MotionValue<number>; x: MotionValue<number>; y: MotionValue<number> };
  sceneProgress: MutableRefObject<number>;
  scrubbingEnabled: boolean;
  /** False once the hero has scrolled well out of view — pauses the video
   *  seek loop and the WebGL render loop instead of letting them burn CPU/GPU
   *  cycles (and steal frame budget from the rest of the page) forever. */
  active: boolean;
}) {
  return (
    <>
      {/* The brain: a scroll-scrubbed video filling the entire hero, with a
          transparent WebGL layer of cybernetic detail on top. Both live inside
          the SAME camera-choreography wrapper, so scale/position "camera" moves
          apply identically to both — though note the video has its own
          independent camera motion, so the WebGL layer's anchor points are no
          longer guaranteed to land on the brain the way they did against the
          old static, boxed image. */}
      <motion.div
        style={reducedMotion || !cameraStyle ? undefined : cameraStyle}
        className="absolute inset-0 h-full w-full overflow-hidden"
      >
        <BrainAnchor
          gradeOpacity={gradeOpacity}
          sceneProgress={sceneProgress}
          scrubbingEnabled={scrubbingEnabled && active}
        />
        <div className="absolute inset-0">
          <Scene3D className="h-full w-full" fallback={<HeroStaticVisual />}>
            <LazyHeroScene progressRef={sceneProgress} active={active} />
          </Scene3D>
        </div>
      </motion.div>

      {/* Cinematic vignette — keeps the copy legible against whatever the video
          is doing underneath without flattening it into a heavy dark panel. */}
      <div className="pointer-events-none absolute inset-0 z-[1] bg-[radial-gradient(ellipse_65%_55%_at_38%_45%,rgba(2,6,23,0.62),transparent_72%)]" />

      <div className="surface-glass pointer-events-none absolute bottom-8 left-8 z-[2] hidden rounded-panel px-4 py-3 lg:block">
        <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-400">
          Learners growing with us
        </p>
        <p className="mt-0.5 text-lg font-bold text-slate-900">
          <CountUp value={4000} suffix="+" duration={1400} />
        </p>
      </div>

      <div className="surface-glass pointer-events-none absolute bottom-8 right-8 z-[2] hidden rounded-panel px-4 py-3 lg:block">
        <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-400">
          Powered by AI-driven learning
        </p>
        <p className="mt-0.5 text-sm font-semibold text-slate-800">Every course, one network</p>
      </div>
    </>
  );
}

/**
 * Home hero — the primary cinematic 3D scroll experience: a long pinned
 * section (not just a normal-height one) so the existing five-state brain
 * transformation (`hero-transformation.ts`) plays out across a genuinely
 * cinematic scroll distance instead of racing by in one viewport. The state
 * math itself is untouched — only the scroll distance it's read across
 * changed, which is what makes the journey feel continuous rather than five
 * quick cuts.
 *
 * The brain video is now a full-bleed background rather than a boxed side
 * panel — the copy overlays directly on top of it, with a radial vignette
 * for legibility, so this is a real full-viewport cinematic hero rather than
 * a light page with a video widget on the right.
 *
 * Reduced motion and low device tier both skip the pinned/scrubbed version
 * entirely (the same choice already made for the WhyUs and course-discovery
 * scroll sections) — a short, normal-flow Hero with the static brain
 * fallback instead, so nobody scrolls through 400+vh of nothing changing.
 */
export function Hero() {
  const reducedMotion = useReducedMotion();
  const { tier, isMobile } = useDeviceCapabilities();
  const containerRef = useRef<HTMLElement>(null);

  /* The hero's video-scrub loop and WebGL render loop otherwise run forever
     once mounted — there was no visibility gating anywhere in this codebase,
     so both kept consuming CPU/GPU on every single frame long after the
     section scrolled out of view, stealing frame budget from scrolling
     everywhere else on the page. A generous rootMargin keeps both loops warm
     for a while before/after the section is actually on-screen, so pausing
     and resuming is never visible as a pop. */
  const [isInView, setIsInView] = useState(true);
  useEffect(() => {
    const node = containerRef.current;
    if (!node || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(([entry]) => setIsInView(entry.isIntersecting), {
      rootMargin: '600px 0px 600px 0px',
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  /* Scroll progress is mirrored into a ref so the scene can read it every frame
     without triggering a React render on each scroll event. Clamped to
     MAX_IMPLEMENTED_PROGRESS so scrolling further never reveals a state that
     hasn't been built and reviewed yet. */
  const sceneProgress = useRef(0);
  const { scrollYProgress: rawScrollYProgress } = useScroll({
    target: containerRef,
    offset: ['start start', 'end end'],
  });
  /* A little spring smoothing on the raw scroll value — the same technique
     `Scroll3D` already uses elsewhere on this site — so every consumer below
     (camera choreography, content fade, the video/WebGL progress ref) eases
     rather than snaps on each wheel/trackpad tick, instead of each one
     needing its own smoothing. */
  const scrollYProgress = useSpring(rawScrollYProgress, {
    stiffness: 210,
    damping: 38,
    mass: 0.3,
    restDelta: 0.001,
  });
  useMotionValueEvent(scrollYProgress, 'change', (value) => {
    sceneProgress.current = reducedMotion ? 0 : Math.min(Math.max(value, 0), MAX_IMPLEMENTED_PROGRESS);
  });

  /* The brain video's cool colour-grade tracks the same progress as the
     cybernetic layer, so the two stay in lockstep without a second scroll listener. */
  const gradeOpacity = useTransform(scrollYProgress, [0, 0.7, 1], [0, 0.28, 0.4]);

  /* Camera choreography (spec section 7): a shared scale/x/y "dolly" applied
     to the SAME wrapper that contains both the brain video and the WebGL
     canvas, so the two layers move in lockstep and anchor alignment never
     drifts. Amplitude is halved on mobile — small screens both amplify motion
     sickness and have less room for lateral movement to read as intentional. */
  const cameraAmplitude = isMobile ? 0.5 : 1;
  const cameraScale = useTransform(
    scrollYProgress,
    [0, 0.2, 0.4, 0.6, 0.8, 0.9, 1],
    [0.95, 1, 1, 1 + 0.03 * cameraAmplitude, 1 + 0.07 * cameraAmplitude, 1 + 0.09 * cameraAmplitude, 1 + 0.1 * cameraAmplitude],
  );
  const cameraX = useTransform(scrollYProgress, [0, 0.4, 0.6, 1], [0, 0, -14 * cameraAmplitude, 0]);
  const cameraY = useTransform(scrollYProgress, [0, 0.6, 0.8, 1], [0, 0, -10 * cameraAmplitude, -18 * cameraAmplitude]);
  const cameraStyle = { scale: cameraScale, x: cameraX, y: cameraY };

  /* Hero content participation (spec section 17): fully visible early, recedes
     while the brain becomes dominant mid-journey, re-emphasises toward the
     close for the final-CTA moment, then exits right as the section releases.
     Never reaches 0 mid-journey and pointer-events stay on throughout, so the
     CTA/nav remain reachable at every scroll position (spec section 29). */
  const contentOpacity = useTransform(scrollYProgress, [0, 0.2, 0.5, 0.8, 0.92, 1], [1, 1, 0.18, 0.18, 0.92, 0]);
  const contentY = useTransform(scrollYProgress, [0, 0.2, 0.5, 0.8, 1], [0, 0, -22, -22, 10]);
  const contentStyle = { y: contentY, opacity: contentOpacity };

  // "Scroll to explore" cue fades out early — the pinned range is long, so it
  // shouldn't linger for a large fraction of it.
  const cueOpacity = useTransform(scrollYProgress, [0, 0.05], [1, 0]);

  const useShortHero = reducedMotion || tier === 'low';

  if (useShortHero) {
    return (
      <section
        ref={containerRef}
        className="relative isolate overflow-hidden bg-slate-950"
        aria-labelledby="hero-heading"
      >
        <HeroVideoBackground
          reducedMotion={reducedMotion}
          gradeOpacity={gradeOpacity}
          sceneProgress={sceneProgress}
          scrubbingEnabled={false}
          active={isInView}
        />

        <div className="container-page relative z-10 flex min-h-[42rem] items-center py-16 sm:py-20 lg:py-24">
          <HeroCopy reducedMotion={reducedMotion} />
        </div>
      </section>
    );
  }

  return (
    <section
      ref={containerRef}
      className="relative h-[560vh] w-full sm:h-[680vh] lg:h-[820vh]"
      aria-labelledby="hero-heading"
    >
      <div className="sticky top-0 isolate h-screen w-full overflow-hidden bg-slate-950">
        <HeroVideoBackground
          reducedMotion={false}
          gradeOpacity={gradeOpacity}
          cameraStyle={cameraStyle}
          sceneProgress={sceneProgress}
          scrubbingEnabled
          active={isInView}
        />

        <div className="container-page relative z-10 flex h-full items-center">
          <HeroCopy reducedMotion={false} style={contentStyle} />
        </div>

        {/* ---------------- Scroll cue ---------------- */}
        <motion.div
          style={{ opacity: cueOpacity }}
          className="pointer-events-none absolute inset-x-0 bottom-6 z-10 hidden flex-col items-center gap-1.5 text-white/70 lg:flex"
        >
          <span className="text-[10px] font-semibold uppercase tracking-[0.2em]">Scroll to explore</span>
          <Icon name="chevron-down" size={18} className="animate-bounce" />
        </motion.div>
      </div>
    </section>
  );
}
