import { useMemo, useRef, type MutableRefObject } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import type { Mesh, MeshStandardMaterial } from 'three';
import { useReducedMotion } from '@/hooks/use-reduced-motion';
import { STATE_FIVE_WINDOW, STATE_FOUR_WINDOW, easeOutCubic, localProgress } from './hero-transformation';

interface AchievementModuleProps {
  progressRef: MutableRefObject<number>;
}

/** Container-space fraction of the brain's own glowing neural nexus — the
 *  achievement ring emerges from this point rather than a generic corner. */
const EMERGENCE_POINT = { xFrac: 0.41, yFrac: 0.42 };

/**
 * A restrained achievement accent — a slow-rotating ring that brightens as
 * the State 4 density pass settles in (spec sections 26, 28, 69). Cyan/blue
 * led, with a single small violet spark at the centre as the only secondary
 * accent, matching "blue/cyan dominant, violet secondary" for this state.
 * Conceptual, not a fabricated completion percentage.
 */
export function AchievementModule({ progressRef }: AchievementModuleProps) {
  const ringRef = useRef<Mesh>(null);
  const sparkRef = useRef<Mesh>(null);
  const reducedMotion = useReducedMotion();
  const { viewport } = useThree();

  const position = useMemo<[number, number, number]>(
    () => [
      (EMERGENCE_POINT.xFrac - 0.5) * viewport.width,
      (0.5 - EMERGENCE_POINT.yFrac) * viewport.height,
      0.3,
    ],
    [viewport.width, viewport.height],
  );

  useFrame((_, delta) => {
    const ring = ringRef.current;
    if (!ring) return;
    const visible = easeOutCubic(localProgress(progressRef.current, STATE_FOUR_WINDOW.start, STATE_FOUR_WINDOW.end));
    // State 5 — resolves toward a final, calmer "mastery" brightness. Zero
    // before progress 0.9, so the approved State 4 render is untouched.
    const resolve = easeOutCubic(localProgress(progressRef.current, STATE_FIVE_WINDOW.start, STATE_FIVE_WINDOW.end));

    const ringMaterial = ring.material as MeshStandardMaterial;
    ringMaterial.opacity = visible * (0.75 + resolve * 0.15);
    ringMaterial.emissiveIntensity = 0.35 + visible * 0.85 + resolve * 0.3;
    ring.scale.setScalar(0.6 + 0.4 * visible + resolve * 0.08);
    // Rotation slows as it settles, rather than spinning indefinitely.
    if (!reducedMotion) ring.rotation.z += delta * 0.15 * (1 - resolve * 0.6);

    if (sparkRef.current) {
      const sparkMaterial = sparkRef.current.material as MeshStandardMaterial;
      // The violet spark stays visibly dimmer than the cyan ring — secondary, not equal.
      sparkMaterial.opacity = visible * 0.35 + resolve * 0.05;
      sparkMaterial.emissiveIntensity = 0.3 + visible * 0.4 + resolve * 0.1;
    }
  });

  return (
    <group position={position} rotation={[Math.PI / 2.4, 0, 0]}>
      <mesh ref={ringRef}>
        <torusGeometry args={[0.16, 0.012, 12, 48]} />
        <meshStandardMaterial
          color="#06b6d4"
          emissive="#06b6d4"
          emissiveIntensity={0.35}
          transparent
          opacity={0}
          metalness={0.6}
          roughness={0.3}
        />
      </mesh>
      <mesh ref={sparkRef}>
        <sphereGeometry args={[0.035, 12, 12]} />
        <meshStandardMaterial
          color="#7c3aed"
          emissive="#7c3aed"
          emissiveIntensity={0.3}
          transparent
          opacity={0}
          roughness={0.2}
        />
      </mesh>
    </group>
  );
}
