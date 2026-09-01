import { ThreeCanvas } from '@/components/three/ThreeCanvas';
import { Certificate3D } from '@/components/three/Certificate3D';

interface CertificateSceneProps {
  instant?: boolean;
  muted?: boolean;
}

/** Certificate reveal — heavy 3D moment, lazily imported. */
export default function CertificateScene({ instant, muted }: CertificateSceneProps) {
  return (
    <ThreeCanvas className="h-full w-full" cameraZ={6} fov={40}>
      <Certificate3D instant={instant} muted={muted} />
    </ThreeCanvas>
  );
}
