/** Pavé low-poly placé comme une boîte de la scène 2D : coin (x, y), hauteur z, tailles w × d × h (h en pixels 2D). */
import { PX } from '../iso3d';

export function Block({ x, y, z = 0, w, d, h, color, emissive, intensity = 0, opacity = 1 }: { x: number; y: number; z?: number; w: number; d: number; h: number; color: string; emissive?: string; intensity?: number; opacity?: number }) {
  return (
    <mesh position={[x + w / 2, (z + h / 2) * PX, y + d / 2]} castShadow receiveShadow>
      <boxGeometry args={[w, Math.max(0.001, h * PX), d]} />
      <meshStandardMaterial color={color} flatShading roughness={0.85} emissive={emissive ?? '#000000'} emissiveIntensity={intensity} transparent={opacity < 1} opacity={opacity} />
    </mesh>
  );
}
