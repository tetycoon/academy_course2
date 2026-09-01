import { useRef, type RefObject } from 'react';
import { useScroll, useTransform, type MotionValue } from 'framer-motion';
import { useReducedMotion } from './use-reduced-motion';

type ScrollOffset = Parameters<typeof useScroll>[0] extends { offset?: infer O } ? O : never;

export interface ScrollProgress<T extends HTMLElement> {
  ref: RefObject<T | null>;
  progress: MotionValue<number>;
  /** Progress frozen at 0 when the user prefers reduced motion. */
  reducedMotion: boolean;
}

/**
 * Scroll progress for a section, normalised 0 → 1 as the element travels
 * through the viewport. Used to drive hero recession, showcase rotation and
 * the learning-journey path.
 */
export function useScrollProgress<T extends HTMLElement = HTMLDivElement>(
  offset: ScrollOffset = ['start start', 'end start'] as ScrollOffset,
): ScrollProgress<T> {
  const ref = useRef<T>(null);
  const reducedMotion = useReducedMotion();
  const { scrollYProgress } = useScroll({
    target: ref as RefObject<HTMLElement>,
    offset,
  });

  // Collapse the range to a constant so downstream transforms stay still.
  const progress = useTransform(scrollYProgress, (value) => (reducedMotion ? 0 : value));

  return { ref, progress, reducedMotion };
}
