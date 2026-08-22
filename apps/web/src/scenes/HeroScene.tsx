import type { MutableRefObject } from 'react';
import { ThreeCanvas } from '@/components/three/ThreeCanvas';
import { LearningUniverse } from '@/components/three/LearningUniverse';

interface HeroSceneProps {
  progressRef?: MutableRefObject<number>;
}

/**
 * Home hero — heavy 3D. Lazily imported so three.js never lands in the
 * initial bundle and never blocks first contentful paint.
 */
export default function HeroScene({ progressRef }: HeroSceneProps) {
  return (
    <ThreeCanvas className="h-full w-full" cameraZ={7.2} fov={42}>
      <LearningUniverse progressRef={progressRef} />
    </ThreeCanvas>
  );
}
