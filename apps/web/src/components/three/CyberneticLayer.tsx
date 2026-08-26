import { useMemo, useRef, type MutableRefObject } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import type { Group, Mesh, MeshStandardMaterial } from 'three';
import { useReducedMotion } from '@/hooks/use-reduced-motion';
import { useDeviceCapabilities } from '@/hooks/use-device-capabilities';
import {
  CYBERNETIC_ANCHORS,
  STATE_FIVE_WINDOW,
  STATE_FOUR_WINDOW,
  easeOutCubic,
  localProgress,
  technologyRatio,
  type FrameAnchor,
} from './hero-transformation';

interface CyberneticLayerProps {
  progressRef: MutableRefObject<number>;
}

const BLUE = '#2563eb';
const CYAN = '#06b6d4';
const VIOLET = '#7c3aed';

/** Violet is a subtle accent, not an equal third color (spec sections 4, 27, 45). */
const COLOR_WEIGHT: Record<string, number> = {
  [BLUE]: 1,
  [CYAN]: 1,
  [VIOLET]: 0.5,
};

function frameToWorld(anchor: FrameAnchor, viewportWidth: number, viewportHeight: number): [number, number, number] {
  return [(anchor.xFrac - 0.5) * viewportWidth, (0.5 - anchor.yFrac) * viewportHeight, 0.15];
}

interface ClusterProps {
  anchor: FrameAnchor;
  progressRef: MutableRefObject<number>;
  colorIndex: number;
}

/**
 * One mechanical "plate" cluster — a brushed-metal plate, a precision
 * cylindrical component, and a small emissive strip. Approaches from off-frame,
 * aligns, locks into its anchor, then idles with a slow breathing bob (spec
 * sections 17, 27, 62). Fully hidden (opacity 0) until its activation window.
 *
 * A second, later "densify" pass (State 4 — a companion plate + a small
 * pulsing energy node) attaches to the same locked cluster once
 * `STATE_FOUR_WINDOW` opens, so the structure reads as expanding in place
 * rather than sprouting a new anchor.
 */
