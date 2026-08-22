import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Float, RoundedBox } from '@react-three/drei';
import type { Group } from 'three';
import { ThreeCanvas } from '@/components/three/ThreeCanvas';
import { FloatingObject } from '@/components/three/FloatingObject';
import { GlowOrb } from '@/components/three/GlowOrb';
import { Pedestal } from '@/components/three/Pedestal';
import { useReducedMotion } from '@/hooks/use-reduced-motion';

/** A stack of books with a glowing knowledge orb resting above it. */
function KnowledgeStack() {
  const groupRef = useRef<Group>(null);
  const reducedMotion = useReducedMotion();

  useFrame(() => {
    if (reducedMotion || !groupRef.current) return;
    groupRef.current.rotation.y = Math.sin(performance.now() * 0.00035) * 0.16;
  });

  return (
    <group ref={groupRef}>
      <Pedestal position={[0, -1.2, 0]} radius={1.15} glowColor="#7c3aed" glowIntensity={0.9} />

      <Float speed={0.8} floatIntensity={0.22} rotationIntensity={0.1} floatingRange={[-0.05, 0.07]}>
        <group position={[0, -0.55, 0]}>
          <RoundedBox args={[1.7, 0.24, 1.2]} radius={0.05} smoothness={3}>
            <meshStandardMaterial color="#2563eb" metalness={0.2} roughness={0.5} />
          </RoundedBox>
          <RoundedBox args={[1.52, 0.22, 1.08]} radius={0.05} smoothness={3} position={[0.06, 0.24, 0.03]}>
            <meshStandardMaterial color="#7c3aed" metalness={0.2} roughness={0.5} />
          </RoundedBox>
          <RoundedBox args={[1.36, 0.2, 0.98]} radius={0.05} smoothness={3} position={[-0.05, 0.46, -0.02]}>
            <meshStandardMaterial color="#06b6d4" metalness={0.2} roughness={0.5} />
          </RoundedBox>
        </group>
      </Float>

      <GlowOrb position={[0, 0.62, 0]} radius={0.32} haloColor="#60a5fa" intensity={0.85} />

      <FloatingObject
        shape="card"
        position={[-1.5, 0.85, 0.3]}
        rotation={[0.1, 0.35, -0.06]}
        scale={0.6}
        color="#ffffff"
        emissive="#dbeafe"
      />
      <FloatingObject
        shape="ring"
        position={[1.5, 0.6, 0.2]}
        rotation={[0.5, 0.1, 0]}
        scale={0.66}
        color="#fdf2f8"
        emissive="#ec4899"
        metalness={0.6}
      />
    </group>
  );
}

/** Authentication side-panel visual — light 3D, calm, never blocks the form. */
export default function LoginScene() {
  return (
    <ThreeCanvas className="h-full w-full" cameraZ={5.6} fov={42}>
      <KnowledgeStack />
    </ThreeCanvas>
  );
}
