import { useMemo, useRef, type MutableRefObject } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { RoundedBox } from '@react-three/drei';
import type { Group, Mesh } from 'three';
import { useReducedMotion } from '@/hooks/use-reduced-motion';

interface Avatar3DProps {
  /** Live 0 → 1 scroll progress; recedes the character as the page moves on. */
  progressRef?: MutableRefObject<number>;
}

/* Stylised palette — warm skin against the brand blues so the character reads
   as a person, not another UI object. */
const SKIN = '#f3d3b5';
const SKIN_SHADOW = '#e7bd9a';
const HAIR = '#2b3446';
const SHIRT = '#2563eb';
const SHIRT_DARK = '#1d4ed8';
const TROUSERS = '#334155';
const SHOE = '#1e293b';
const CAP = '#1e293b';
const TASSEL = '#f59e0b';

/**
 * "The Learner" — a procedural low-poly graduate.
 *
 * Built entirely from primitives (no GLB, no textures, nothing to download)
 * and hand-rigged in `useFrame`:
 *
 *   float      whole body bobs on a slow sine
 *   breathe    torso scales ~1.5% on a faster sine
 *   look       head and eyes track the pointer, clamped so it never snaps
 *   wave       right arm holds up and waves from the shoulder
 *   sway       left arm and both legs counter-swing gently
 *   blink      eyes squash shut on a randomised 2–6s cadence
 *   tassel     cap tassel trails the head with a lagged sine
 *
 * Every joint is a `group` whose origin sits at the anatomical pivot, so
 * rotating it behaves like a real joint rather than shearing the mesh.
 */
