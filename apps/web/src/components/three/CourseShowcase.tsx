import { useRef, type MutableRefObject } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { Float, RoundedBox } from '@react-three/drei';
import type { Group } from 'three';
import { useDeviceCapabilities } from '@/hooks/use-device-capabilities';
import { useReducedMotion } from '@/hooks/use-reduced-motion';
import { FloatingObject, type FloatingShape } from './FloatingObject';
import { GlowOrb } from './GlowOrb';
import { Pedestal } from './Pedestal';

interface CourseShowcaseProps {
  /** Live 0 → 1 scroll progress driving the recession. */
  progressRef?: MutableRefObject<number>;
  /** Category accent so each course reads slightly differently. */
  accent?: string;
  /** Course category topic — picks which artefacts orbit the screen. */
  topic?: string;
}

type OrbitIcon = { shape: FloatingShape; color: string; emissive: string };

/** Four orbit slots, cycled through per topic — the first always picks up the page accent color. */
const ORBIT_SLOTS: Array<{
  position: [number, number, number];
  rotation?: [number, number, number];
  scale: number;
}> = [
  { position: [-1.85, 0.75, 0.4], scale: 0.6 },
  { position: [1.85, 0.6, 0.35], rotation: [0.5, 0.2, 0], scale: 0.72 },
  { position: [1.55, -0.7, 0.6], scale: 0.62 },
  { position: [-1.55, -0.75, 0.55], scale: 0.58 },
];

const TOPIC_ICON_SETS: Record<string, OrbitIcon[]> = {
  cloud: [
    { shape: 'cloud', color: '#ecfeff', emissive: '#06b6d4' },
    { shape: 'server', color: '#eef2ff', emissive: '#2563eb' },
    { shape: 'container', color: '#faf5ff', emissive: '#a855f7' },
    { shape: 'network', color: '#ecfdf5', emissive: '#10b981' },
  ],
  web: [
    { shape: 'brackets', color: '#eef2ff', emissive: '#2563eb' },
    { shape: 'layers', color: '#fdf2f8', emissive: '#ec4899' },
    { shape: 'ring', color: '#ecfeff', emissive: '#06b6d4' },
    { shape: 'cube', color: '#fff7ed', emissive: '#f97316' },
  ],
  data: [
    { shape: 'network', color: '#f5f3ff', emissive: '#7c3aed' },
    { shape: 'gem', color: '#ecfeff', emissive: '#06b6d4' },
    { shape: 'sphere', color: '#fdf2f8', emissive: '#ec4899' },
    { shape: 'cube', color: '#eef2ff', emissive: '#6366f1' },
  ],
  security: [
    { shape: 'shield', color: '#ecfdf5', emissive: '#10b981' },
    { shape: 'ring', color: '#eef2ff', emissive: '#2563eb' },
    { shape: 'cube', color: '#fef2f2', emissive: '#ef4444' },
    { shape: 'network', color: '#f5f3ff', emissive: '#7c3aed' },
  ],
  design: [
    { shape: 'layers', color: '#fdf2f8', emissive: '#ec4899' },
    { shape: 'card', color: '#f5f3ff', emissive: '#7c3aed' },
    { shape: 'ring', color: '#ecfeff', emissive: '#06b6d4' },
    { shape: 'gem', color: '#fff7ed', emissive: '#f97316' },
  ],
  mobile: [
    { shape: 'phone', color: '#eef2ff', emissive: '#2563eb' },
    { shape: 'cube', color: '#fdf2f8', emissive: '#ec4899' },
    { shape: 'ring', color: '#ecfeff', emissive: '#06b6d4' },
    { shape: 'network', color: '#ecfdf5', emissive: '#10b981' },
  ],
  default: [
    { shape: 'cube', color: '#eef2ff', emissive: '#2563eb' },
    { shape: 'ring', color: '#fdf2f8', emissive: '#ec4899' },
    { shape: 'gem', color: '#ecfeff', emissive: '#06b6d4' },
    { shape: 'sphere', color: '#f5f3ff', emissive: '#7c3aed' },
  ],
};

/**
 * The course-detail showcase — the same object language as the home hero,
 * reduced to a single floating course screen on a lit plinth with three
 * orbiting artefacts.
 *
 * Start frame: small, angled, right of centre, soft shadow.
 * End frame:   larger, forward, gently rotated, stronger plinth glow.
 */
