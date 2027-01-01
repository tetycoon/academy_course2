import { useMemo, useRef, type MutableRefObject } from 'react';
import { useFrame } from '@react-three/fiber';
import { IcosahedronGeometry, Vector3, type Group, type Mesh } from 'three';
import { useReducedMotion } from '@/hooks/use-reduced-motion';
import { useDeviceCapabilities } from '@/hooks/use-device-capabilities';
import { fbmNoise3d } from '@/lib/noise';

interface HemisphereSpec {
  /** Local X offset — negative for the left lobe, positive for the right. */
  offsetX: number;
  /** Local displacement seed so the two hemispheres fold differently, not as mirror clones. */
  seed: number;
}

const HEMISPHERES: HemisphereSpec[] = [
  { offsetX: -0.33, seed: 0 },
  { offsetX: 0.33, seed: 100 },
];

/** Organic tissue tone — a soft lavender-gray, not a skin tone. This is brain matter, not a face. */
const TISSUE_COLOR = '#c7c3d6';
const TISSUE_EMISSIVE = '#2563eb';
const STEM_COLOR = '#b3aec4';

/**
 * Deforms a sphere into a single folded (gyri/sulci) lobe.
 *
 * `offsetX` positions and skews the lobe so two of these read as left/right
 * hemispheres of one brain rather than two identical balls; the falloff near
 * each lobe's inner (midline-facing) edge is pulled in slightly so the pair
 * reads with a central longitudinal fissure between them once composed.
 */
function buildLobeGeometry(offsetX: number, seed: number, detail: number): IcosahedronGeometry {
  const geometry = new IcosahedronGeometry(0.72, detail);
  const position = geometry.attributes.position;
  const vertex = new Vector3();

  for (let i = 0; i < position.count; i += 1) {
    vertex.fromBufferAttribute(position, i);
    const direction = vertex.clone().normalize();

    // Folded-cortex look: layered noise, higher frequency than a single octave
    // would give so it reads as many small folds over one broad lobe shape.
    const fold = fbmNoise3d(
      direction.x * 3.1 + seed,
      direction.y * 3.1 + seed * 0.7,
      direction.z * 3.1 + seed * 1.3,
      4,
    );
    const displaced = 0.72 + fold * 0.052;

    // Midline groove: the inner-facing side of each lobe (toward x = 0, i.e.
    // opposite the lobe's own offset direction) is pulled inward, so the two
    // lobes visually separate into a fissure instead of merging into one ball.
    const towardMidline = offsetX >= 0 ? -direction.x : direction.x;
    const grooveFalloff = Math.max(0, towardMidline) ** 2;
    const radius = displaced * (1 - grooveFalloff * 0.22);

    vertex.copy(direction).multiplyScalar(radius);
    // Flatten the underside slightly (brains sit on a base, they aren't spherical
    // top-to-bottom) and lengthen front-to-back a touch.
    vertex.y *= vertex.y < 0 ? 0.72 : 0.92;
    vertex.z *= 1.12;
    vertex.x += offsetX;

    position.setXYZ(i, vertex.x, vertex.y, vertex.z);
  }

  geometry.computeVertexNormals();
  return geometry;
}

/** A small folded blob at the back-base of the brain — the single most recognizable landmark after the hemispheres themselves. */
function buildCerebellumGeometry(detail: number): IcosahedronGeometry {
  const geometry = new IcosahedronGeometry(0.3, detail);
  const position = geometry.attributes.position;
  const vertex = new Vector3();

  for (let i = 0; i < position.count; i += 1) {
    vertex.fromBufferAttribute(position, i);
    const direction = vertex.clone().normalize();
    const fold = fbmNoise3d(direction.x * 5 + 40, direction.y * 5, direction.z * 5, 3);
    const radius = 0.3 + fold * 0.026;
    vertex.copy(direction).multiplyScalar(radius);
    vertex.y *= 0.75;
    position.setXYZ(i, vertex.x, vertex.y, vertex.z);
  }

  geometry.computeVertexNormals();
  return geometry;
}

/**
 * State 1 — "Human Learner" reimagined as "Human Learning Mind": a clean,
 * mostly-organic brain, procedurally sculpted (no external asset — see the
 * project's brain-hero pivot notes). No cybernetic plating, no synapse
 * points, no circuit traces yet; only a very restrained brand-colored
 * emissive tint hints that this is a *premium learning* brain rather than a
 * plain anatomical model. Neural connections, course-module docking points
 * and mechanical integration are States 2–5 and are deliberately not built
 * here.
 *
 * Idle-only motion (slow rotation + a breathing scale pulse); this scene does
 * not yet drive any visual change from scroll progress beyond a faint
 * rotational drift, since nothing past State 1 has been reviewed.
 */
export function BrainCore({ progressRef }: { progressRef?: MutableRefObject<number> }) {
  const { tier } = useDeviceCapabilities();
  const reducedMotion = useReducedMotion();
  const groupRef = useRef<Group>(null);
  const lobeRefs = useRef<Mesh[]>([]);

  const detail = tier === 'high' ? 4 : 3;

  const lobeGeometries = useMemo(
    () => HEMISPHERES.map((hemisphere) => buildLobeGeometry(hemisphere.offsetX, hemisphere.seed, detail)),
    [detail],
  );
  const cerebellumGeometry = useMemo(() => buildCerebellumGeometry(Math.max(2, detail - 1)), [detail]);

  useFrame((state, delta) => {
    const group = groupRef.current;
    if (!group) return;

    const progress = progressRef?.current ?? 0;

    if (reducedMotion) {
      group.rotation.y = 0.15;
      group.scale.setScalar(1);
      return;
    }

    group.rotation.y += delta * 0.06;
    // A faint drift tied to scroll progress — present so the wiring exists for
    // later states, but subtle enough that State 1 alone never looks unfinished.
    group.rotation.y += progress * 0.02 * delta;

    const breathe = 1 + Math.sin(state.clock.elapsedTime * 0.55) * 0.012;
    group.scale.setScalar(breathe);
  });

  return (
    <group ref={groupRef} rotation={[0.05, 0.15, 0]}>
      {HEMISPHERES.map((hemisphere, index) => (
        <mesh
          key={hemisphere.offsetX}
          ref={(mesh) => {
            if (mesh) lobeRefs.current[index] = mesh;
          }}
          geometry={lobeGeometries[index]}
          castShadow={false}
          receiveShadow={false}
        >
          <meshPhysicalMaterial
            color={TISSUE_COLOR}
            roughness={0.72}
            metalness={0.04}
            clearcoat={0.18}
            clearcoatRoughness={0.45}
            emissive={TISSUE_EMISSIVE}
            emissiveIntensity={0.035}
          />
        </mesh>
      ))}

      <mesh geometry={cerebellumGeometry} position={[0, -0.42, -0.38]}>
        <meshPhysicalMaterial
          color={TISSUE_COLOR}
          roughness={0.74}
          metalness={0.04}
          clearcoat={0.16}
          clearcoatRoughness={0.5}
          emissive={TISSUE_EMISSIVE}
          emissiveIntensity={0.03}
        />
      </mesh>

      {/* Brainstem stub — a short tapered cylinder anticipating State 4's cybernetic pedestal attachment point. Geometry only, no mechanical detail yet. */}
      <mesh position={[0.02, -0.66, -0.08]} rotation={[0.12, 0, 0]}>
        <cylinderGeometry args={[0.1, 0.14, 0.28, 16]} />
        <meshPhysicalMaterial color={STEM_COLOR} roughness={0.68} metalness={0.06} clearcoat={0.12} />
      </mesh>
    </group>
  );
}
