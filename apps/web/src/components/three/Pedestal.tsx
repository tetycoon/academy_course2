interface PedestalProps {
  position?: [number, number, number];
  radius?: number;
  glowColor?: string;
  /** Strength of the ring of light under the object. */
  glowIntensity?: number;
}

/**
 * The circular plinth every showcase object stands on. Three stacked discs —
 * base, bevel, glow ring — keep the silhouette readable on a white page.
 */
export function Pedestal({
  position = [0, -1.35, 0],
  radius = 1.35,
  glowColor = '#2563eb',
  glowIntensity = 1,
}: PedestalProps) {
  return (
    <group position={position}>
      <mesh receiveShadow>
        <cylinderGeometry args={[radius, radius * 1.04, 0.16, 64]} />
        <meshStandardMaterial color="#f1f5f9" metalness={0.35} roughness={0.35} />
      </mesh>

      <mesh position={[0, 0.09, 0]}>
        <cylinderGeometry args={[radius * 0.92, radius * 0.92, 0.04, 64]} />
        <meshStandardMaterial color="#ffffff" metalness={0.55} roughness={0.2} />
      </mesh>

      {/* Glow ring */}
      <mesh position={[0, 0.12, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[radius * 0.94, radius * 1.12, 64]} />
        <meshBasicMaterial color={glowColor} transparent opacity={0.28 * glowIntensity} />
      </mesh>

      <mesh position={[0, 0.13, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[radius * 1.1, radius * 1.5, 64]} />
        <meshBasicMaterial color={glowColor} transparent opacity={0.1 * glowIntensity} />
      </mesh>

      {/* Soft contact shadow stand-in — cheaper than a real shadow pass */}
      <mesh position={[0, -0.09, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[radius * 1.3, 48]} />
        <meshBasicMaterial color="#94a3b8" transparent opacity={0.12} />
      </mesh>
    </group>
  );
}
