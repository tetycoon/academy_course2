import { useRef, type MutableRefObject } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { Float } from '@react-three/drei';
import type { Group } from 'three';
import { useDeviceCapabilities } from '@/hooks/use-device-capabilities';
import { useReducedMotion } from '@/hooks/use-reduced-motion';
import { FloatingObject } from './FloatingObject';
import { GlowOrb } from './GlowOrb';
import { LaptopModel } from './LaptopModel';
import { ParticleField } from './ParticleField';
import { Pedestal } from './Pedestal';

interface LearningUniverseProps {
  /**
   * Live 0 → 1 hero scroll progress. Passed as a ref (not state) so scrolling
   * drives the scene through `useFrame` without re-rendering React.
   */
  progressRef?: MutableRefObject<number>;
}

/**
 *            floating course
 *                  ◇
 *       coding ◇        ◇ AI
 *                 ◉
 *            LEARNING CORE
 *       cloud ◇        ◇ certificate
 *                ═════
 *               pedestal
 *
 * The hero centrepiece. Ten meaningful objects, not a particle storm:
 * a silver laptop on a lit plinth, a luminous learning core, and five
 * orbiting artefacts for coding, AI, cloud, courses and certification.
 */
export function LearningUniverse({ progressRef }: LearningUniverseProps) {
  const groupRef = useRef<Group>(null);
  const orbitRef = useRef<Group>(null);
  const reducedMotion = useReducedMotion();
  const { tier } = useDeviceCapabilities();
  const { pointer } = useThree();

  useFrame((_, delta) => {
    const group = groupRef.current;
    if (!group) return;

    // Scroll recession: the object drifts back, shrinks and softens as the
    // next section takes focus. Applied even under reduced motion because it
    // is driven by the user's own scrolling, not by an autoplaying loop.
    const recede = progressRef?.current ?? 0;
    group.position.z = -recede * 1.6;
    group.position.y = 0.15 + recede * 0.35;
    group.scale.setScalar(1 - recede * 0.16);

    if (reducedMotion) return;

    // Very subtle continuous motion — ±1–3° only, no spinning.
    const wobble = Math.sin(performance.now() * 0.00042);
    group.rotation.x = wobble * 0.02 + pointer.y * 0.05;
    group.rotation.y = wobble * 0.045 + pointer.x * 0.08;

    if (orbitRef.current) orbitRef.current.rotation.y += delta * 0.055;
  });

  return (
    <group ref={groupRef} position={[0, 0.15, 0]}>
      {tier === 'high' && <ParticleField count={80} spread={5.4} color="#a5b4fc" opacity={0.6} />}

      <Pedestal position={[0, -1.5, 0]} radius={1.5} glowColor="#2563eb" />

      <Float speed={0.9} floatIntensity={0.3} rotationIntensity={0.15} floatingRange={[-0.06, 0.1]}>
        <LaptopModel position={[0, -0.55, 0]} rotation={[0.06, -0.22, 0]} scale={0.86} />
      </Float>

      <GlowOrb position={[0, 0.95, -0.35]} radius={0.3} haloColor="#60a5fa" intensity={0.9} />

      {/* Orbiting learning artefacts */}
      <group ref={orbitRef}>
        {/* Floating course card — top */}
        <FloatingObject
          shape="card"
          position={[0.05, 1.85, -0.2]}
          rotation={[0.08, -0.3, 0.04]}
          scale={0.78}
          color="#ffffff"
          emissive="#dbeafe"
          speed={0.9}
        />
        {/* Coding cube — left */}
        <FloatingObject
          shape="cube"
          position={[-1.9, 0.85, 0.3]}
          rotation={[0.3, 0.5, 0.1]}
          scale={0.72}
          color="#eef2ff"
          emissive="#2563eb"
          speed={1.15}
        />
        {/* AI gem — right */}
        <FloatingObject
          shape="gem"
          position={[1.95, 0.95, 0.15]}
          rotation={[0.2, 0.3, 0.4]}
          scale={0.85}
          color="#ede9fe"
          emissive="#7c3aed"
          metalness={0.45}
          speed={1}
        />
        {/* Cloud capsule — lower left */}
        <FloatingObject
          shape="capsule"
          position={[-1.75, -0.5, 0.55]}
          rotation={[0, 0, 0]}
          scale={0.8}
          color="#ecfeff"
          emissive="#06b6d4"
          speed={1.25}
        />
        {/* Certificate ring — lower right */}
        <FloatingObject
          shape="ring"
          position={[1.8, -0.55, 0.45]}
          rotation={[0.5, 0.2, 0]}
          scale={0.9}
          color="#fdf2f8"
          emissive="#ec4899"
          metalness={0.6}
          speed={1.05}
        />
      </group>
    </group>
  );
}
