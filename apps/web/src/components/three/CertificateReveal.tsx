import { useMemo, useRef, type MutableRefObject } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { RoundedBox } from '@react-three/drei';
import type { Group, Mesh, MeshBasicMaterial, MeshStandardMaterial } from 'three';
import { useReducedMotion } from '@/hooks/use-reduced-motion';
import { STATE_FIVE_WINDOW, easeOutCubic, localProgress } from './hero-transformation';

interface CertificateRevealProps {
  progressRef: MutableRefObject<number>;
}

/** Same neural-nexus point the achievement accent emerges from (spec: "the
 *  certificate should emerge naturally from the achievement/neural nexus"). */
const EMERGENCE_POINT = { xFrac: 0.41, yFrac: 0.42 };

const BLUE = '#2563eb';
const CYAN = '#06b6d4';
const VIOLET = '#7c3aed';

/**
 * State 5 — the emotional completion of the learning journey. A premium
 * white certificate, edge-on at first, that rotates and scales open from
 * the brain's own neural nexus rather than simply fading in. Blue/cyan trim
 * dominant, a single small violet seal as the only secondary accent —
 * matching the rest of the hero's colour balance. Abstract content strokes
 * only (no literal claims rendered in WebGL — any real certificate text
 * belongs in HTML, per the master spec's accessibility/SEO rules).
 */
export function CertificateReveal({ progressRef }: CertificateRevealProps) {
  const groupRef = useRef<Group>(null);
  const frameRef = useRef<Mesh>(null);
  const paperRef = useRef<Mesh>(null);
  const titleLineRef = useRef<Mesh>(null);
  const cyanRuleRef = useRef<Mesh>(null);
  const bodyLineRef = useRef<Mesh>(null);
  const sealRingRef = useRef<Mesh>(null);
  const sealCoreRef = useRef<Mesh>(null);
  const reducedMotion = useReducedMotion();
  const { viewport } = useThree();

  const position = useMemo<[number, number, number]>(
    () => [
      (EMERGENCE_POINT.xFrac - 0.5) * viewport.width,
      (0.5 - EMERGENCE_POINT.yFrac) * viewport.height,
      0.46,
    ],
    [viewport.width, viewport.height],
  );

  useFrame((_, delta) => {
    const group = groupRef.current;
    if (!group) return;

    const reveal = reducedMotion
      ? progressRef.current >= STATE_FIVE_WINDOW.start
        ? 1
        : 0
      : easeOutCubic(localProgress(progressRef.current, STATE_FIVE_WINDOW.start, STATE_FIVE_WINDOW.end));

    // Edge-on -> front-facing, scaling open rather than fading in place.
    group.rotation.y = (-Math.PI / 2) * (1 - reveal);
    group.scale.setScalar(0.55 + 0.45 * reveal);

    if (!reducedMotion && reveal > 0.99) {
      group.rotation.y = Math.sin(performance.now() * 0.0003) * 0.035;
    } else if (!reducedMotion) {
      group.rotation.z += delta * 0.02 * (1 - reveal);
    }

    for (const ref of [frameRef, paperRef, titleLineRef, cyanRuleRef, bodyLineRef, sealRingRef, sealCoreRef]) {
      const material = ref.current?.material as (MeshStandardMaterial | MeshBasicMaterial) | undefined;
      if (material) material.opacity = reveal;
    }
    if (frameRef.current) {
      const material = frameRef.current.material as MeshStandardMaterial;
      material.emissiveIntensity = 0.25 + reveal * 0.35;
    }
    if (cyanRuleRef.current) {
      const material = cyanRuleRef.current.material as MeshBasicMaterial;
      material.opacity = reveal * 0.85;
    }
    if (sealCoreRef.current) {
      // Violet stays the smallest, dimmest element — secondary accent only.
      const material = sealCoreRef.current.material as MeshStandardMaterial;
      material.opacity = reveal * 0.6;
    }
  });

  return (
    <group ref={groupRef} position={position}>
      {/* Thin blue/cyan trim frame — "premium white certificate with Antony
          blue/cyan/violet accents", not a gold document. */}
      <RoundedBox ref={frameRef} args={[0.58, 0.4, 0.018]} radius={0.02} smoothness={3} position={[0, 0, -0.01]}>
        <meshStandardMaterial
          color={BLUE}
          metalness={0.5}
          roughness={0.3}
          emissive={CYAN}
          emissiveIntensity={0.25}
          transparent
          opacity={0}
        />
      </RoundedBox>

      {/* White paper */}
      <RoundedBox ref={paperRef} args={[0.55, 0.37, 0.02]} radius={0.015} smoothness={3}>
        <meshStandardMaterial color="#ffffff" roughness={0.55} metalness={0.02} transparent opacity={0} />
      </RoundedBox>

      {/* Abstract heading + body strokes — deliberately unreadable shapes */}
      <mesh ref={titleLineRef} position={[0, 0.11, 0.012]}>
        <planeGeometry args={[0.3, 0.022]} />
        <meshBasicMaterial color="#1e293b" transparent opacity={0} />
      </mesh>
      <mesh ref={bodyLineRef} position={[0, 0.06, 0.012]}>
        <planeGeometry args={[0.22, 0.012]} />
        <meshBasicMaterial color="#64748b" transparent opacity={0} />
      </mesh>

      {/* Cyan accent rule — the "verified" underline motif reused from the rest of the hero */}
      <mesh ref={cyanRuleRef} position={[0, -0.02, 0.012]}>
        <planeGeometry args={[0.34, 0.014]} />
        <meshBasicMaterial color={CYAN} transparent opacity={0} />
      </mesh>

      {/* Small violet seal — the only secondary accent, kept deliberately small */}
      <mesh ref={sealRingRef} position={[0.19, -0.12, 0.014]}>
        <ringGeometry args={[0.03, 0.038, 24]} />
        <meshBasicMaterial color={VIOLET} transparent opacity={0} />
      </mesh>
      <mesh ref={sealCoreRef} position={[0.19, -0.12, 0.013]}>
        <circleGeometry args={[0.026, 24]} />
        <meshStandardMaterial
          color={VIOLET}
          emissive={VIOLET}
          emissiveIntensity={0.35}
          transparent
          opacity={0}
          roughness={0.3}
        />
      </mesh>
    </group>
  );
}
