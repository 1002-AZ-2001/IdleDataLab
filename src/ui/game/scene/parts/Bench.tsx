/** Établi en bois (les prototypes et le mégaphone s'y posent). */
import { C } from '../sceneModel';
import { Block } from './Block';

export function Bench({ x, y, empty, hover }: { x: number; y: number; empty: boolean; hover: boolean }) {
  return (
    <group>
      <Block x={x} y={y} z={30} w={1.6} d={1.1} h={4} color={hover ? '#e9b47c' : C.woodTop} />
      <Block x={x + 0.05} y={y + 0.95} w={0.1} d={0.1} h={30} color={C.woodSide} />
      <Block x={x + 1.45} y={y + 0.95} w={0.1} d={0.1} h={30} color={C.woodSide} />
      <Block x={x + 1.45} y={y + 0.05} w={0.1} d={0.1} h={30} color={C.woodSide} />
      <Block x={x + 0.05} y={y + 0.05} w={0.1} d={0.1} h={30} color={C.woodSide} />
      {empty && <Block x={x + 0.15} y={y + 0.15} z={34} w={0.35} d={0.25} h={6} color="#9aa1a9" />}
    </group>
  );
}
