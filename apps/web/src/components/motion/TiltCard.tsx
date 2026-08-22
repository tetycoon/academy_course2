import type { CSSProperties, PropsWithChildren } from 'react';
import { motion, useMotionValue, useSpring, useTransform } from 'framer-motion';
import { useDeviceCapabilities } from '@/hooks/use-device-capabilities';

interface TiltCardProps extends PropsWithChildren {
  /** Max rotation in degrees on each axis. Course cards use 4°. */
  intensity?: number;
  /** Pixels the card lifts toward the viewer on hover. */
  lift?: number;
  /** Hover scale. */
  scale?: number;
  /** Adds a soft moving highlight across the surface. */
  glare?: boolean;
  className?: string;
  style?: CSSProperties;
  id?: string;
}

/**
 * CSS-3D tilt used by course cards, category tiles and achievement badges.
 * Pure transforms — no WebGL — so it stays cheap and works everywhere.
 * Automatically inert on touch devices and under reduced motion.
 */
export function TiltCard({
  children,
  intensity = 4,
  lift = 8,
  scale = 1.03,
  glare = false,
  className,
  style,
  id,
}: TiltCardProps) {
  const { isCoarsePointer, prefersReducedMotion } = useDeviceCapabilities();
  const enabled = !isCoarsePointer && !prefersReducedMotion;

  const rawRotateX = useMotionValue(0);
  const rawRotateY = useMotionValue(0);
  const pointerX = useMotionValue(50);
  const pointerY = useMotionValue(50);
  const hovered = useMotionValue(0);

  const spring = { stiffness: 190, damping: 20, mass: 0.5 };
  const rotateX = useSpring(rawRotateX, spring);
  const rotateY = useSpring(rawRotateY, spring);
  const translateY = useSpring(useTransform(hovered, [0, 1], [0, -lift]), spring);
  const cardScale = useSpring(useTransform(hovered, [0, 1], [1, scale]), spring);
  const glareOpacity = useSpring(useTransform(hovered, [0, 1], [0, 0.35]), spring);

  const background = useTransform(
    [pointerX, pointerY],
    ([px, py]) =>
      `radial-gradient(circle at ${px as number}% ${py as number}%, rgba(255,255,255,0.9), transparent 55%)`,
  );

  if (!enabled) {
    return (
      <div id={id} className={className} style={style}>
        {children}
      </div>
    );
  }

  return (
    <motion.div
      id={id}
      className={className}
      style={{
        rotateX,
        rotateY,
        y: translateY,
        scale: cardScale,
        transformPerspective: 1000,
        transformStyle: 'preserve-3d',
        willChange: 'transform',
        ...style,
      }}
      onPointerMove={(event) => {
        const rect = event.currentTarget.getBoundingClientRect();
        if (!rect.width || !rect.height) return;
        const relX = (event.clientX - rect.left) / rect.width;
        const relY = (event.clientY - rect.top) / rect.height;
        rawRotateX.set(-(relY - 0.5) * intensity * 2);
        rawRotateY.set((relX - 0.5) * intensity * 2);
        pointerX.set(relX * 100);
        pointerY.set(relY * 100);
      }}
      onPointerEnter={() => hovered.set(1)}
      onPointerLeave={() => {
        hovered.set(0);
        rawRotateX.set(0);
        rawRotateY.set(0);
      }}
    >
      {children}
      {glare && (
        <motion.span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 rounded-[inherit] mix-blend-overlay"
          style={{ background, opacity: glareOpacity }}
        />
      )}
    </motion.div>
  );
}
