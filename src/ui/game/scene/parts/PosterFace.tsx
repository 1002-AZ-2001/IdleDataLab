/** Face d'une affiche : le SVG du produit (data URL) dessiné sur un canvas, puis appliqué en texture. */
import { useEffect, useState } from 'react';
import { useThree } from '@react-three/fiber';
import { CanvasTexture, SRGBColorSpace } from 'three';
import { POSTER_H, POSTER_W, posterDataUrl } from '../posterTexture';
import { PX } from '../iso3d';

/** `art` : dessin du produit déjà rendu par React (voir PosterArtSource dans Scene3D). */
export function PosterFace({ art, score }: { art: string | undefined; score: number }) {
  const [tex, setTex] = useState<CanvasTexture | null>(null);
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => {
    if (!art) return;
    let alive = true;
    const img = new Image();
    img.onload = () => {
      if (!alive) return;
      const c = document.createElement('canvas');
      c.width = POSTER_W * 2;
      c.height = POSTER_H * 2;
      c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
      const t = new CanvasTexture(c);
      t.colorSpace = SRGBColorSpace;
      setTex(t);
      invalidate();
    };
    img.src = posterDataUrl(art, score);
    return () => {
      alive = false;
    };
  }, [art, score, invalidate]);
  useEffect(() => () => tex?.dispose(), [tex]);
  if (!tex) return null;
  return (
    <mesh position={[0, 0, 0.03]}>
      <planeGeometry args={[1.14, 60 * PX]} />
      <meshBasicMaterial map={tex} toneMapped={false} />
    </mesh>
  );
}
