import { useRef, type MutableRefObject } from 'react';
import { useFrame } from '@react-three/fiber';
import type { PointLight } from 'three';
import { technologyRatio } from './hero-transformation';

interface SceneLightingProps {
  progressRef: MutableRefObject<number>;
}

/**
 * Lighting evolves with the transformation — white/soft-cyan at the human
 * state, blue/cyan through Learn/Build, blue/cyan/violet at Achieve (spec
 * section 45). Layered on top of `ThreeCanvas`'s baseline studio lighting;
 * used only by the hero scene, so other scenes are unaffected.
 */
export function SceneLighting({ progressRef }: SceneLightingProps) {
  const cyanRef = useRef<PointLight>(null);
  const violetRef = useRef<PointLight>(null);

  useFrame(() => {
    const growth = Math.min(1, technologyRatio(progressRef.current) / 0.5);
    if (cyanRef.current) cyanRef.current.intensity = 6 + growth * 10;
    // Violet stays clearly secondary to blue/cyan (never more than ~20% of the
    // cyan intensity) — it only becomes a co-equal light at the Achieve climax
    // (state 4/5, not yet implemented).
    if (violetRef.current) violetRef.current.intensity = growth > 0.65 ? (growth - 0.65) * 8 : 0;
  });

  return (
    <>
      <pointLight ref={cyanRef} position={[1.6, 0.6, 1.4]} color="#06b6d4" intensity={6} distance={6} />
      <pointLight ref={violetRef} position={[1.2, -0.4, 1.2]} color="#7c3aed" intensity={0} distance={5} />
    </>
  );
}
