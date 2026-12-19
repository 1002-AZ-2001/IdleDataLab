/** Mur des produits : trois cadres sur le mur du fond droit (affiche texturée au lot 15, tâche 4). */
import type { ReactNode } from 'react';
import { PX } from '../iso3d';
import type { ScenePoster } from '../sceneModel';

export const POSTER_COLORS = ['#b0412d', '#2f5e9e', '#5f45a3'];

/** Position du cadre i : coin gauche x, bas z (pixels 2D), comme la scène 2D. */
export function posterSpot(i: number, line: boolean): { x: number; z: number } {
  return { x: (line ? 2.6 : 0.6) + i * 1.45, z: line ? 92 : 72 };
}

export function PosterWall({ posters, line, hover, face }: { posters: (ScenePoster | null)[]; line: boolean; hover: boolean; face?: (i: number, p: ScenePoster) => ReactNode }) {
  return (
    <group>
      {posters.map((p, i) => {
        const { x, z } = posterSpot(i, line);
        const cx = x + 0.65;
        const cy = (z + 35) * PX;
        return p ? (
          <group key={p.id} position={[cx, cy, 0.02]}>
            <mesh castShadow>
              <boxGeometry args={[1.3, 70 * PX, 0.04]} />
              <meshStandardMaterial color={POSTER_COLORS[i]} emissive={POSTER_COLORS[i]} emissiveIntensity={hover ? 0.35 : 0} flatShading />
            </mesh>
            <mesh position={[0, 0, 0.025]}>
              <planeGeometry args={[1.14, 60 * PX]} />
              <meshStandardMaterial color="#fdf6e3" />
            </mesh>
            {face?.(i, p)}
          </group>
        ) : (
          <mesh key={i} position={[cx, cy, 0.01]}>
            <planeGeometry args={[1.3, 70 * PX]} />
            <meshBasicMaterial color={hover ? '#ffdf72' : '#ffffff'} transparent opacity={hover ? .55 : .18} />
          </mesh>
        );
      })}
    </group>
  );
}
