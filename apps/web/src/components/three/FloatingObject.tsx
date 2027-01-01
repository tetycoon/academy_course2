import { useMemo, type ReactNode } from 'react';
import { Float, RoundedBox } from '@react-three/drei';
import { Shape, ExtrudeGeometry } from 'three';

export type FloatingShape =
  | 'card'
  | 'cube'
  | 'sphere'
  | 'capsule'
  | 'ring'
  | 'gem'
  | 'cloud'
  | 'server'
  | 'container'
  | 'shield'
  | 'network'
  | 'brackets'
  | 'phone'
  | 'layers';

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

  const shieldGeometry = useMemo(() => {
    if (shape !== 'shield') return null;
    const outline = new Shape();
    outline.moveTo(-0.28, 0.32);
    outline.lineTo(0.28, 0.32);
    outline.lineTo(0.28, 0.02);
    outline.quadraticCurveTo(0.28, -0.28, 0, -0.4);
    outline.quadraticCurveTo(-0.28, -0.28, -0.28, 0.02);
    outline.lineTo(-0.28, 0.32);
    return new ExtrudeGeometry(outline, {
      depth: 0.08,
      bevelEnabled: true,
      bevelSize: 0.015,
      bevelThickness: 0.015,
      bevelSegments: 2,
    });
  }, [shape]);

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
        {shape === 'cloud' && (
          <group>
            <mesh position={[-0.18, -0.05, 0]}>
              <sphereGeometry args={[0.2, 20, 20]} />
              {material}
            </mesh>
            <mesh position={[0.06, 0.09, 0]}>
              <sphereGeometry args={[0.27, 20, 20]} />
              {material}
            </mesh>
            <mesh position={[0.3, -0.02, 0]}>
              <sphereGeometry args={[0.19, 20, 20]} />
              {material}
            </mesh>
            <mesh position={[0.02, -0.16, 0]}>
              <sphereGeometry args={[0.23, 20, 20]} />
              {material}
            </mesh>
          </group>
        )}
        {shape === 'server' && (
          <group>
            {[0.19, 0, -0.19].map((y) => (
              <group key={y} position={[0, y, 0]}>
                <RoundedBox args={[0.62, 0.15, 0.4]} radius={0.02} smoothness={2}>
                  {material}
                </RoundedBox>
                <mesh position={[0.22, 0, 0.21]}>
                  <sphereGeometry args={[0.022, 8, 8]} />
                  <meshBasicMaterial color={emissive} />
                </mesh>
                <mesh position={[0.29, 0, 0.21]}>
                  <sphereGeometry args={[0.022, 8, 8]} />
                  <meshBasicMaterial color={emissive} transparent opacity={0.6} />
                </mesh>
              </group>
            ))}
          </group>
        )}
        {shape === 'container' && (
          <group>
            <RoundedBox args={[0.5, 0.5, 0.5]} radius={0.05} smoothness={3}>
              {material}
            </RoundedBox>
            {[0.12, 0, -0.12].map((y) => (
              <mesh key={y} position={[0, y, 0.26]}>
                <planeGeometry args={[0.36, 0.03]} />
                <meshBasicMaterial color={emissive} transparent opacity={0.85} />
              </mesh>
            ))}
          </group>
        )}
        {shape === 'shield' && shieldGeometry && (
          <mesh geometry={shieldGeometry}>{material}</mesh>
        )}
        {shape === 'network' && (
          <group>
            <mesh position={[0, 0.22, 0]}>
              <sphereGeometry args={[0.09, 16, 16]} />
              {material}
            </mesh>
            <mesh position={[-0.2, -0.14, 0]}>
              <sphereGeometry args={[0.09, 16, 16]} />
              {material}
            </mesh>
            <mesh position={[0.2, -0.14, 0]}>
              <sphereGeometry args={[0.09, 16, 16]} />
              {material}
            </mesh>
            <mesh position={[-0.1, 0.04, 0]} rotation={[0, 0, Math.PI / 3.3]}>
              <cylinderGeometry args={[0.012, 0.012, 0.42, 6]} />
              <meshBasicMaterial color={emissive} transparent opacity={0.8} />
            </mesh>
            <mesh position={[0.1, 0.04, 0]} rotation={[0, 0, -Math.PI / 3.3]}>
              <cylinderGeometry args={[0.012, 0.012, 0.42, 6]} />
              <meshBasicMaterial color={emissive} transparent opacity={0.8} />
            </mesh>
            <mesh position={[0, -0.14, 0]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.012, 0.012, 0.4, 6]} />
              <meshBasicMaterial color={emissive} transparent opacity={0.8} />
            </mesh>
          </group>
        )}
        {shape === 'brackets' && (
          <group>
            <group position={[-0.15, 0, 0]}>
              <mesh position={[0, 0.1, 0]} rotation={[0, 0, Math.PI / 4]}>
                <boxGeometry args={[0.05, 0.28, 0.05]} />
                {material}
              </mesh>
              <mesh position={[0, -0.1, 0]} rotation={[0, 0, -Math.PI / 4]}>
                <boxGeometry args={[0.05, 0.28, 0.05]} />
                {material}
              </mesh>
            </group>
            <group position={[0.15, 0, 0]}>
              <mesh position={[0, 0.1, 0]} rotation={[0, 0, -Math.PI / 4]}>
                <boxGeometry args={[0.05, 0.28, 0.05]} />
                {material}
              </mesh>
              <mesh position={[0, -0.1, 0]} rotation={[0, 0, Math.PI / 4]}>
                <boxGeometry args={[0.05, 0.28, 0.05]} />
                {material}
              </mesh>
            </group>
          </group>
        )}
        {shape === 'phone' && (
          <group>
            <RoundedBox args={[0.38, 0.72, 0.06]} radius={0.06} smoothness={3}>
              {material}
            </RoundedBox>
            <mesh position={[0, 0.04, 0.032]}>
              <planeGeometry args={[0.3, 0.5]} />
              <meshStandardMaterial color="#f8fafc" emissive={emissive} emissiveIntensity={0.4} />
            </mesh>
            <mesh position={[0, -0.29, 0.033]}>
              <circleGeometry args={[0.035, 20]} />
              <meshBasicMaterial color={emissive} />
            </mesh>
          </group>
        )}
        {shape === 'layers' && (
          <group rotation={[0.3, 0.3, 0]}>
            <RoundedBox args={[0.5, 0.36, 0.02]} position={[-0.08, -0.08, -0.08]} radius={0.03} smoothness={2}>
              <meshStandardMaterial color={color} transparent opacity={0.65} metalness={0.2} roughness={0.4} />
            </RoundedBox>
            <RoundedBox args={[0.5, 0.36, 0.02]} radius={0.03} smoothness={2}>
              {material}
            </RoundedBox>
            <RoundedBox args={[0.5, 0.36, 0.02]} position={[0.08, 0.08, 0.08]} radius={0.03} smoothness={2}>
              <meshStandardMaterial color={emissive} transparent opacity={0.85} metalness={0.3} roughness={0.3} />
            </RoundedBox>
          </group>
        )}
        {children}
      </group>
    </Float>
  );
}
