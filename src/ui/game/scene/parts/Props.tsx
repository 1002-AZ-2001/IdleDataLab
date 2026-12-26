/** Décor d'époque (lot 19) : plantes, distributeur d'eau et affiche de la décennie. */
import { PX } from '../iso3d';
import { DECADE, plantSpots, type Layout, type SceneProps } from '../sceneModel';
import { Block } from './Block';

export function Props({ L, props }: { L: Layout; props: SceneProps }) {
  const [bg, fg] = DECADE[props.poster];
  const py = 3.6;
  return (
    <group>
      {/* affiche de la décennie, sur le mur gauche entre la fenêtre et la porte */}
      <Block x={0.01} y={py} z={70} w={0.03} d={0.9} h={60} color={bg} />
      <Block x={0.04} y={py + 0.2} z={90} w={0.01} d={0.5} h={24} color={fg} />
      {!L.modeled && plantSpots(L, props.plants).map(([x, y]) => (
        <group key={x}>
          <Block x={x} y={y} w={0.36} d={0.36} h={16} color="#b8864a" />
          <mesh position={[x + 0.18, 34 * PX, y + 0.18]} castShadow>
            <icosahedronGeometry args={[0.28, 0]} />
            <meshStandardMaterial color="#3aa676" flatShading />
          </mesh>
        </group>
      ))}
      {!L.modeled && props.water &&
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
