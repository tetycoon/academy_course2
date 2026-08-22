import { useRef } from 'react';
import { motion, useScroll, useSpring, useTransform } from 'framer-motion';
import { SectionHeading } from '@/components/ui/SectionHeading';
import { useReducedMotion } from '@/hooks/use-reduced-motion';

const STEPS = [
  {
    id: '01',
    title: 'Choose',
    description: 'Pick a track that matches where you want your career to go.',
    accent: 'from-brand-500 to-brand-600',
    ring: 'ring-brand-100',
  },
  {
    id: '02',
    title: 'Learn',
    description: 'Live batches and recorded lessons, structured step by step.',
    accent: 'from-violet-500 to-violet-600',
    ring: 'ring-violet-100',
  },
  {
    id: '03',
    title: 'Practice',
    description: 'Apply every concept with guided exercises and trainer feedback.',
    accent: 'from-cyan-500 to-cyan-600',
    ring: 'ring-cyan-100',
  },
  {
    id: '04',
    title: 'Build',
    description: 'Ship real projects that prove what you can actually do.',
    accent: 'from-sky-500 to-blue-600',
    ring: 'ring-sky-100',
  },
  {
    id: '05',
    title: 'Certificate',
    description: 'Earn a verified certificate you can share anywhere.',
    accent: 'from-pink-500 to-pink-600',
    ring: 'ring-pink-100',
  },
];

/**
 * The learning path — five nodes joined by a line that fills as the section
 * scrolls, so progress is something the visitor physically watches happen.
 * Horizontal on desktop, vertical on mobile.
 */
export function LearningJourney() {
  const sectionRef = useRef<HTMLDivElement>(null);
  const reducedMotion = useReducedMotion();
  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ['start 75%', 'end 55%'],
  });
  const smooth = useSpring(scrollYProgress, { stiffness: 90, damping: 24, mass: 0.4 });
  const fill = useTransform(smooth, [0, 1], [0, 1]);

  return (
    <section className="section-pad bg-mesh-soft">
      <div className="container-page">
        <SectionHeading
          eyebrow="How it works"
          title="Your learning journey"
          subtitle="Five deliberate steps from first lesson to verified certificate."
        />

        <div ref={sectionRef} className="relative mt-14">
          {/* Desktop rail */}
          <div className="pointer-events-none absolute left-0 right-0 top-8 hidden h-0.5 bg-slate-200 lg:block">
            <motion.div
              className="h-full origin-left rounded-full bg-gradient-brand"
              style={{ scaleX: reducedMotion ? 1 : fill }}
            />
          </div>

          {/* Mobile rail */}
          <div className="pointer-events-none absolute bottom-6 left-[1.45rem] top-6 w-0.5 bg-slate-200 lg:hidden">
            <motion.div
              className="h-full w-full origin-top rounded-full bg-gradient-brand"
              style={{ scaleY: reducedMotion ? 1 : fill }}
            />
          </div>

          <ol className="relative grid gap-8 lg:grid-cols-5 lg:gap-6">
            {STEPS.map((step, index) => (
              <motion.li
                key={step.id}
                initial={reducedMotion ? false : { opacity: 0, y: 26 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.5 }}
                transition={{
                  duration: reducedMotion ? 0 : 0.5,
                  delay: reducedMotion ? 0 : index * 0.07,
                  ease: [0.16, 1, 0.3, 1],
                }}
                className="relative flex gap-5 lg:block"
              >
                <span
                  className={`relative z-10 flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-gradient-to-br ${step.accent} text-sm font-bold text-white shadow-lift ring-8 ${step.ring} ring-offset-0`}
                >
                  {step.id}
                </span>
                <div className="pb-2 lg:mt-6">
                  <h3 className="text-lg font-semibold text-slate-900">{step.title}</h3>
                  <p className="mt-2 text-sm leading-6 text-slate-500 lg:pr-4">
                    {step.description}
                  </p>
                </div>
              </motion.li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}
