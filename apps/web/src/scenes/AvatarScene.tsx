import { useRef, type MutableRefObject } from 'react';
import { useFrame } from '@react-three/fiber';
import type { Group } from 'three';
import { ThreeCanvas } from '@/components/three/ThreeCanvas';
import { Avatar3D } from '@/components/three/Avatar3D';
import { FloatingObject } from '@/components/three/FloatingObject';
import { GlowOrb } from '@/components/three/GlowOrb';
import { ParticleField } from '@/components/three/ParticleField';
import { Pedestal } from '@/components/three/Pedestal';
import { useDeviceCapabilities } from '@/hooks/use-device-capabilities';
import { useReducedMotion } from '@/hooks/use-reduced-motion';

interface AvatarSceneProps {
  progressRef?: MutableRefObject<number>;
}

/**
 *              ◇ course
 *      code ◇     ☺     ◇ AI
 *              (avatar)
 *     cloud ◇   ═════   ◇ certificate
 *              pedestal
 *
 * The learner stands on the lit plinth while the learning artefacts orbit
 * around them — same object language as the course and certificate scenes.
 */
function AvatarStage({ progressRef }: AvatarSceneProps) {
  const orbitRef = useRef<Group>(null);
  const reducedMotion = useReducedMotion();
  const { tier } = useDeviceCapabilities();

  useFrame((_, delta) => {
    if (reducedMotion || !orbitRef.current) return;
    orbitRef.current.rotation.y += delta * 0.09;
  });

  return (
    <group position={[0, -0.2, 0]}>
      {tier === 'high' && (
        <ParticleField count={70} spread={5} color="#a5b4fc" opacity={0.55} />
      )}

      {/* y = -0.97 puts the plinth surface at -0.86, exactly under the shoes at
          -0.84 — the idle float (±0.045) then reads as hovering, not drifting. */}
      <Pedestal position={[0, -0.97, 0]} radius={1.15} glowColor="#2563eb" />

      {/* Halo behind the head so the silhouette separates from a white page */}
      <GlowOrb position={[0, 0.95, -1.5]} radius={0.62} haloColor="#93c5fd" intensity={0.45} />

      <Avatar3D progressRef={progressRef} />

      <group ref={orbitRef} position={[0, 0.15, 0]}>
        <FloatingObject
          shape="card"
          position={[0.1, 2.05, -0.35]}
          rotation={[0.08, -0.3, 0.04]}
          scale={0.72}
          color="#ffffff"
          emissive="#dbeafe"
          speed={0.9}
        />
        <FloatingObject
          shape="cube"
          position={[-1.85, 1.15, 0.35]}
          rotation={[0.3, 0.5, 0.1]}
          scale={0.66}
          color="#eef2ff"
          emissive="#2563eb"
          speed={1.15}
        />
        <FloatingObject
          shape="gem"
          position={[1.9, 1.25, 0.15]}
          rotation={[0.2, 0.3, 0.4]}
          scale={0.78}
          color="#ede9fe"
          emissive="#7c3aed"
          metalness={0.45}
          speed={1}
        />
        <FloatingObject
          shape="capsule"
          position={[-1.75, -0.3, 0.6]}
          scale={0.74}
          color="#ecfeff"
          emissive="#06b6d4"
          speed={1.25}
        />
        <FloatingObject
          shape="ring"
          position={[1.8, -0.35, 0.5]}
          rotation={[0.5, 0.2, 0]}
          scale={0.82}
          color="#fdf2f8"
          emissive="#ec4899"
          metalness={0.6}
          speed={1.05}
        />
      </group>
    </group>
  );
}

/** Home hero — the animated learner. Lazily imported; never in the initial bundle. */
export default function AvatarScene({ progressRef }: AvatarSceneProps) {
  return (
    <ThreeCanvas className="h-full w-full" cameraZ={6.6} fov={42}>
      <AvatarStage progressRef={progressRef} />
    </ThreeCanvas>
  );
}