export function Avatar3D({ progressRef }: Avatar3DProps) {
  const rootRef = useRef<Group>(null);
  const bodyRef = useRef<Group>(null);
  const torsoRef = useRef<Group>(null);
  const headRef = useRef<Group>(null);
  const rightArmRef = useRef<Group>(null);
  const leftArmRef = useRef<Group>(null);
  const rightLegRef = useRef<Group>(null);
  const leftLegRef = useRef<Group>(null);
  const tasselRef = useRef<Group>(null);
  const leftEyeRef = useRef<Mesh>(null);
  const rightEyeRef = useRef<Mesh>(null);

  const reducedMotion = useReducedMotion();
  const { pointer } = useThree();

  /* Blink scheduling. Kept in a ref so it survives frames without re-rendering. */
  const blink = useRef({ next: 2.5, until: 0 });

  const eyeGeometryArgs = useMemo(() => [0.062, 16, 16] as const, []);

  useFrame(({ clock }) => {
    const root = rootRef.current;
    const body = bodyRef.current;
    if (!root || !body) return;

    // --- Scroll recession (driven by the user, so it runs even in reduced motion)
    const recede = progressRef?.current ?? 0;
    root.position.z = -recede * 1.8;
    root.position.y = recede * 0.5;
    root.scale.setScalar(1 - recede * 0.18);

    if (reducedMotion) {
      // Neutral, readable pose: arm down, facing forward.
      if (rightArmRef.current) rightArmRef.current.rotation.z = 0.22;
      if (leftArmRef.current) leftArmRef.current.rotation.z = -0.22;
      return;
    }

    const t = clock.elapsedTime;

    // --- Float + idle weight shift
    body.position.y = Math.sin(t * 1.1) * 0.045;
    body.rotation.y = Math.sin(t * 0.45) * 0.08;
    body.rotation.z = Math.sin(t * 0.9) * 0.012;

    // --- Breathing
    if (torsoRef.current) {
      torsoRef.current.scale.y = 1 + Math.sin(t * 2.1) * 0.015;
      torsoRef.current.scale.x = 1 + Math.sin(t * 2.1) * 0.008;
    }

    // --- Head look-at, clamped and eased so it never whips around
    if (headRef.current) {
      const targetY = pointer.x * 0.45 + Math.sin(t * 0.5) * 0.05;
      const targetX = -pointer.y * 0.28 + Math.sin(t * 0.7) * 0.03;
      headRef.current.rotation.y += (targetY - headRef.current.rotation.y) * 0.08;
      headRef.current.rotation.x += (targetX - headRef.current.rotation.x) * 0.08;
      headRef.current.rotation.z = Math.sin(t * 0.8) * 0.03;
    }

    // --- Wave: arm held up, forearm swinging from the shoulder
    if (rightArmRef.current) {
      rightArmRef.current.rotation.z = -2.05 + Math.sin(t * 4.2) * 0.34;
      rightArmRef.current.rotation.x = Math.sin(t * 4.2 + 0.6) * 0.12;
    }

    // --- Counter-sway
    if (leftArmRef.current) {
      leftArmRef.current.rotation.z = -0.2 + Math.sin(t * 1.1 + 1) * 0.09;
    }
    if (rightLegRef.current) {
      rightLegRef.current.rotation.x = Math.sin(t * 1.1) * 0.05;
    }
    if (leftLegRef.current) {
      leftLegRef.current.rotation.x = -Math.sin(t * 1.1) * 0.05;
    }

    // --- Tassel trails the head
    if (tasselRef.current) {
      tasselRef.current.rotation.z = Math.sin(t * 1.7) * 0.28;
      tasselRef.current.rotation.x = Math.sin(t * 1.7 + 0.8) * 0.16;
    }

    // --- Blink
    const state = blink.current;
    if (t > state.next) {
      state.until = t + 0.11;
      state.next = t + 2.4 + Math.random() * 3.6;
    }
    const lidScale = t < state.until ? 0.12 : 1;
    if (leftEyeRef.current) leftEyeRef.current.scale.y = lidScale;
    if (rightEyeRef.current) rightEyeRef.current.scale.y = lidScale;
  });

  return (
    <group ref={rootRef} position={[0, -0.15, 0]}>
      <group ref={bodyRef}>
        {/* ================= Head ================= */}
        <group ref={headRef} position={[0, 1.16, 0]}>
          <mesh>
            <sphereGeometry args={[0.42, 32, 32]} />
            <meshStandardMaterial color={SKIN} roughness={0.62} metalness={0.02} />
          </mesh>

          {/* Ears */}
          <mesh position={[-0.41, -0.02, 0]}>
            <sphereGeometry args={[0.09, 14, 14]} />
            <meshStandardMaterial color={SKIN_SHADOW} roughness={0.65} />
          </mesh>
          <mesh position={[0.41, -0.02, 0]}>
            <sphereGeometry args={[0.09, 14, 14]} />
            <meshStandardMaterial color={SKIN_SHADOW} roughness={0.65} />
          </mesh>

          {/* Hair — a dome capping the upper skull */}
          <mesh position={[0, 0.04, -0.02]}>
            <sphereGeometry args={[0.435, 32, 24, 0, Math.PI * 2, 0, Math.PI * 0.55]} />
            <meshStandardMaterial color={HAIR} roughness={0.75} metalness={0.05} />
          </mesh>

          {/* Eyes */}
          <mesh ref={leftEyeRef} position={[-0.145, 0.03, 0.375]}>
            <sphereGeometry args={eyeGeometryArgs} />
            <meshStandardMaterial color="#1a2233" roughness={0.25} />
          </mesh>
          <mesh ref={rightEyeRef} position={[0.145, 0.03, 0.375]}>
            <sphereGeometry args={eyeGeometryArgs} />
            <meshStandardMaterial color="#1a2233" roughness={0.25} />
          </mesh>

          {/* Brows */}
          <mesh position={[-0.145, 0.14, 0.375]} rotation={[0, 0, 0.12]}>
            <boxGeometry args={[0.13, 0.022, 0.02]} />
            <meshStandardMaterial color={HAIR} roughness={0.8} />
          </mesh>
          <mesh position={[0.145, 0.14, 0.375]} rotation={[0, 0, -0.12]}>
            <boxGeometry args={[0.13, 0.022, 0.02]} />
            <meshStandardMaterial color={HAIR} roughness={0.8} />
          </mesh>

          {/* Smile — a half torus, flipped so the curve opens upward */}
          <mesh position={[0, -0.12, 0.365]} rotation={[0, 0, Math.PI]}>
            <torusGeometry args={[0.1, 0.019, 10, 24, Math.PI]} />
            <meshStandardMaterial color="#c2725e" roughness={0.5} />
          </mesh>

          {/* ---- Graduation cap ---- */}
          <group position={[0, 0.33, 0]}>
            <mesh>
              <cylinderGeometry args={[0.31, 0.33, 0.14, 28]} />
              <meshStandardMaterial color={CAP} roughness={0.6} metalness={0.08} />
            </mesh>
            <RoundedBox args={[0.86, 0.035, 0.86]} radius={0.016} smoothness={2} position={[0, 0.1, 0]}>
              <meshStandardMaterial color={CAP} roughness={0.55} metalness={0.1} />
            </RoundedBox>
            <mesh position={[0, 0.13, 0]}>
              <sphereGeometry args={[0.035, 12, 12]} />
              <meshStandardMaterial color={TASSEL} roughness={0.35} metalness={0.35} />
            </mesh>

            {/* Tassel: cord + knot, pivoting from the button */}
            <group ref={tasselRef} position={[0, 0.12, 0]}>
              <mesh position={[0.2, -0.06, 0.2]} rotation={[0, -Math.PI / 4, -1.15]}>
                <cylinderGeometry args={[0.012, 0.012, 0.42, 8]} />
                <meshStandardMaterial color={TASSEL} roughness={0.45} metalness={0.25} />
              </mesh>
              <mesh position={[0.37, -0.2, 0.37]}>
                <coneGeometry args={[0.05, 0.16, 12]} />
                <meshStandardMaterial color={TASSEL} roughness={0.45} metalness={0.25} />
              </mesh>
            </group>
          </group>
        </group>

        {/* ================= Neck ================= */}
        <mesh position={[0, 0.82, 0]}>
          <cylinderGeometry args={[0.12, 0.14, 0.16, 16]} />
          <meshStandardMaterial color={SKIN_SHADOW} roughness={0.65} />
        </mesh>

        {/* ================= Torso ================= */}
        <group ref={torsoRef} position={[0, 0.42, 0]}>
          <RoundedBox args={[0.68, 0.82, 0.42]} radius={0.18} smoothness={4}>
            <meshStandardMaterial color={SHIRT} roughness={0.55} metalness={0.05} />
          </RoundedBox>

          {/* Collar */}
          <mesh position={[0, 0.36, 0.16]} rotation={[0.25, 0, 0]}>
            <boxGeometry args={[0.3, 0.12, 0.06]} />
            <meshStandardMaterial color="#ffffff" roughness={0.6} />
          </mesh>

          {/* Placket + a hint of a graduation stole */}
          <mesh position={[0, -0.02, 0.212]}>
            <boxGeometry args={[0.05, 0.62, 0.01]} />
            <meshStandardMaterial color={SHIRT_DARK} roughness={0.6} />
          </mesh>
          <mesh position={[-0.19, 0.06, 0.215]} rotation={[0, 0, 0.16]}>
            <boxGeometry args={[0.12, 0.7, 0.012]} />
            <meshStandardMaterial color="#7c3aed" roughness={0.5} metalness={0.1} />
          </mesh>
          <mesh position={[0.19, 0.06, 0.215]} rotation={[0, 0, -0.16]}>
            <boxGeometry args={[0.12, 0.7, 0.012]} />
            <meshStandardMaterial color="#7c3aed" roughness={0.5} metalness={0.1} />
          </mesh>
        </group>

        {/* ================= Arms =================
            Pivot groups sit at the shoulder so rotation reads as a joint. */}
        <group ref={rightArmRef} position={[0.4, 0.72, 0]}>
          <mesh position={[0, -0.3, 0]}>
            <capsuleGeometry args={[0.098, 0.42, 6, 14]} />
            <meshStandardMaterial color={SHIRT} roughness={0.55} />
          </mesh>
          <mesh position={[0, -0.62, 0]}>
            <sphereGeometry args={[0.115, 18, 18]} />
            <meshStandardMaterial color={SKIN} roughness={0.62} />
          </mesh>
        </group>

        <group ref={leftArmRef} position={[-0.4, 0.72, 0]}>
          <mesh position={[0, -0.3, 0]}>
            <capsuleGeometry args={[0.098, 0.42, 6, 14]} />
            <meshStandardMaterial color={SHIRT} roughness={0.55} />
          </mesh>
          <mesh position={[0, -0.62, 0]}>
            <sphereGeometry args={[0.115, 18, 18]} />
            <meshStandardMaterial color={SKIN} roughness={0.62} />
          </mesh>
        </group>

        {/* ================= Legs ================= */}
        <group ref={rightLegRef} position={[0.17, 0.02, 0]}>
          <mesh position={[0, -0.32, 0]}>
            <capsuleGeometry args={[0.125, 0.44, 6, 14]} />
            <meshStandardMaterial color={TROUSERS} roughness={0.7} />
          </mesh>
          <RoundedBox
            args={[0.26, 0.14, 0.38]}
            radius={0.06}
            smoothness={3}
            position={[0, -0.64, 0.07]}
          >
            <meshStandardMaterial color={SHOE} roughness={0.5} metalness={0.12} />
          </RoundedBox>
        </group>

        <group ref={leftLegRef} position={[-0.17, 0.02, 0]}>
          <mesh position={[0, -0.32, 0]}>
            <capsuleGeometry args={[0.125, 0.44, 6, 14]} />
            <meshStandardMaterial color={TROUSERS} roughness={0.7} />
          </mesh>
          <RoundedBox
            args={[0.26, 0.14, 0.38]}
            radius={0.06}
            smoothness={3}
            position={[0, -0.64, 0.07]}
          >
            <meshStandardMaterial color={SHOE} roughness={0.5} metalness={0.12} />
          </RoundedBox>
        </group>
      </group>
    </group>
  );
}
