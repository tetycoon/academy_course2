import type { PropsWithChildren } from 'react';
import { motion } from 'framer-motion';
import { useMouseParallax } from '@/hooks/use-mouse-parallax';

interface MouseParallaxProps extends PropsWithChildren {
  className?: string;
  /** Max translation in pixels. */
  strength?: number;
  /** Max rotation in degrees. Set to 0 for translate-only parallax. */
  rotate?: number;
}

/**
 * Wraps a decorative composition so it leans toward the pointer.
 * Disabled on coarse pointers and under reduced motion.
 */
export function MouseParallax({
  children,
  className,
  strength = 8,
  rotate = 0,
}: MouseParallaxProps) {
  const { rotateX, rotateY, translateX, translateY, onPointerMove, onPointerLeave, enabled } =
    useMouseParallax({ translateRange: strength, rotateRange: rotate });

  if (!enabled) {
    return <div className={className}>{children}</div>;
  }

  return (
    <motion.div
      className={className}
      style={{
        x: translateX,
        y: translateY,
        rotateX: rotate ? rotateX : undefined,
        rotateY: rotate ? rotateY : undefined,
        transformPerspective: rotate ? 1200 : undefined,
        willChange: 'transform',
      }}
      onPointerMove={onPointerMove}
      onPointerLeave={onPointerLeave}
    >
      {children}
    </motion.div>
  );
}
