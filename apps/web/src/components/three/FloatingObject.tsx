import { useMemo, type ReactNode } from 'react';
import { Float, RoundedBox } from '@react-three/drei';

export type FloatingShape = 'card' | 'cube' | 'sphere' | 'capsule' | 'ring' | 'gem';

interface FloatingObjectProps {
  shape?: FloatingShape;
  position: [number, number, number];
  rotation?: [number, number, number];
  scale?: number;
  color?: string;
  /** Adds a faint emissive lift so light objects read against white. */
  emissive?: string;
  metalness?: number;
  roughness?: number;
  opacity?: number;
  /** Vertical drift in world units. Keep tiny — the spec caps hero motion at ±6–10px. */
  floatIntensity?: number;
  speed?: number;
  children?: ReactNode;
}

/**
 * One of the small learning artefacts orbiting the hero core — a course card,
 * a code cube, a cloud capsule, a certificate ring, an AI gem.
 * Geometry is procedural and low-poly: no model downloads, no textures.
 */
export function FloatingObject({
  shape = 'card',
  position,
  rotation = [0, 0, 0],
  scale = 1,
  color = '#ffffff',
  emissive = '#dbeafe',
  metalness = 0.25,
  roughness = 0.28,
  opacity = 1,
  floatIntensity = 0.35,
  speed = 1.1,
  children,
}: FloatingObjectProps) {
  const material = useMemo(
    () => (
      <meshStandardMaterial
        color={color}
        emissive={emissive}
        emissiveIntensity={0.28}
        metalness={metalness}
        roughness={roughness}
        transparent={opacity < 1}
        opacity={opacity}
      />
    ),
    [color, emissive, metalness, opacity, roughness],
  );

  return (
    <Float
      speed={speed}
      floatIntensity={floatIntensity}
      rotationIntensity={0.25}
      floatingRange={[-0.08, 0.08]}
    >
      <group position={position} rotation={rotation} scale={scale}>
        {shape === 'card' && (
          <RoundedBox args={[1, 0.68, 0.06]} radius={0.06} smoothness={3}>
            {material}
          </RoundedBox>
        )}
        {shape === 'cube' && (
          <RoundedBox args={[0.6, 0.6, 0.6]} radius={0.12} smoothness={3}>
            {material}
          </RoundedBox>
        )}
        {shape === 'sphere' && (
          <mesh>
            <sphereGeometry args={[0.34, 28, 28]} />
            {material}
          </mesh>
        )}
        {shape === 'capsule' && (
          <mesh rotation={[0, 0, Math.PI / 2]}>
            <capsuleGeometry args={[0.22, 0.42, 6, 14]} />
            {material}
          </mesh>
        )}
        {shape === 'ring' && (
          <mesh>
            <torusGeometry args={[0.32, 0.07, 14, 42]} />
            {material}
          </mesh>
        )}
        {shape === 'gem' && (
          <mesh>
            <icosahedronGeometry args={[0.34, 0]} />
            {material}
          </mesh>
        )}
        {children}
      </group>
    </Float>
  );
}
