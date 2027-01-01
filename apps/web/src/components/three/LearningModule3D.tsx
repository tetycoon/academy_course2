import { useMemo, useRef, type MutableRefObject } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import type { Group } from 'three';
import { useReducedMotion } from '@/hooks/use-reduced-motion';
import { CYBERNETIC_ANCHORS, HERO_STATE_PROGRESS, easeOutCubic, localProgress } from './hero-transformation';

interface LearningModule3DProps {
  progressRef: MutableRefObject<number>;
  /** Real course/category titles — never fabricated (spec section 20). Capped at 3. */
  titles: string[];
}

/** Frame positions each module drifts in from — spread around the outer edges. */
const START_POSITIONS: Array<[number, number]> = [
  [0.1, 0.16],
  [0.9, 0.14],
  [0.1, 0.86],
];

/** Where modules travel to and "connect" — just past the temple, where the
 *  cybernetic layer is already concentrated (spec sections 19, 67). */
const CONNECTION_POINT = CYBERNETIC_ANCHORS.temple;

function frameToWorld(
  xFrac: number,
  yFrac: number,
  viewportWidth: number,
  viewportHeight: number,
  z: number,
): [number, number, number] {
  return [(xFrac - 0.5) * viewportWidth, (0.5 - yFrac) * viewportHeight, z];
}

function Module({
  title,
  index,
  progressRef,
}: {
  title: string;
  index: number;
  progressRef: MutableRefObject<number>;
}) {
  const groupRef = useRef<Group>(null);
  const reducedMotion = useReducedMotion();
  const { viewport } = useThree();

  const activateAt = HERO_STATE_PROGRESS.learn + index * 0.04;
  const lockAt = activateAt + 0.18;
  const fromFrac = START_POSITIONS[index % START_POSITIONS.length];

  const from = useMemo(
    () => frameToWorld(fromFrac[0], fromFrac[1], viewport.width, viewport.height, 0.6),
    [fromFrac, viewport.width, viewport.height],
  );
  const to = useMemo(
    () =>
      frameToWorld(
        CONNECTION_POINT.xFrac + 0.16,
        CONNECTION_POINT.yFrac - 0.06,
        viewport.width,
        viewport.height,
        0.35,
      ),
    [viewport.width, viewport.height],
  );

  useFrame(() => {
    const group = groupRef.current;
    if (!group) return;
    const progress = progressRef.current;
    const local = reducedMotion
      ? progress >= activateAt
        ? 1
        : 0
      : easeOutCubic(localProgress(progress, activateAt, lockAt));

    const bob = !reducedMotion && local > 0 ? Math.sin(performance.now() * 0.0009 + index) * 0.03 * local : 0;
    group.position.set(
      from[0] + (to[0] - from[0]) * local,
      from[1] + (to[1] - from[1]) * local + bob,
      from[2] + (to[2] - from[2]) * local,
    );
    group.scale.setScalar(local);
  });

  return (
    <group ref={groupRef} scale={0}>
      <Html center transform distanceFactor={6}>
        <div className="pointer-events-none select-none rounded-lg border border-cyan-300/60 bg-white/90 px-3 py-1.5 shadow-lift backdrop-blur">
          <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">Learning</p>
          <p className="max-w-[9rem] truncate text-xs font-bold text-slate-900">{title}</p>
        </div>
      </Html>
    </group>
  );
}

/**
 * Floating knowledge modules that travel toward the learner and "connect" as
 * the hero scrolls into the Learn/Build states (spec sections 19–21, 66–67).
 * Titles must come from real application data (`useFeaturedCourses` /
 * `useCategories`); pass an empty array while data is loading.
 */
export function LearningModule3D({ progressRef, titles }: LearningModule3DProps) {
  const capped = titles.slice(0, 3);

  return (
    <group>
      {capped.map((title, index) => (
        <Module key={title} title={title} index={index} progressRef={progressRef} />
      ))}
    </group>
  );
}
