/** Logo d'entreprise plaqué dans la scène (lot 54) : le même dessin que dans les menus. */
import { useMemo } from 'react';
import { logoDataUrl } from '../../../common/logoArt';
import { useSvgTexture } from './useSvgTexture';

/** `svg` : dessin de 48 × 48 ; `size` en cases. */
export function LogoFace({ svg, size, position, turned = false }: { svg: string; size: number; position: [number, number, number]; turned?: boolean }) {
  const src = useMemo(() => logoDataUrl(svg), [svg]);
  const tex = useSvgTexture(src, 256, 256);
  if (!tex) return null;
  return (
    <mesh position={position} rotation-y={turned ? Math.PI / 2 : 0} scale={[size, size, 1]}>
      <planeGeometry />
      <meshBasicMaterial map={tex} transparent toneMapped={false} />
    </mesh>
  );
}
