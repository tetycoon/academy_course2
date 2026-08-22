import { useRef, type PropsWithChildren } from 'react';
import { motion, useScroll, useSpring, useTransform } from 'framer-motion';
import { useDeviceCapabilities } from '@/hooks/use-device-capabilities';
import { useReducedMotion } from '@/hooks/use-reduced-motion';

/**
 * How a block behaves as it travels through the viewport.
 *
 * - `rise`   tilts up from below, settles flat while centred, tips away on exit
 * - `swing`  rotates in from the side on the Y axis
 * - `depth`  pure Z push/pull — no rotation, safest under text
 * - `drift`  slow vertical parallax for decorative layers
 * - `unfold` a stronger rise, for closing panels and hero-scale surfaces
 */
export type Scroll3DPreset = 'rise' | 'swing' | 'depth' | 'drift' | 'unfold';

/** Keyframe stops: entering → settled → settled → leaving. */
const RANGE = [0, 0.32, 0.68, 1];

interface Track {
  rotateX?: number[];
  rotateY?: number[];
  z?: number[];
  y?: number[];
  scale?: number[];
  opacity?: number[];
}

const PRESETS: Record<Scroll3DPreset, Track> = {
  rise: {
    rotateX: [9, 0, 0, -5],
    z: [-130, 0, 0, -60],
    y: [42, 0, 0, -22],
    opacity: [0.45, 1, 1, 0.72],
  },
  swing: {
    rotateY: [8, 0, 0, -5],
    z: [-110, 0, 0, -50],
    opacity: [0.5, 1, 1, 0.78],
  },
  depth: {
    z: [-90, 0, 0, -45],
    scale: [0.97, 1, 1, 0.985],
    opacity: [0.6, 1, 1, 0.85],
  },
  drift: {
    y: [50, 0, 0, -50],
  },
  unfold: {
    rotateX: [13, 0, 0, -7],
    z: [-200, 0, 0, -90],
    scale: [0.93, 1, 1, 0.97],
    opacity: [0.35, 1, 1, 0.7],
  },
};

interface Scroll3DProps extends PropsWithChildren {
  className?: string;
  preset?: Scroll3DPreset;
  /** Scales every value in the preset. 0 disables, 1 is the tuned default. */
  intensity?: number;
  /** Perspective distance. Lower = more dramatic foreshortening. */
  perspective?: number;
  id?: string;
}

/**
 * Continuous scroll-driven 3D for a block of content.
 *
 * Unlike `Reveal` (a one-shot entrance), this tracks the element the whole way
 * through the viewport, so the page reads as a moving stage rather than a list
 * of things that faded in once.
 *
 * Applied at group level — a section, a grid, a panel — never per card. Thirty
 * scroll subscriptions measuring on every frame is what makes these effects
 * janky; a dozen is not.
 *
 * Everything animated here is a compositor-only property (transform/opacity),
 * and it collapses to a plain wrapper under reduced motion.
 */
export function Scroll3D({
  children,
  className,
  preset = 'rise',
  intensity = 1,
  perspective = 1200,
  id,
}: Scroll3DProps) {
  const ref = useRef<HTMLDivElement>(null);
  const reducedMotion = useReducedMotion();
  const { isMobile, tier } = useDeviceCapabilities();
  /* Low tier means weak hardware, a data saver, or no WebGL at all. Keeping a
     dozen scroll springs alive there costs more than the effect is worth. */
  const disabled = reducedMotion || tier === 'low';

  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ['start end', 'end start'],
  });

  /* A little smoothing keeps wheel/trackpad steps from reading as jitter. */
  const progress = useSpring(scrollYProgress, {
    stiffness: 220,
    damping: 40,
    mass: 0.3,
    restDelta: 0.001,
  });

  /* Small screens get a gentler version: steep rotation on a narrow viewport
     both bleeds past the edges and amplifies motion sickness. */
  const scale = intensity * (isMobile ? 0.45 : 1);
  const track = PRESETS[preset];

  /* Pure: scales a channel toward its neutral value. Channels the preset
     doesn't use collapse to a constant so every hook below still runs. */
  const channel = (values: number[] | undefined, neutral: number) =>
    (values ?? RANGE.map(() => neutral)).map((value) => neutral + (value - neutral) * scale);

  const rotateX = useTransform(progress, RANGE, channel(track.rotateX, 0));
  const rotateY = useTransform(progress, RANGE, channel(track.rotateY, 0));
  const z = useTransform(progress, RANGE, channel(track.z, 0));
  const y = useTransform(progress, RANGE, channel(track.y, 0));
  const scaleValue = useTransform(progress, RANGE, channel(track.scale, 1));
  const opacity = useTransform(progress, RANGE, channel(track.opacity, 1));

  if (disabled) {
    return (
      <div ref={ref} className={className} id={id}>
        {children}
      </div>
    );
  }

  return (
    <motion.div
      ref={ref}
      id={id}
      className={className}
      style={{
        rotateX,
        rotateY,
        z,
        y,
        scale: scaleValue,
        opacity,
        transformPerspective: perspective,
        transformStyle: 'preserve-3d',
        willChange: 'transform, opacity',
      }}
    >
      {children}
    </motion.div>
  );
}