export function CourseShowcase({ progressRef, accent = '#2563eb', topic = 'default' }: CourseShowcaseProps) {
  const groupRef = useRef<Group>(null);
  const orbitRef = useRef<Group>(null);
  const introRef = useRef(0);
  const reducedMotion = useReducedMotion();
  const { tier } = useDeviceCapabilities();
  const { pointer } = useThree();

  const icons = TOPIC_ICON_SETS[topic] ?? TOPIC_ICON_SETS.default;
  const visibleSlots = tier === 'high' ? ORBIT_SLOTS : ORBIT_SLOTS.slice(0, 3);

  useFrame((_, delta) => {
    const group = groupRef.current;
    if (!group) return;

    // Entrance: small + rotated → full size + square-on.
    introRef.current = reducedMotion ? 1 : Math.min(1, introRef.current + delta / 1.1);
    const intro = 1 - Math.pow(1 - introRef.current, 3);

    const progress = progressRef?.current ?? 0;

    group.scale.setScalar((0.82 + 0.18 * intro) * (1 - progress * 0.22));
    group.position.y = 0.1 + progress * 0.9;
    group.position.z = -progress * 1.2;
    group.rotation.y = (1 - intro) * -0.5 + progress * 0.35;

    if (reducedMotion) return;

    group.rotation.x = Math.sin(performance.now() * 0.0005) * 0.025 + pointer.y * 0.04;
    group.rotation.y += pointer.x * 0.05;

    if (orbitRef.current) orbitRef.current.rotation.y += delta * 0.06;
  });

  return (
    <group ref={groupRef}>
      <Pedestal position={[0, -1.5, 0]} radius={1.25} glowColor={accent} />

      <Float speed={0.85} floatIntensity={0.28} rotationIntensity={0.12} floatingRange={[-0.06, 0.1]}>
        <group rotation={[0.05, -0.18, 0]}>
          {/* Course screen */}
          <RoundedBox args={[2.5, 1.6, 0.08]} radius={0.07} smoothness={3}>
            <meshStandardMaterial color="#ffffff" metalness={0.35} roughness={0.3} />
          </RoundedBox>

          <mesh position={[0, 0, 0.045]}>
            <planeGeometry args={[2.3, 1.4]} />
            <meshStandardMaterial
              color="#f8fafc"
              emissive="#e0e7ff"
              emissiveIntensity={0.5}
              roughness={0.3}
            />
          </mesh>

          {/* Abstract lesson list */}
          <mesh position={[-0.42, 0.48, 0.05]}>
            <planeGeometry args={[1.4, 0.13]} />
            <meshBasicMaterial color={accent} transparent opacity={0.85} />
          </mesh>
          <mesh position={[-0.66, 0.22, 0.05]}>
            <planeGeometry args={[0.92, 0.08]} />
            <meshBasicMaterial color="#7c3aed" transparent opacity={0.5} />
          </mesh>
          <mesh position={[-0.72, 0.02, 0.05]}>
            <planeGeometry args={[0.8, 0.08]} />
            <meshBasicMaterial color="#cbd5e1" />
          </mesh>
          <mesh position={[-0.78, -0.18, 0.05]}>
            <planeGeometry args={[0.68, 0.08]} />
            <meshBasicMaterial color="#cbd5e1" transparent opacity={0.75} />
          </mesh>
          {/* Progress bar */}
          <mesh position={[-0.35, -0.48, 0.05]}>
            <planeGeometry args={[1.54, 0.09]} />
            <meshBasicMaterial color="#e2e8f0" />
          </mesh>
          <mesh position={[-0.72, -0.48, 0.052]}>
            <planeGeometry args={[0.8, 0.09]} />
            <meshBasicMaterial color="#06b6d4" />
          </mesh>
          {/* Play affordance */}
          <mesh position={[0.72, 0.06, 0.05]}>
            <circleGeometry args={[0.28, 32]} />
            <meshBasicMaterial color={accent} transparent opacity={0.16} />
          </mesh>
          <mesh position={[0.75, 0.06, 0.055]} rotation={[0, 0, -Math.PI / 2]}>
            <circleGeometry args={[0.11, 3]} />
            <meshBasicMaterial color={accent} />
          </mesh>
        </group>
      </Float>

      <GlowOrb position={[0, 1.42, -0.5]} radius={0.2} haloColor={accent} intensity={0.7} />

      <group ref={orbitRef}>
        {visibleSlots.map((slot, index) => {
          const icon = icons[index] ?? icons[icons.length - 1];
          return (
            <FloatingObject
              key={`${topic}-${icon.shape}-${index}`}
              shape={icon.shape}
              position={slot.position}
              rotation={slot.rotation}
              scale={slot.scale}
              color={icon.color}
              emissive={index === 0 ? accent : icon.emissive}
              metalness={index === 1 ? 0.6 : 0.25}
            />
          );
        })}
      </group>
    </group>
  );
}
