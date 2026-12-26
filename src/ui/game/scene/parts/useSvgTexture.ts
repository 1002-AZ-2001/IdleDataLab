/** Texture tirée d'une image SVG en `data:` : dessinée sur un canvas, remplacée puis libérée quand elle change. */
import { useEffect, useState } from 'react';
import { useThree } from '@react-three/fiber';
import { CanvasTexture, SRGBColorSpace } from 'three';

export function useSvgTexture(src: string | undefined, width: number, height: number): CanvasTexture | null {
  const [tex, setTex] = useState<CanvasTexture | null>(null);
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => {
    if (!src) return;
    let alive = true;
    const img = new Image();
    img.onload = () => {
      if (!alive) return;
      const c = document.createElement('canvas');
      c.width = width;
      c.height = height;
      c.getContext('2d')!.drawImage(img, 0, 0, width, height);
      const t = new CanvasTexture(c);
      t.colorSpace = SRGBColorSpace;
      setTex(t);
      invalidate();
    };
    img.src = src;
    return () => {
      alive = false;
    };
  }, [src, width, height, invalidate]);
  useEffect(() => () => tex?.dispose(), [tex]);
  return tex;
}
