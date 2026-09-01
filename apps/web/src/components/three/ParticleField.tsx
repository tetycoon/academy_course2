import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { AdditiveBlending, type Points as ThreePoints } from 'three';
import { useDeviceCapabilities } from '@/hooks/use-device-capabilities';
import { useReducedMotion } from '@/hooks/use-reduced-motion';

interface ParticleFieldProps {
  /** Particle count on a high-tier device. Halved automatically on medium. */
  count?: number;
  /** Radius of the spherical volume the points occupy. */
  spread?: number;
  color?: string;
  size?: number;
  opacity?: number;
}

/**
 * A restrained dust field — tens of points, not thousands. Rotates as one
 * object so there is a single matrix update per frame instead of N.
 */
export function ParticleField({
  count = 90,
  spread = 5,
  color = '#93c5fd',
  size = 0.045,
  opacity = 0.75,
}: ParticleFieldProps) {
  const pointsRef = useRef<ThreePoints>(null);
  const { tier } = useDeviceCapabilities();
  const reducedMotion = useReducedMotion();

  const resolvedCount = tier === 'high' ? count : Math.round(count * 0.45);

  // Deterministic-ish scatter generated once; never rebuilt on re-render.
  const positions = useMemo(() => {
    const array = new Float32Array(resolvedCount * 3);
    for (let index = 0; index < resolvedCount; index += 1) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      const radius = spread * (0.45 + Math.random() * 0.55);
      array[index * 3] = radius * Math.sin(phi) * Math.cos(theta);
      array[index * 3 + 1] = radius * Math.sin(phi) * Math.sin(theta) * 0.6;
      array[index * 3 + 2] = radius * Math.cos(phi) * 0.5;
    }
    return array;
  }, [resolvedCount, spread]);

  useFrame((_, delta) => {
    if (reducedMotion || !pointsRef.current) return;
    pointsRef.current.rotation.y += delta * 0.035;
  });

  return (
    <points ref={pointsRef}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
      </bufferGeometry>
      <pointsMaterial
        color={color}
        size={size}
        sizeAttenuation
        transparent
        opacity={opacity}
        depthWrite={false}
        blending={AdditiveBlending}
      />
    </points>
  );
}
