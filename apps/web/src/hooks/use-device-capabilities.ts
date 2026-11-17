import { useEffect, useState } from 'react';
import { useReducedMotion } from './use-reduced-motion';

/**
 * Progressive-enhancement tiers for the 3D layer.
 *
 * - `high`   — desktop, fine pointer, WebGL, no data saver → full 3D scene
 * - `medium` — capable phone/tablet with WebGL → lightweight 3D (fewer objects, lower dpr)
 * - `low`    — no WebGL, data saver, weak hardware or reduced motion → CSS / static fallback
 */
export type RenderTier = 'high' | 'medium' | 'low';

export interface DeviceCapabilities {
  isMobile: boolean;
  isTablet: boolean;
  isCoarsePointer: boolean;
  saveData: boolean;
  supportsWebGL: boolean;
  prefersReducedMotion: boolean;
  /** Rendering budget for this device. */
  tier: RenderTier;
  /** True when a WebGL canvas may be mounted at all (tier high or medium). */
  allow3d: boolean;
  /** True only for the full-fidelity desktop experience. */
  allowHeavy3d: boolean;
  /** Device pixel-ratio clamp handed to the R3F canvas. */
  dpr: [number, number];
}

const LOW_CAPABILITIES: DeviceCapabilities = {
  isMobile: true,
  isTablet: false,
  isCoarsePointer: true,
  saveData: false,
  supportsWebGL: false,
  prefersReducedMotion: false,
  tier: 'low',
  allow3d: false,
  allowHeavy3d: false,
  dpr: [1, 1],
};

let cachedWebGLSupport: boolean | null = null;

function supportsWebGL(): boolean {
  if (cachedWebGLSupport !== null) return cachedWebGLSupport;

  try {
    const canvas = document.createElement('canvas');
    cachedWebGLSupport = Boolean(
      window.WebGLRenderingContext &&
        (canvas.getContext('webgl') || canvas.getContext('experimental-webgl')),
    );
  } catch {
    cachedWebGLSupport = false;
  }

  return cachedWebGLSupport;
}

function readCapabilities(reducedMotion: boolean): DeviceCapabilities {
  const coarsePointer = window.matchMedia('(pointer: coarse)').matches;
  const mobile = window.matchMedia('(max-width: 767px)').matches;
  const tablet = window.matchMedia('(min-width: 768px) and (max-width: 1023px)').matches;

  const connection = (navigator as Navigator & { connection?: unknown }).connection as
    | { saveData?: boolean; effectiveType?: string }
    | undefined;
  const saveData = Boolean(
    connection?.saveData ||
      connection?.effectiveType === '2g' ||
      connection?.effectiveType === 'slow-2g',
  );

  const cores = navigator.hardwareConcurrency ?? 4;
  const deviceMemory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 4;
  const weakHardware = cores <= 4 && deviceMemory <= 2;

  const webgl = supportsWebGL();

  let tier: RenderTier = 'low';
  if (webgl && !saveData && !reducedMotion && !weakHardware) {
    tier = mobile || tablet || coarsePointer ? 'medium' : 'high';
  }

  return {
    isMobile: mobile,
    isTablet: tablet,
    isCoarsePointer: coarsePointer,
    saveData,
    supportsWebGL: webgl,
    prefersReducedMotion: reducedMotion,
    tier,
    allow3d: tier !== 'low',
    allowHeavy3d: tier === 'high',
    dpr: tier === 'high' ? [1, 1.75] : [1, 1.25],
  };
}

/**
 * Reports what this device can afford to render.
 *
 * Measured synchronously on first render so layout never swaps under the user
 * after mount; lazily-imported scenes still defer their own payload, so a
 * capable device gets the static visual first regardless.
 */
export function useDeviceCapabilities(): DeviceCapabilities {
  const reducedMotion = useReducedMotion();
  const [capabilities, setCapabilities] = useState<DeviceCapabilities>(() =>
    typeof window === 'undefined' ? LOW_CAPABILITIES : readCapabilities(reducedMotion),
  );

  useEffect(() => {
    const update = () => setCapabilities(readCapabilities(reducedMotion));
    const mobileQuery = window.matchMedia('(max-width: 767px)');
    const tabletQuery = window.matchMedia('(min-width: 768px) and (max-width: 1023px)');
    const pointerQuery = window.matchMedia('(pointer: coarse)');

    update();
    const subscribe = (mq: MediaQueryList) => {
      if (typeof mq.addEventListener === 'function') {
        mq.addEventListener('change', update);
        return () => mq.removeEventListener('change', update);
      }
      mq.addListener(update);
      return () => mq.removeListener(update);
    };
    const unsubMobile = subscribe(mobileQuery);
    const unsubTablet = subscribe(tabletQuery);
    const unsubPointer = subscribe(pointerQuery);

    return () => {
      unsubMobile();
      unsubTablet();
      unsubPointer();
    };
  }, [reducedMotion]);

  return capabilities;
}
