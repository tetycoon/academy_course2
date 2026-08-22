import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import type { Mesh } from 'three';
import { useReducedMotion } from '@/hooks/use-reduced-motion';

interface GlowOrbProps {
  position?: [number, number, number];
  radius?: number;
  color?: string;
  /** Colour of the soft halo shell around the core. */
  haloColor?: string;
  intensity?: number;
}

/**
 * The luminous "learning core" at the centre of the hero composition —
 * an inner sphere plus two additive halo shells. Breathes very slowly;
 * completely still under reduced motion.
 */
export function GlowOrb({
  position = [0, 0, 0],
  radius = 0.55,
  color = '#ffffff',
  haloColor = '#60a5fa',
  intensity = 1,
}: GlowOrbProps) {
  const coreRef = useRef<Mesh>(null);
  const haloRef = useRef<Mesh>(null);
  const reducedMotion = useReducedMotion();

  useFrame(({ clock }) => {
    if (reducedMotion) return;
    const pulse = 1 + Math.sin(clock.elapsedTime * 0.9) * 0.035;
    if (coreRef.current) coreRef.current.scale.setScalar(pulse);
    if (haloRef.current) haloRef.current.scale.setScalar(pulse * 1.04);
  });

  return (
    <group position={position}>
      <mesh ref={coreRef}>
        <sphereGeometry args={[radius, 36, 36]} />
        <meshStandardMaterial
          color={color}
          emissive={haloColor}
          emissiveIntensity={0.85 * intensity}
          roughness={0.15}
          metalness={0.1}
        />
      </mesh>

      <mesh ref={haloRef}>
        <sphereGeometry args={[radius * 1.35, 28, 28]} />
        <meshBasicMaterial color={haloColor} transparent opacity={0.16 * intensity} />
      </mesh>

      <mesh>
        <sphereGeometry args={[radius * 1.85, 24, 24]} />
        <meshBasicMaterial color={haloColor} transparent opacity={0.07 * intensity} />
      </mesh>

      <pointLight color={haloColor} intensity={12 * intensity} distance={6} />
    </group>
  );
}
