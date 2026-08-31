import type { MutableRefObject } from 'react';
import { ThreeCanvas } from '@/components/three/ThreeCanvas';
import { CourseShowcase } from '@/components/three/CourseShowcase';

interface CourseSceneProps {
  progressRef?: MutableRefObject<number>;
  accent?: string;
  topic?: string;
}

/** Course detail showcase — medium 3D, lazily imported. */
export default function CourseScene({ progressRef, accent, topic }: CourseSceneProps) {
  return (
    <ThreeCanvas className="h-full w-full" cameraZ={6.4} fov={42}>
      <CourseShowcase progressRef={progressRef} accent={accent} topic={topic} />
    </ThreeCanvas>
  );
}
