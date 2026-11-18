import { motion, useScroll, useTransform, type Variants } from 'framer-motion';
import { useRef } from 'react';
import { MagneticButton } from '@/components/motion/MagneticButton';
import { CountUp } from '@/components/motion/CountUp';
import { Icon, type IconName } from '@/components/ui/Icon';
import { useReducedMotion } from '@/hooks/use-reduced-motion';
import { useDeviceCapabilities } from '@/hooks/use-device-capabilities';
import heroBrainVideo from '@/assets/videos/hero-brain-scroll.mp4';
import heroBrainPoster from '@/assets/images/hero-brain-scroll-poster.jpg';

const TRUST_POINTS: Array<{ icon: IconName; label: string }> = [
  { icon: 'video', label: 'Live & recorded' },
  { icon: 'academic', label: 'Expert mentors' },
  { icon: 'award', label: 'Verified certificate' },
];

const STATS: Array<{ icon: IconName; value: number; suffix: string; label: string }> = [
  { icon: 'users', value: 1000, suffix: '+', label: 'Active learners' },
  { icon: 'book', value: 25, suffix: '+', label: 'Expert courses' },
  { icon: 'award', value: 100, suffix: '%', label: 'Success rate' },
];

const containerVariants: Variants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { staggerChildren: 0.12, delayChildren: 0.15 },
  },
};

const itemVariants: Variants = {
  hidden: { opacity: 0, y: 28 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.65, ease: [0.16, 1, 0.3, 1] as const },
  },
};

/** Decorative star field — static lightweight dots on mobile, animated on desktop. */
function StarField({ lightweight }: { lightweight: boolean }) {
  const starCount = lightweight ? 16 : 60;
  const stars = Array.from({ length: starCount }, (_, i) => ({
    id: i,
    left: (i * 37 + 11) % 100,
    top: (i * 53 + 7) % 100,
    size: (i % 3) + 1,
    delay: (i % 10) / 10,
    duration: 2 + (i % 5),
  }));

  return (
    <div className="pointer-events-none absolute inset-0" aria-hidden="true">
      {stars.map((star) =>
        lightweight ? (
          <span
            key={star.id}
            className="absolute rounded-full bg-white"
            style={{
              left: `${star.left}%`,
              top: `${star.top}%`,
              width: star.size,
              height: star.size,
              opacity: 0.35,
            }}
          />
        ) : (
          <motion.span
            key={star.id}
            className="absolute rounded-full bg-white"
            style={{
              left: `${star.left}%`,
              top: `${star.top}%`,
              width: star.size,
              height: star.size,
              opacity: 0.2,
            }}
            animate={{ opacity: [0.15, 0.8, 0.15] }}
            transition={{
              duration: star.duration,
              delay: star.delay,
              repeat: Infinity,
              ease: 'easeInOut',
            }}
          />
        ),
      )}
    </div>
  );
}

/** Faint aurora sheets behind the copy — lightweight CSS gradients on mobile, animated blur on desktop. */
function AuroraBackground({ lightweight }: { lightweight: boolean }) {
  if (lightweight) {
    return (
      <div
        className="pointer-events-none absolute inset-0 overflow-hidden bg-[radial-gradient(circle_at_15%_45%,rgba(37,99,235,0.22),transparent_55%),radial-gradient(circle_at_85%_75%,rgba(6,182,212,0.18),transparent_55%),radial-gradient(ellipse_at_50%_0%,rgba(139,92,246,0.14),transparent_60%)]"
        aria-hidden="true"
      />
    );
  }

  return (
    <div className="absolute inset-0 overflow-hidden" aria-hidden="true">
      <motion.div
        className="absolute -left-1/4 top-1/2 h-[38rem] w-[38rem] -translate-y-1/2 rounded-full bg-[radial-gradient(circle_at_center,rgba(37,99,235,0.22),transparent_65%)] blur-2xl"
        animate={{ x: [0, 60, 0], scale: [1, 1.15, 1] }}
        transition={{ duration: 12, repeat: Infinity, ease: 'easeInOut' }}
      />
      <motion.div
        className="absolute -right-1/4 bottom-1/4 h-[34rem] w-[34rem] rounded-full bg-[radial-gradient(circle_at_center,rgba(6,182,212,0.18),transparent_65%)] blur-2xl"
        animate={{ x: [0, -50, 0], scale: [1.1, 1, 1.1] }}
        transition={{ duration: 14, repeat: Infinity, ease: 'easeInOut' }}
      />
      <motion.div
        className="absolute left-1/2 top-0 h-80 w-[40rem] -translate-x-1/2 rounded-full bg-[radial-gradient(ellipse_at_center,rgba(139,92,246,0.14),transparent_70%)] blur-2xl"
        animate={{ y: [0, 40, 0], opacity: [0.6, 1, 0.6] }}
        transition={{ duration: 10, repeat: Infinity, ease: 'easeInOut' }}
      />
    </div>
  );
}

