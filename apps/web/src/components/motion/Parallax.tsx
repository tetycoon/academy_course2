import { useRef, type PropsWithChildren } from 'react';
import { motion, useScroll, useTransform } from 'framer-motion';
import { useReducedMotion } from '@/hooks/use-reduced-motion';

interface ParallaxProps extends PropsWithChildren {
  className?: string;
  /** Pixels of vertical travel across the element's scroll range. Keep it small. */
  distance?: number;
  /** Reverse the direction so the layer trails the scroll instead of leading it. */
  invert?: boolean;
}

/**
 * Scroll-linked vertical parallax for decorative layers only — never wrap
 * copy, form fields or anything the user must read precisely.
 */
export function Parallax({ children, className, distance = 40, invert = false }: ParallaxProps) {
  const ref = useRef<HTMLDivElement>(null);
  const reducedMotion = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start end', 'end start'] });
  const travel = invert ? distance : -distance;
  const y = useTransform(scrollYProgress, [0, 1], [-travel, travel]);

  if (reducedMotion) {
    return (
      <div ref={ref} className={className}>
        {children}
      </div>
    );
  }

  return (
    <motion.div ref={ref} className={className} style={{ y, willChange: 'transform' }}>
      {children}
    </motion.div>
  );
}
