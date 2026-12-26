/** Affiche de la décennie (lot 19), sur le mur gauche entre la fenêtre et la porte. */
import { DECADE, type SceneProps } from '../sceneModel';
import { Block } from './Block';

export function DecadePoster({ poster }: { poster: SceneProps['poster'] }) {
  const [bg, fg] = DECADE[poster];
  return (
    <group>
      <Block x={0.01} y={3.6} z={70} w={0.03} d={0.9} h={60} color={bg} />
      <Block x={0.04} y={3.8} z={90} w={0.01} d={0.5} h={24} color={fg} />
    </group>
  );
}
