import {
  Suspense,
  useCallback,
  useContext,
  useEffect,
  useRef,
  type PropsWithChildren,
} from 'react';
import { Canvas, events as createPointerEvents } from '@react-three/fiber';
import { useDeviceCapabilities } from '@/hooks/use-device-capabilities';
import { SceneReadyContext } from './scene-ready-context';

interface ThreeCanvasProps extends PropsWithChildren {
  className?: string;
  /** Camera distance from origin. */
  cameraZ?: number;
  fov?: number;
  /** `demand` renders only when something invalidates — used by static showcases.
   *  `never` fully halts the render loop (and every `useFrame` in the tree)
   *  without unmounting or losing the WebGL context — used to pause scenes
   *  that have scrolled far out of view. */
  frameloop?: 'always' | 'demand' | 'never';
}

/**
 * Event manager that prevents attaching DOM listeners if the canvas target element
 * was unmounted while `root.configure()` was running asynchronously.
 *
 * In R3F, `onCreated` calls `state.events.connect(divRef.current)`. If navigation away
 * occurs before `configure()` finishes, `divRef.current` is `null`. The default event
 * manager calls `target.addEventListener(...)` which throws TypeError on `null`.
 *
 * This safe event manager disconnects and returns cleanly if `target` is not an EventTarget.
 */
function createSafeEvents(store: Parameters<typeof createPointerEvents>[0]) {
  const base = createPointerEvents(store);
  return {
    ...base,
    connect: (target?: HTMLElement | null) => {
      if (!target || typeof target.addEventListener !== 'function') {
        base.disconnect?.();
        return;
      }
      base.connect?.(target);
    },
  };
}

/**
 * The single R3F canvas wrapper. Every scene mounts through here so lighting,
 * colour management, pixel-ratio clamping and disposal stay consistent.
 *
 * Always rendered inside {@link Scene3D}, which owns the static fallback and
 * only mounts this once the device has been judged capable.
 */
export function ThreeCanvas({
  children,
  className = '',
  cameraZ = 5,
  fov = 45,
  frameloop = 'always',
}: ThreeCanvasProps) {
  const { dpr, tier } = useDeviceCapabilities();
  const markReady = useContext(SceneReadyContext);

  // Secondary lifecycle guard for application state updates like markReady()
  const isMountedRef = useRef(true);
  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const handleCreated = useCallback(() => {
    if (isMountedRef.current) {
      markReady();
    }
  }, [markReady]);

  return (
    <Canvas
      className={className}
      dpr={dpr}
      events={createSafeEvents}
      frameloop={frameloop}
      gl={{
        antialias: tier === 'high',
        alpha: true,
        powerPreference: 'high-performance',
        // Nothing is read back from the buffer; letting the driver discard it saves memory.
        preserveDrawingBuffer: false,
      }}
      camera={{ position: [0, 0, cameraZ], fov }}
      onCreated={handleCreated}
    >
      {/* Soft studio lighting — white key, cool fill, brand rim lights. */}
      <ambientLight intensity={0.85} />
      <directionalLight position={[4, 6, 5]} intensity={1.15} color="#ffffff" />
      <directionalLight position={[-5, 2, 3]} intensity={0.35} color="#c7d2fe" />
      <pointLight position={[-3, -2, 2]} intensity={tier === 'high' ? 22 : 14} color="#7c3aed" />
      <pointLight position={[3.5, 1.5, 2.5]} intensity={tier === 'high' ? 18 : 12} color="#06b6d4" />
      <Suspense fallback={null}>{children}</Suspense>
    </Canvas>
  );
}
