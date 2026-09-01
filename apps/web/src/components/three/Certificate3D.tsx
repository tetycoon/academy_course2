import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Float, RoundedBox } from '@react-three/drei';
import type { Group } from 'three';
import { useReducedMotion } from '@/hooks/use-reduced-motion';
import { ParticleField } from './ParticleField';
import { Pedestal } from './Pedestal';

interface Certificate3DProps {
  /** Skips the reveal and shows the certificate front-on immediately. */
  instant?: boolean;
  /** Revoked certificates read in muted grey instead of gold. */
  muted?: boolean;
}

const GOLD = '#c9a227';
const GOLD_LIGHT = '#e8c766';

/**
 * The certificate reveal: starts almost edge-on (rotateY -90°, scale .85) and
 * eases to front-facing (rotateY 0°, scale 1) while gold particles settle in.
 *
 * Everything actionable — Download, Verify, the certificate ID — stays in HTML
 * outside this canvas. Nothing here is required to use the page.
 */
export function Certificate3D({ instant = false, muted = false }: Certificate3DProps) {
  const groupRef = useRef<Group>(null);
  const elapsedRef = useRef(0);
  const reducedMotion = useReducedMotion();
  const skipReveal = instant || reducedMotion;

  const accent = muted ? '#94a3b8' : GOLD;
  const accentLight = muted ? '#cbd5e1' : GOLD_LIGHT;

  useFrame((_, delta) => {
    const group = groupRef.current;
    if (!group) return;

    if (skipReveal) {
      group.rotation.y = 0;
      group.scale.setScalar(1);
      return;
    }

    elapsedRef.current = Math.min(1, elapsedRef.current + delta / 1.6);
    // easeOutCubic — decelerates into the front-facing pose
    const eased = 1 - Math.pow(1 - elapsedRef.current, 3);
    group.rotation.y = (-Math.PI / 2) * (1 - eased);
    group.scale.setScalar(0.85 + 0.15 * eased);

    // Once revealed, breathe almost imperceptibly.
    if (elapsedRef.current >= 1) {
      group.rotation.y = Math.sin(performance.now() * 0.0004) * 0.04;
    }
  });

  return (
    <group>
      <ParticleField count={70} spread={3.4} color={accentLight} size={0.038} opacity={0.7} />

      <Pedestal position={[0, -1.55, 0]} radius={1.5} glowColor="#7c3aed" glowIntensity={1.1} />

      <Float speed={0.7} floatIntensity={0.25} rotationIntensity={0.1} floatingRange={[-0.05, 0.08]}>
        <group ref={groupRef} position={[0, 0.1, 0]} scale={0.85}>
          {/* Gold frame */}
          <RoundedBox args={[3.05, 2.18, 0.03]} radius={0.03} smoothness={3} position={[0, 0, -0.02]}>
            <meshStandardMaterial
              color={accent}
              metalness={0.85}
              roughness={0.28}
              emissive={accentLight}
              emissiveIntensity={0.18}
            />
          </RoundedBox>

          {/* Paper */}
          <RoundedBox args={[2.94, 2.07, 0.04]} radius={0.02} smoothness={3}>
            <meshStandardMaterial color="#ffffff" roughness={0.62} metalness={0.02} />
          </RoundedBox>

          {/* Inner rule */}
          <mesh position={[0, 0, 0.022]}>
            <ringGeometry args={[1.32, 1.34, 4, 1, Math.PI / 4]} />
            <meshBasicMaterial color={accent} transparent opacity={0.55} />
          </mesh>

          {/* Abstract certificate content — deliberately unreadable shapes;
              the real text lives in the HTML beside the canvas. */}
          <mesh position={[0, 0.68, 0.024]}>
            <planeGeometry args={[1.5, 0.11]} />
            <meshBasicMaterial color="#1e293b" transparent opacity={0.8} />
          </mesh>
          <mesh position={[0, 0.44, 0.024]}>
            <planeGeometry args={[0.72, 0.05]} />
            <meshBasicMaterial color="#94a3b8" transparent opacity={0.7} />
          </mesh>
          <mesh position={[0, 0.1, 0.024]}>
            <planeGeometry args={[1.86, 0.16]} />
            <meshBasicMaterial color="#2563eb" transparent opacity={0.75} />
          </mesh>
          <mesh position={[0, -0.16, 0.024]}>
            <planeGeometry args={[1.1, 0.02]} />
            <meshBasicMaterial color={accent} transparent opacity={0.8} />
          </mesh>
          <mesh position={[0, -0.38, 0.024]}>
            <planeGeometry args={[1.3, 0.06]} />
            <meshBasicMaterial color="#7c3aed" transparent opacity={0.55} />
          </mesh>
          <mesh position={[-0.86, -0.76, 0.024]}>
            <planeGeometry args={[0.66, 0.035]} />
            <meshBasicMaterial color="#cbd5e1" />
          </mesh>
          <mesh position={[0.86, -0.76, 0.024]}>
            <planeGeometry args={[0.66, 0.035]} />
            <meshBasicMaterial color="#cbd5e1" />
          </mesh>

          {/* Seal */}
          <mesh position={[0.98, -0.5, 0.03]}>
            <circleGeometry args={[0.2, 32]} />
            <meshStandardMaterial
              color={accent}
              metalness={0.9}
              roughness={0.25}
              emissive={accentLight}
              emissiveIntensity={0.3}
            />
          </mesh>
          <mesh position={[0.98, -0.5, 0.035]}>
            <ringGeometry args={[0.13, 0.155, 32]} />
            <meshBasicMaterial color="#ffffff" transparent opacity={0.85} />
          </mesh>
        </group>
      </Float>
    </group>
  );
}
