import { Suspense, useCallback, useMemo, useState, type ReactNode } from 'react';
import { useDeviceCapabilities, type RenderTier } from '@/hooks/use-device-capabilities';
import { ErrorBoundary } from '@/components/ui/ErrorBoundary';
import { SceneReadyContext } from './scene-ready-context';

interface Scene3DProps {
  /** Lazily-imported scene element. Never rendered on low-capability devices. */
  children: ReactNode;
  /** Static visual shown first and kept as the permanent low-tier experience. */
  fallback: ReactNode;
  className?: string;
  /** Minimum device tier required to mount WebGL. */
  minTier?: Exclude<RenderTier, 'low'>;
  /** Scenes are decorative by default and hidden from assistive tech. */
  decorative?: boolean;
}

/**
 * Progressive-enhancement gate for every 3D scene.
 *
 *   static visual  →  WebGL loads in the background  →  cross-fade to 3D
 *
 * The static visual paints immediately, so the page is never blank and never
 * blocks on a WebGL download. If the device can't afford 3D (no WebGL, data
 * saver, reduced motion, weak hardware) the static visual simply stays.
 */
export function Scene3D({
  children,
  fallback,
  className = '',
  minTier = 'medium',
  decorative = true,
}: Scene3DProps) {
  const { tier } = useDeviceCapabilities();
  const [ready, setReady] = useState(false);

  const allowed = minTier === 'high' ? tier === 'high' : tier !== 'low';
  const markReady = useCallback(() => setReady(true), []);
  const contextValue = useMemo(() => markReady, [markReady]);

  return (
    <div
      className={`relative isolate overflow-hidden ${className}`}
      aria-hidden={decorative || undefined}
    >
      <div
        className="absolute inset-0 transition-opacity duration-700 ease-out"
        style={{ opacity: ready ? 0 : 1 }}
      >
        {fallback}
      </div>

      {allowed && (
        // A WebGL exception here must never take the page down with it — on
        // error this just leaves the static visual above (still opacity 1,
        // since `ready` never flips) as the permanent experience.
        <ErrorBoundary fallback={null}>
          <SceneReadyContext.Provider value={contextValue}>
            <Suspense fallback={null}>
              <div
                className="absolute inset-0 transition-opacity duration-700 ease-out"
                style={{ opacity: ready ? 1 : 0 }}
              >
                {children}
              </div>
            </Suspense>
          </SceneReadyContext.Provider>
        </ErrorBoundary>
      )}
    </div>
  );
}
