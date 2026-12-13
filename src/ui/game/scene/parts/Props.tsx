/** Décor d'époque (lot 19) : plantes, distributeur d'eau et affiche de la décennie. */
import { PX } from '../iso3d';
import type { Layout, SceneProps } from '../sceneModel';
import { Block } from './Block';

/** Couleurs de l'affiche murale par décennie (fond, motif). */
export const DECADE: Record<SceneProps['poster'], [string, string]> = {
  d70: ['#e07b39', '#f2c230'],
  d80: ['#d45a91', '#2f8fd0'],
  d90: ['#4f9d69', '#7a5bd1'],
  d00: ['#c9cdd2', '#2f6fb3'],
  d10: ['#fdf6e3', '#3aa676'],
};

/** Places des plantes : le long du bord avant, à gauche (loin du quai et de l'établi). */
export function plantSpots(L: Layout, n: number): [number, number][] {
  return Array.from({ length: n }, (_, i) => [1.2 + i * 0.8, L.d - 0.55]);
}

export function Props({ L, props }: { L: Layout; props: SceneProps }) {
  const [bg, fg] = DECADE[props.poster];
  const py = 3.6;
  return (
    <group>
      {/* affiche de la décennie, sur le mur gauche entre la fenêtre et la porte */}
      <Block x={0.01} y={py} z={70} w={0.03} d={0.9} h={60} color={bg} />
      <Block x={0.04} y={py + 0.2} z={90} w={0.01} d={0.5} h={24} color={fg} />
      {plantSpots(L, props.plants).map(([x, y]) => (
        <group key={x}>
          <Block x={x} y={y} w={0.36} d={0.36} h={16} color="#b8864a" />
          <mesh position={[x + 0.18, 34 * PX, y + 0.18]} castShadow>
            <icosahedronGeometry args={[0.28, 0]} />
            <meshStandardMaterial color="#3aa676" flatShading />
          </mesh>
        </group>
      ))}
      {props.water &&
        (() => {
          // Après les plantes, le long du bord avant.
          const [x, y] = plantSpots(L, props.plants + 1)[props.plants];
          return (
            <group>
              <Block x={x} y={y} w={0.36} d={0.36} h={52} color="#e9e4d8" />
              <Block x={x + 0.05} y={y + 0.05} z={52} w={0.26} d={0.26} h={26} color="#7fb2e5" opacity={0.7} />
            </group>
          );
        })()}
    </group>
  );
}