function TechCluster({ anchor, progressRef, colorIndex }: ClusterProps) {
  const groupRef = useRef<Group>(null);
  const plateRef = useRef<Mesh>(null);
  const coreRef = useRef<Mesh>(null);
  const stripRef = useRef<Mesh>(null);
  const extraPlateRef = useRef<Mesh>(null);
  const nodeRef = useRef<Mesh>(null);
  const reducedMotion = useReducedMotion();
  const { viewport } = useThree();
  const color = [BLUE, CYAN, VIOLET][colorIndex % 3];

  const target = useMemo(
    () => frameToWorld(anchor, viewport.width, viewport.height),
    [anchor, viewport.width, viewport.height],
  );
  // Approaches from well outside the frame, along the same side as its anchor,
  // so it reads as "floating in from outside" rather than a random spot.
  const origin = useMemo<[number, number, number]>(() => {
    const dx = target[0] >= 0 ? 1 : -1;
    return [target[0] + dx * (viewport.width * 0.7 + 1), target[1] + 0.6, target[2] - 1.4];
  }, [target, viewport.width]);

  useFrame(() => {
    const group = groupRef.current;
    if (!group) return;

    const progress = progressRef.current;
    const approach = reducedMotion
      ? progress >= anchor.activateAt
        ? 1
        : 0
      : easeOutCubic(localProgress(progress, anchor.activateAt, anchor.lockAt));
    const growth = Math.min(1, technologyRatio(progress) / 0.5);
    const opacity = approach * Math.max(0.15, growth);

    group.position.set(
      origin[0] + (target[0] - origin[0]) * approach,
      origin[1] + (target[1] - origin[1]) * approach,
      origin[2] + (target[2] - origin[2]) * approach,
    );
    group.rotation.y = (1 - approach) * 0.9;
    group.rotation.z = (1 - approach) * -0.35;
    group.scale.setScalar(0.6 + 0.5 * growth);

    if (!reducedMotion && approach > 0.98) {
      // State 5 — the cybernetic elements settle rather than keep drifting,
      // so the certificate reads as the calm focal point (never affects the
      // approved States 1–4 render since it only softens motion at ≥0.9).
      const settle = localProgress(progress, STATE_FIVE_WINDOW.start, STATE_FIVE_WINDOW.end);
      const bobAmplitude = 0.02 * (1 - settle * 0.7);
      group.position.y = target[1] + Math.sin(performance.now() * 0.0012 + colorIndex) * bobAmplitude;
    }

    for (const ref of [plateRef, coreRef]) {
      const material = ref.current?.material as MeshStandardMaterial | undefined;
      if (material) material.opacity = opacity;
    }
    const weight = COLOR_WEIGHT[color] ?? 1;
    if (stripRef.current) {
      const material = stripRef.current.material as MeshStandardMaterial;
      material.opacity = opacity * weight;
      material.emissiveIntensity = (0.4 + opacity * 0.9) * weight;
    }

    // State 4 "densify" pass — strictly gated past State 3's approved 0.7
    // ceiling, so it never alters the already-approved render below that.
    const densify = reducedMotion
      ? progress >= STATE_FOUR_WINDOW.start
        ? 1
        : 0
      : easeOutCubic(localProgress(progress, STATE_FOUR_WINDOW.start, STATE_FOUR_WINDOW.end));
    if (extraPlateRef.current) {
      const material = extraPlateRef.current.material as MeshStandardMaterial;
      material.opacity = densify * opacity;
      extraPlateRef.current.scale.setScalar(0.5 + 0.5 * densify);
    }
    if (nodeRef.current) {
      const pulse = reducedMotion ? 1 : 0.75 + Math.sin(performance.now() * 0.004 + colorIndex) * 0.25;
      const material = nodeRef.current.material as MeshStandardMaterial;
      material.opacity = densify * opacity * weight;
      material.emissiveIntensity = (0.6 + pulse * 0.6) * weight;
      nodeRef.current.scale.setScalar(0.4 + 0.6 * densify);
    }
  });

  return (
    <group ref={groupRef}>
      <mesh ref={plateRef} rotation={[0.2, 0.4, 0]}>
        <boxGeometry args={[0.22, 0.14, 0.02]} />
        <meshStandardMaterial color="#1e293b" metalness={0.75} roughness={0.35} transparent opacity={0} />
      </mesh>
      <mesh ref={coreRef} position={[0.05, -0.06, 0.02]} rotation={[0, 0.3, 0.1]}>
        <cylinderGeometry args={[0.03, 0.03, 0.16, 12]} />
        <meshStandardMaterial color="#64748b" metalness={0.85} roughness={0.25} transparent opacity={0} />
      </mesh>
      <mesh ref={stripRef} position={[-0.02, 0.05, 0.03]} rotation={[0, 0.2, 0]}>
        <boxGeometry args={[0.16, 0.014, 0.008]} />
        <meshStandardMaterial
          color={color}
          emissive={color}
          emissiveIntensity={0.6}
          transparent
          opacity={0}
        />
      </mesh>

      {/* State 4 density pass — a second plate and a small pulsing energy
          node, attached to the same cluster rather than a new anchor. */}
      <mesh ref={extraPlateRef} position={[0.11, -0.11, 0.045]} rotation={[0.35, -0.25, 0.15]} scale={0.5}>
        <boxGeometry args={[0.13, 0.09, 0.016]} />
        <meshStandardMaterial color="#334155" metalness={0.8} roughness={0.3} transparent opacity={0} />
      </mesh>
      <mesh ref={nodeRef} position={[-0.08, -0.09, 0.05]} scale={0.4}>
        <sphereGeometry args={[0.022, 12, 12]} />
        <meshStandardMaterial
          color={color}
          emissive={color}
          emissiveIntensity={0.6}
          transparent
          opacity={0}
          roughness={0.2}
        />
      </mesh>
    </group>
  );
}

/**
 * The cybernetic layer — mechanical clusters that progressively assemble
 * around the brain image's anchor points as the hero scrolls (spec sections
 * 11, 15, 22, 27). The brain image itself is a separate HTML image layer
 * (`BrainAnchor`); this layer only ever adds technology on top of it, never
 * touches the image.
 */
export function CyberneticLayer({ progressRef }: CyberneticLayerProps) {
  const { tier } = useDeviceCapabilities();
  const anchors = Object.values(CYBERNETIC_ANCHORS);
  // Medium tier keeps only the earliest, most essential anchors (spec section 53).
  const activeAnchors = tier === 'high' ? anchors : anchors.slice(0, 3);

  return (
    <group>
      {activeAnchors.map((anchor, index) => (
        <TechCluster key={index} anchor={anchor} progressRef={progressRef} colorIndex={index} />
      ))}
    </group>
  );
}
