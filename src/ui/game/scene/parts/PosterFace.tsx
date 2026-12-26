/** Face d'une affiche : le SVG du produit (data URL) dessiné sur un canvas, puis appliqué en texture. */
import { useMemo } from 'react';
import { POSTER_H, POSTER_W, posterDataUrl } from '../posterTexture';
import { PX } from '../iso3d';
import { useSvgTexture } from './useSvgTexture';

/** `art` : dessin du produit déjà rendu par React (voir PosterArtSource dans Scene3D). */
export function PosterFace({ art, score }: { art: string | undefined; score: number }) {
  const src = useMemo(() => (art ? posterDataUrl(art, score) : undefined), [art, score]);
  const tex = useSvgTexture(src, POSTER_W * 2, POSTER_H * 2);
  if (!tex) return null;
  return (
    <mesh position={[0, 0, 0.03]}>
      <planeGeometry args={[1.14, 60 * PX]} />
      <meshBasicMaterial map={tex} toneMapped={false} />
    </mesh>
  );
}
