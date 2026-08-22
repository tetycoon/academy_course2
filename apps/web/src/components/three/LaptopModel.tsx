import { RoundedBox } from '@react-three/drei';

interface LaptopModelProps {
  position?: [number, number, number];
  rotation?: [number, number, number];
  scale?: number;
  /** Accent used for the abstract interface glowing on the screen. */
  screenColor?: string;
}

/**
 * A low-poly silver laptop, built from rounded boxes — no GLB download,
 * no textures. The screen shows an abstract learning interface (a header bar,
 * a progress bar and three content rows) rather than readable text, so nothing
 * important is trapped inside the canvas.
 */
export function LaptopModel({
  position = [0, 0, 0],
  rotation = [0, 0, 0],
  scale = 1,
  screenColor = '#2563eb',
}: LaptopModelProps) {
  return (
    <group position={position} rotation={rotation} scale={scale}>
      {/* Base */}
      <RoundedBox args={[2.2, 0.09, 1.45]} radius={0.04} smoothness={3} position={[0, -0.42, 0.32]}>
        <meshStandardMaterial color="#e2e8f0" metalness={0.72} roughness={0.28} />
      </RoundedBox>

      {/* Keyboard inlay */}
      <RoundedBox
        args={[1.86, 0.02, 1.02]}
        radius={0.02}
        smoothness={2}
        position={[0, -0.36, 0.34]}
      >
        <meshStandardMaterial color="#cbd5e1" metalness={0.4} roughness={0.5} />
      </RoundedBox>

      {/* Trackpad */}
      <RoundedBox args={[0.6, 0.01, 0.34]} radius={0.02} smoothness={2} position={[0, -0.35, 0.83]}>
        <meshStandardMaterial color="#e2e8f0" metalness={0.3} roughness={0.4} />
      </RoundedBox>

      {/* Lid */}
      <group position={[0, -0.4, -0.4]} rotation={[-0.32, 0, 0]}>
        <RoundedBox args={[2.2, 1.42, 0.07]} radius={0.05} smoothness={3} position={[0, 0.7, 0]}>
          <meshStandardMaterial color="#e2e8f0" metalness={0.72} roughness={0.26} />
        </RoundedBox>

        {/* Screen */}
        <mesh position={[0, 0.7, 0.042]}>
          <planeGeometry args={[2, 1.22]} />
          <meshStandardMaterial
            color="#f8fafc"
            emissive="#e0e7ff"
            emissiveIntensity={0.55}
            roughness={0.25}
          />
        </mesh>

        {/* Abstract interface: header, progress, content rows */}
        <mesh position={[0, 1.18, 0.05]}>
          <planeGeometry args={[1.8, 0.14]} />
          <meshBasicMaterial color={screenColor} transparent opacity={0.85} />
        </mesh>
        <mesh position={[-0.34, 0.94, 0.05]}>
          <planeGeometry args={[1.12, 0.09]} />
          <meshBasicMaterial color="#7c3aed" transparent opacity={0.6} />
        </mesh>
        <mesh position={[-0.62, 0.72, 0.05]}>
          <planeGeometry args={[0.56, 0.07]} />
          <meshBasicMaterial color="#06b6d4" transparent opacity={0.6} />
        </mesh>
        <mesh position={[-0.5, 0.52, 0.05]}>
          <planeGeometry args={[0.8, 0.07]} />
          <meshBasicMaterial color="#cbd5e1" transparent opacity={0.8} />
        </mesh>
        <mesh position={[-0.6, 0.34, 0.05]}>
          <planeGeometry args={[0.6, 0.07]} />
          <meshBasicMaterial color="#cbd5e1" transparent opacity={0.65} />
        </mesh>
        <mesh position={[0.56, 0.5, 0.05]}>
          <planeGeometry args={[0.62, 0.42]} />
          <meshBasicMaterial color="#ec4899" transparent opacity={0.28} />
        </mesh>
      </group>
    </group>
  );
}
