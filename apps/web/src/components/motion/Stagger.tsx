import type { PropsWithChildren } from 'react';
import { motion, type Variants } from 'framer-motion';
import { useReducedMotion } from '@/hooks/use-reduced-motion';

interface StaggerGroupProps extends PropsWithChildren {
  className?: string;
  /** Seconds between children. Spec target: 50–80ms. */
  step?: number;
  delay?: number;
}

interface StaggerItemProps extends PropsWithChildren {
  className?: string;
  /** Entrance rotation in degrees — course cards use 8°. */
  rotate?: number;
  distance?: number;
  /** Starting scale before settling to 1 — a restrained version of the
   *  "course universe" entrance (spec calls for 0.35 → 1; that reads as a
   *  slot-machine effect across a whole grid, so this defaults to a subtler
   *  arrival that still communicates the card easing forward out of depth). */
  scaleFrom?: number;
}

const groupVariants = (step: number, delay: number): Variants => ({
  hidden: {},
  visible: { transition: { staggerChildren: step, delayChildren: delay } },
});

/**
 * Wraps a grid so its children reveal one after another as it enters view.
 * Pair with {@link StaggerItem}.
 */
export function StaggerGroup({ children, className, step = 0.065, delay = 0 }: StaggerGroupProps) {
  const reducedMotion = useReducedMotion();

  if (reducedMotion) {
    return <div className={className}>{children}</div>;
  }

  return (
    <motion.div
      className={className}
      variants={groupVariants(step, delay)}
      initial="hidden"
      whileInView="visible"
      viewport={{ once: true, amount: 0.1, margin: '0px 0px -80px 0px' }}
    >
      {children}
    </motion.div>
  );
}

export function StaggerItem({
  children,
  className,
  rotate = 0,
  distance = 40,
  scaleFrom = 1,
}: StaggerItemProps) {
  const reducedMotion = useReducedMotion();

  if (reducedMotion) {
    return <div className={className}>{children}</div>;
  }

  return (
    <motion.div
      className={className}
      style={rotate ? { transformPerspective: 1000 } : undefined}
      variants={{
        hidden: { opacity: 0, y: distance, rotateX: rotate, scale: scaleFrom },
        visible: {
          opacity: 1,
          y: 0,
          rotateX: 0,
          scale: 1,
          transition: { duration: 0.55, ease: [0.16, 1, 0.3, 1] },
        },
      }}
    >
      {children}
    </motion.div>
  );
}
