import { useCallback, useEffect, useRef } from 'react';
import { useMotionValue, useSpring, type MotionValue } from 'framer-motion';
import { useDeviceCapabilities } from './use-device-capabilities';

interface MouseParallaxOptions {
  /** Max rotation on the X axis, in degrees. */
  rotateRange?: number;
  /** Max translation, in pixels. */
  translateRange?: number;
  /** Track the whole window instead of a single element. */
  trackWindow?: boolean;
}

export interface MouseParallaxValues {
  rotateX: MotionValue<number>;
  rotateY: MotionValue<number>;
  translateX: MotionValue<number>;
  translateY: MotionValue<number>;
  /** Attach to the element whose bounds drive the effect (ignored when `trackWindow`). */
  onPointerMove: (event: { clientX: number; clientY: number; currentTarget: HTMLElement }) => void;
  onPointerLeave: () => void;
  /** False on touch devices / reduced motion — render a static composition instead. */
  enabled: boolean;
}

/**
 * Pointer-driven parallax for hero and showcase objects.
 * Desktop only: coarse pointers and reduced-motion users get static values.
 */
export function useMouseParallax({
  rotateRange = 4,
  translateRange = 8,
  trackWindow = false,
}: MouseParallaxOptions = {}): MouseParallaxValues {
  const { isCoarsePointer, prefersReducedMotion } = useDeviceCapabilities();
  const enabled = !isCoarsePointer && !prefersReducedMotion;

  const rawRotateX = useMotionValue(0);
  const rawRotateY = useMotionValue(0);
  const rawTranslateX = useMotionValue(0);
  const rawTranslateY = useMotionValue(0);

  const spring = { stiffness: 120, damping: 20, mass: 0.6 };
  const rotateX = useSpring(rawRotateX, spring);
  const rotateY = useSpring(rawRotateY, spring);
  const translateX = useSpring(rawTranslateX, spring);
  const translateY = useSpring(rawTranslateY, spring);

  const enabledRef = useRef(enabled);
  enabledRef.current = enabled;

  const apply = useCallback(
    (relativeX: number, relativeY: number) => {
      rawRotateX.set(-relativeY * rotateRange * 0.75);
      rawRotateY.set(relativeX * rotateRange);
      rawTranslateX.set(relativeX * translateRange);
      rawTranslateY.set(relativeY * translateRange * 0.75);
    },
    [rawRotateX, rawRotateY, rawTranslateX, rawTranslateY, rotateRange, translateRange],
  );

  const reset = useCallback(() => {
    rawRotateX.set(0);
    rawRotateY.set(0);
    rawTranslateX.set(0);
    rawTranslateY.set(0);
  }, [rawRotateX, rawRotateY, rawTranslateX, rawTranslateY]);

  const onPointerMove = useCallback(
    (event: { clientX: number; clientY: number; currentTarget: HTMLElement }) => {
      if (!enabledRef.current || trackWindow) return;
      const rect = event.currentTarget.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      apply(
        (event.clientX - rect.left) / rect.width - 0.5,
        (event.clientY - rect.top) / rect.height - 0.5,
      );
    },
    [apply, trackWindow],
  );

  useEffect(() => {
    if (!trackWindow || !enabled) return undefined;

    const handle = (event: PointerEvent) => {
      apply(event.clientX / window.innerWidth - 0.5, event.clientY / window.innerHeight - 0.5);
    };

    window.addEventListener('pointermove', handle, { passive: true });
    return () => window.removeEventListener('pointermove', handle);
  }, [apply, enabled, trackWindow]);

  useEffect(() => {
    if (!enabled) reset();
  }, [enabled, reset]);

  return {
    rotateX,
    rotateY,
    translateX,
    translateY,
    onPointerMove,
    onPointerLeave: reset,
    enabled,
  };
}
