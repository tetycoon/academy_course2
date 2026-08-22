import type { PropsWithChildren } from 'react';
import { motion } from 'framer-motion';
import { useReducedMotion } from '@/hooks/use-reduced-motion';

type RevealDirection = 'up' | 'down' | 'left' | 'right' | 'none';
type RevealTag = 'div' | 'section' | 'li' | 'article' | 'header';

/* Created once at module scope — building motion(tag) during render would
   remount the subtree on every parent update. */
const MOTION_TAGS = {
  div: motion.div,
  section: motion.section,
  li: motion.li,
  article: motion.article,
  header: motion.header,
} as const;

interface RevealProps extends PropsWithChildren {
  className?: string;
  /** Seconds before the reveal starts. */
  delay?: number;
  /** Seconds the reveal runs for. */
  duration?: number;
  direction?: RevealDirection;
  /** Travel distance in pixels. */
  distance?: number;
  /** Adds a subtle scale-in alongside the translate. */
  scale?: boolean;
  /** Small forward rotation, used by card grids. */
  rotate?: number;
  as?: RevealTag;
  id?: string;
}

function offsetFor(direction: RevealDirection, distance: number) {
  switch (direction) {
    case 'up':
      return { y: distance };
    case 'down':
      return { y: -distance };
    case 'left':
      return { x: distance };
    case 'right':
      return { x: -distance };
    default:
      return {};
  }
}

/**
 * The single scroll-reveal primitive for the whole site: fade + short travel,
 * optional small scale/rotate. Never rotates dramatically, never delays long.
 */
export function Reveal({
  children,
  className,
  delay = 0,
  duration = 0.55,
  direction = 'up',
  distance = 24,
  scale = false,
  rotate = 0,
  as = 'div',
  id,
}: RevealProps) {
  const reducedMotion = useReducedMotion();
  const MotionTag = MOTION_TAGS[as];

  if (reducedMotion) {
    const Tag = as;
    return (
      <Tag className={className} id={id}>
        {children}
      </Tag>
    );
  }

  return (
    <MotionTag
      id={id}
      className={className}
      initial={{
        opacity: 0,
        ...offsetFor(direction, distance),
        ...(scale ? { scale: 0.96 } : {}),
        ...(rotate ? { rotateX: rotate } : {}),
      }}
      whileInView={{ opacity: 1, x: 0, y: 0, scale: 1, rotateX: 0 }}
      viewport={{ once: true, amount: 0.15, margin: '0px 0px -60px 0px' }}
      transition={{ duration, delay, ease: [0.16, 1, 0.3, 1] }}
      style={rotate ? { transformPerspective: 1000 } : undefined}
    >
      {children}
    </MotionTag>
  );
}
