import { useMemo, useRef, type MutableRefObject } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import type { LineBasicMaterial, LineSegments, Mesh, MeshBasicMaterial } from 'three';
import { useReducedMotion } from '@/hooks/use-reduced-motion';
import { easeOutCubic, localProgress, type FrameAnchor } from './hero-transformation';

interface SkillConnectionProps {
  progressRef: MutableRefObject<number>;
  from: FrameAnchor;
  to: FrameAnchor;
  activateAt: number;
  color?: string;
}

function frameToWorld(anchor: FrameAnchor, viewportWidth: number, viewportHeight: number): [number, number, number] {
  return [(anchor.xFrac - 0.5) * viewportWidth, (0.5 - anchor.yFrac) * viewportHeight, 0.2];
}

/**
 * A thin energy connection between two cybernetic anchors, with a small pulse
 * travelling along it — restrained per spec sections 24, 47, 48 (no thick
 * neon cables, no giant beams).
 */
export function SkillConnection({ progressRef, from, to, activateAt, color = '#06b6d4' }: SkillConnectionProps) {
  const lineRef = useRef<LineSegments>(null);
  const pulseRef = useRef<Mesh>(null);
  const reducedMotion = useReducedMotion();
  const { viewport } = useThree();

  const start = useMemo(
    () => frameToWorld(from, viewport.width, viewport.height),
    [from, viewport.width, viewport.height],
  );
  const end = useMemo(
    () => frameToWorld(to, viewport.width, viewport.height),
    [to, viewport.width, viewport.height],
  );
  const linePositions = useMemo(
    () => new Float32Array([...start, ...end]),
    [start, end],
  );

  useFrame(() => {
    const visible = easeOutCubic(localProgress(progressRef.current, activateAt, activateAt + 0.15));

    const lineMaterial = lineRef.current?.material as LineBasicMaterial | undefined;
    if (lineMaterial) lineMaterial.opacity = visible * 0.25;

    if (!pulseRef.current) return;
    if (visible <= 0.01 || reducedMotion) {
      pulseRef.current.visible = false;
      return;
    }
    pulseRef.current.visible = true;
    const t = (performance.now() * 0.00035) % 1;
    pulseRef.current.position.set(
      start[0] + (end[0] - start[0]) * t,
      start[1] + (end[1] - start[1]) * t,
      start[2] + (end[2] - start[2]) * t,
    );
    const pulseMaterial = pulseRef.current.material as MeshBasicMaterial;
    pulseMaterial.opacity = visible * (0.4 + 0.6 * Math.sin(t * Math.PI));
  });

  return (
    <group>
      <lineSegments ref={lineRef}>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[linePositions, 3]} />
        </bufferGeometry>
        <lineBasicMaterial color={color} transparent opacity={0} depthWrite={false} />
      </lineSegments>
      <mesh ref={pulseRef} visible={false}>
        <sphereGeometry args={[0.035, 10, 10]} />
        <meshBasicMaterial color={color} transparent opacity={0} />
      </mesh>
    </group>
  );
}