export function Hero() {
  const reducedMotion = useReducedMotion();
  const { isMobile, isCoarsePointer } = useDeviceCapabilities();
  const lightweightEffects = reducedMotion || isMobile || isCoarsePointer;
  const sectionRef = useRef<HTMLElement>(null);

  /* Gentle content parallax on scroll — subtle and smooth, far lighter than
     the old pinned 3D journey. */
  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ['start start', 'end start'],
  });
  const contentY = useTransform(scrollYProgress, [0, 1], [0, 80]);
  const contentOpacity = useTransform(scrollYProgress, [0, 0.6], [1, 0.25]);

  return (
    <section
      ref={sectionRef}
      className="relative isolate flex min-h-screen items-center overflow-hidden bg-slate-950"
      aria-labelledby="hero-heading"
    >
      {/* ----- Background: brain video softly blended under a dark grade ----- */}
      {!reducedMotion && !isMobile && (
        <div className="absolute inset-0 opacity-30 md:opacity-40" aria-hidden="true">
          <video
            src={heroBrainVideo}
            poster={heroBrainPoster}
            muted
            playsInline
            loop
            autoPlay
            preload="auto"
            className="h-full w-full scale-110 object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/60 to-slate-950/80" />
        </div>
      )}

      <StarField lightweight={lightweightEffects} />
      <AuroraBackground lightweight={lightweightEffects} />

      {/* Faint blueprint grid */}
      <div className="absolute inset-0 bg-[linear-gradient(rgba(255,255,255,0.025)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.025)_1px,transparent_1px)] bg-[size:44px_44px] [mask-image:radial-gradient(ellipse_70%_60%_at_50%_50%,black,transparent_75%)]" />

      <motion.div
        style={reducedMotion ? undefined : { y: contentY, opacity: contentOpacity }}
        className="container-page relative z-10 w-full py-20 sm:py-24"
      >
        <motion.div
          variants={containerVariants}
          initial="hidden"
          animate="visible"
          className="mx-auto grid max-w-6xl items-center gap-12 lg:grid-cols-[1.15fr_1fr] lg:gap-16"
        >
          {/* ---------------- Copy column ---------------- */}
          <motion.div variants={containerVariants} className="text-center lg:text-left">
            <motion.span
              variants={itemVariants}
              className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.06] px-4 py-1.5 text-xs font-medium tracking-wide text-white/90 backdrop-blur-md"
            >
              <span className="relative flex h-1.5 w-1.5">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-cyan-300 opacity-75" />
                <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-cyan-300" />
              </span>
              Tech Tycoon Academy
            </motion.span>

            <motion.h1
              variants={itemVariants}
              id="hero-heading"
              className="mt-6 text-4xl font-extrabold leading-[1.04] tracking-[-0.03em] text-white sm:text-5xl xl:text-6xl"
            >
              Learn without limits,
              <span className="mt-1 block bg-gradient-to-r from-brand-400 via-violet-300 to-cyan-200 bg-clip-text text-transparent">
                build what&apos;s next.
              </span>
            </motion.h1>

            <motion.p
              variants={itemVariants}
              className="mx-auto mt-6 max-w-xl text-base leading-relaxed text-slate-300 sm:text-lg lg:mx-0"
            >
              Expert-led courses, live batches and verified certificates — everything you need to
              turn ambition into in-demand skills that matter.
            </motion.p>

            <motion.div
              variants={itemVariants}
              className="mt-9 flex flex-col items-center gap-4 sm:flex-row lg:justify-start"
            >
              <MagneticButton to="/courses" className="btn-primary px-8 py-4 text-base">
                Explore Courses
                <Icon name="arrow-right" size={18} />
              </MagneticButton>
              <a href="#categories" className="btn-secondary px-8 py-4 text-base">
                Explore Topics
              </a>
            </motion.div>

            <motion.div
              variants={itemVariants}
              className="mt-10 flex flex-wrap items-center justify-center gap-x-7 gap-y-3 lg:justify-start"
            >
              {TRUST_POINTS.map((point) => (
                <span
                  key={point.label}
                  className="inline-flex items-center gap-2 text-sm text-slate-300/90"
                >
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-white/5 ring-1 ring-white/10">
                    <Icon name={point.icon} size={13} className="text-cyan-300" />
                  </span>
                  {point.label}
                </span>
              ))}
            </motion.div>
          </motion.div>

          {/* ---------------- Visual column: elegant mosaic panel ---------------- */}
          <motion.div
            variants={itemVariants}
            className="relative hidden lg:block"
            aria-hidden="true"
          >
            <motion.div
              animate={reducedMotion ? undefined : {
                y: [0, -12, 0],
                rotate: [-1.5, -1, -1.5],
              }}
              transition={{ duration: 9, repeat: Infinity, ease: 'easeInOut' }}
              className="card-glass flex flex-col gap-4 rounded-[1.4rem] p-6 shadow-depth"
            >
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-brand-500 to-cyan-500 text-white shadow-[0_8px_20px_rgba(37,99,235,0.35)]">
                  <Icon name="sparkles" size={20} />
                </div>
                <div>
                  <p className="text-sm font-semibold text-slate-900">AI-powered learning</p>
                  <p className="text-xs text-slate-500">Personalized path, every day</p>
                </div>
              </div>
              <div className="h-2 w-full rounded-full bg-slate-100">
                <motion.div
                  className="h-2 rounded-full bg-gradient-to-r from-brand-500 via-violet-500 to-cyan-400"
                  initial={{ width: '0%' }}
                  animate={{ width: '78%' }}
                  transition={{ delay: 1, duration: 1.4, ease: 'easeOut' }}
                />
              </div>
              <div className="flex items-center justify-between text-xs text-slate-500">
                <span>Course progress</span>
                <span className="font-semibold text-slate-800">78%</span>
              </div>
            </motion.div>

            <motion.div
              animate={reducedMotion ? undefined : { y: [0, 14, 0], rotate: [1.5, 1, 1.5] }}
              transition={{ duration: 10, repeat: Infinity, ease: 'easeInOut', delay: 0.6 }}
              className="card-glass absolute -left-10 top-6 flex items-center gap-3 rounded-2xl px-5 py-4 shadow-depth"
            >
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-cyan-500/15 text-cyan-600">
                <Icon name="check-circle" size={20} />
              </div>
              <div>
                <p className="text-lg font-bold leading-none text-slate-900">
                  <CountUp value={1000} suffix="+" duration={1400} />
                </p>
                <p className="mt-1 text-xs text-slate-500">Learners growing with us</p>
              </div>
            </motion.div>

            <motion.div
              animate={reducedMotion ? undefined : { y: [0, -10, 0], rotate: [-1, -0.5, -1] }}
              transition={{ duration: 11, repeat: Infinity, ease: 'easeInOut', delay: 1 }}
              className="card-glass absolute -right-6 bottom-4 flex items-center gap-3 rounded-2xl px-5 py-4 shadow-depth"
            >
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-violet-500/15 text-violet-600">
                <Icon name="award" size={20} />
              </div>
              <div>
                <p className="text-sm font-bold leading-none text-slate-900">Verified certificates</p>
                <p className="mt-1 text-xs text-slate-500">Recognized industry-wide</p>
              </div>
            </motion.div>

            {/* Centerline accent */}
            <div className="absolute left-1/2 top-1/2 h-40 w-40 -translate-x-1/2 -translate-y-1/2 rounded-full bg-gradient-to-br from-brand-500/20 to-cyan-500/20 blur-2xl" />
          </motion.div>
        </motion.div>

        {/* ---------------- Unified stats bar ---------------- */}
        <motion.dl
          variants={containerVariants}
          initial="hidden"
          animate="visible"
          className="mx-auto mt-16 grid max-w-4xl grid-cols-3 gap-4 border-t border-white/10 pt-8 sm:gap-8"
        >
          {STATS.map((stat) => (
            <motion.div key={stat.label} variants={itemVariants} className="text-center">
              <dt className="flex items-center justify-center gap-2 text-xs font-medium uppercase tracking-wider text-slate-400 sm:hidden">
                <Icon name={stat.icon} size={13} className="text-cyan-300" />
              </dt>
              <dd className="text-2xl font-bold text-white sm:text-3xl">
                <CountUp value={stat.value} suffix={stat.suffix} duration={1500} />
              </dd>
              <dd className="mt-1 hidden text-xs text-slate-400 sm:flex sm:items-center sm:justify-center sm:gap-1.5">
                <Icon name={stat.icon} size={13} className="text-cyan-300" />
                {stat.label}
              </dd>
              <dd className="mt-1 text-xs text-slate-400 sm:hidden">{stat.label}</dd>
            </motion.div>
          ))}
        </motion.dl>
      </motion.div>

      {/* ---------------- Scroll indicator ---------------- */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 1.8, duration: 0.6 }}
        className="absolute bottom-6 left-1/2 z-10 -translate-x-1/2 flex flex-col items-center gap-1.5 text-white/40"
      >
        <span className="text-[10px] font-medium uppercase tracking-[0.25em]">Scroll</span>
        <motion.div
          animate={{ y: [0, 6, 0] }}
          transition={{ duration: 1.6, repeat: Infinity, ease: 'easeInOut' }}
        >
          <Icon name="chevron-down" size={16} />
        </motion.div>
      </motion.div>
    </section>
  );
}
