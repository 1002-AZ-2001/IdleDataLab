/** Prototype posé sur l'établi : mêmes volumes et couleurs que la scène 2D (protoVolumes, faceColors). */
import { faceColors, protoVolumes } from '../../protoVolumes';
import { PX } from '../iso3d';
import type { SceneProto } from '../sceneModel';
import { Block } from './Block';
import { textTexture } from './labelTexture';

export function Prototype({ p, bx, by }: { p: SceneProto; bx: number; by: number }) {
  const vols = protoVolumes(p.arch, p.shape);
  const top = Math.max(...vols.map((v) => v.z + v.h));
  return (
    <group>
      {vols.map((v, i) => {
        const f = faceColors(p.hex, p.finish, v.tone);
        return <Block key={i} x={bx + v.x} y={by + v.y} z={34 + v.z} w={v.w} d={v.d} h={v.h} color={f.left} opacity={f.opacity} emissive={v.tone === 'screen' ? f.top : undefined} intensity={v.tone === 'screen' ? 0.4 : 0} />;
      })}
      {!p.styled && (
        <sprite position={[bx, (34 + top + 14) * PX, by]} scale={[0.8, 0.2, 1]}>
          <spriteMaterial map={textTexture('prototype')} transparent depthWrite={false} />
        </sprite>
      )}
    </group>
  );
}
