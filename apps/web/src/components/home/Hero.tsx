import { useRef } from 'react';
import { motion, useMotionValueEvent, useScroll, useTransform } from 'framer-motion';
import { Scene3D } from '@/components/three/Scene3D';
import { HeroStaticVisual } from '@/components/three/StaticVisuals';
import { LazyAvatarScene } from '@/scenes/lazy-scenes';
import { MagneticButton } from '@/components/motion/MagneticButton';
import { Icon } from '@/components/ui/Icon';
import { useReducedMotion } from '@/hooks/use-reduced-motion';

const TRUST_POINTS = [
  'Live batches with real trainers',
  'Verified, shareable certificates',
  'Lifetime access to every lesson',
];

/**
 * Home hero.
 *
 * Left: the headline, CTAs and trust points — all plain HTML, so nothing that
 * matters is trapped in a canvas.
 *
 * Right: an animated 3D learner who floats, breathes, blinks, waves and turns
 * to follow the pointer, standing on a lit plinth with the learning artefacts
 * orbiting them. Scrolling pushes the whole composition back and fades it out
 * as the next section takes focus.
 */
export function Hero() {
  const reducedMotion = useReducedMotion();
  const heroRef = useRef<HTMLElement>(null);

  /* Scroll progress is mirrored into a ref so the scene can read it every frame
     without triggering a React render on each scroll event. */
  const sceneProgress = useRef(0);
  const { scrollYProgress } = useScroll({
    target: heroRef,
    offset: ['start start', 'end start'],
  });
  useMotionValueEvent(scrollYProgress, 'change', (value) => {
    sceneProgress.current = reducedMotion ? 0 : value;
  });

  // The DOM layer recedes in step with the character.
  const visualScale = useTransform(scrollYProgress, [0, 1], [1, 0.9]);
  const visualOpacity = useTransform(scrollYProgress, [0, 0.85], [1, 0.35]);
  const visualY = useTransform(scrollYProgress, [0, 1], [0, 40]);

  return (
    <section
      ref={heroRef}
      className="relative isolate overflow-hidden bg-hero-light"
      aria-labelledby="hero-heading"
    >
      <div className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[30rem] bg-gradient-to-b from-brand-50/60 to-transparent" />

      <div className="container-page relative grid items-center gap-12 py-16 sm:py-20 lg:min-h-[46rem] lg:grid-cols-[minmax(0,0.92fr)_minmax(0,1.08fr)] lg:gap-8 lg:py-24">
        {/* ---------------- Copy ---------------- */}
        <motion.div
          initial={reducedMotion ? false : { opacity: 0, y: 28 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: reducedMotion ? 0 : 0.7, ease: [0.16, 1, 0.3, 1] }}
          className="relative z-10 max-w-2xl text-center lg:text-left"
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
            Expert-led online courses, live batches and verified certificates — everything you need
            to turn ambition into in-demand skills.
          </p>

          <div className="mt-9 flex flex-col items-center gap-3 sm:flex-row lg:justify-start">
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

        {/* ---------------- The learner ---------------- */}
        <motion.div
          initial={reducedMotion ? false : { opacity: 0, scale: 0.85, y: 30, rotateY: -10 }}
          animate={{ opacity: 1, scale: 1, y: 0, rotateY: 0 }}
          transition={{
            duration: reducedMotion ? 0 : 0.9,
            delay: reducedMotion ? 0 : 0.15,
            ease: [0.16, 1, 0.3, 1],
          }}
          style={
            reducedMotion
              ? undefined
              : {
                  scale: visualScale,
                  opacity: visualOpacity,
                  y: visualY,
                  transformPerspective: 1400,
                }
          }
          className="relative z-0 mx-auto w-full max-w-xl lg:max-w-none"
        >
          <Scene3D
            className="aspect-[5/4] w-full rounded-hero sm:aspect-[4/3] lg:aspect-square"
            fallback={<HeroStaticVisual />}
          >
            <LazyAvatarScene progressRef={sceneProgress} />
          </Scene3D>

          <div className="surface-glass pointer-events-none absolute bottom-6 right-4 hidden rounded-panel px-4 py-3 lg:block">
            <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-400">
              Your next graduate
            </p>
            <p className="mt-0.5 text-sm font-semibold text-slate-800">
              Technology meets ambition
            </p>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
