/** Enseigne de l'entreprise (lots 54 et 60) : logo et nom, posés sur le mur du fond de l'étage ouvert. */
import { useEffect, useMemo } from 'react';
import { CanvasTexture, SRGBColorSpace } from 'three';
import { companyLogoSvg } from '../../../common/logoArt';
import { PX } from '../iso3d';
import type { Layout, SceneSign } from '../sceneModel';
import { Block } from './Block';
import { LogoFace } from './LogoFace';

/** Hauteur en pixels du modèle ; logo, marge et taille du texte en cases. */
export const SIGN = { h: 42, logo: 0.54, pad: 0.1, font: 0.4 };

/** Agrandissement de l'enseigne dans les grands lieux, vus de plus loin, et largeur permise avant agrandissement. */
export function signRoom(L: Layout): { scale: number; max: number } {
  return L.line ? { scale: 1.6, max: (L.w - 4) / 1.6 } : { scale: 1, max: L.w - 1 };
}

/** Largeur du panneau et taille du texte ; `text` : largeur du nom pour une taille de 1. */
export function signLayout(text: number, max: number): { w: number; font: number } {
  const fixed = SIGN.logo + SIGN.pad * 4;
  const font = Math.min(SIGN.font, (max - fixed) / text);
  return { w: Math.min(max, fixed + text * font), font };
}

const FONT_PX = 80;
const LINE = 1.4;

/** Nom en blanc sur fond transparent ; `text` : sa largeur pour une taille de 1. */
function nameTexture(name: string): { map: CanvasTexture; text: number } {
  const c = document.createElement('canvas');
  const g = c.getContext('2d')!;
  const font = `700 ${FONT_PX}px Inter, sans-serif`;
  g.font = font;
  c.width = Math.max(1, Math.ceil(g.measureText(name).width));
  c.height = FONT_PX * LINE;
  // Changer la taille du canvas remet ses réglages à zéro.
  g.font = font;
  g.fillStyle = '#ffffff';
  g.textBaseline = 'middle';
  g.fillText(name, 0, c.height / 2);
  const map = new CanvasTexture(c);
  map.colorSpace = SRGBColorSpace;
  return { map, text: c.width / FONT_PX };
}

/** `on` : place du milieu du mur et sa largeur, quand l'enseigne est au-dessus d'un étage ; sinon le mur des bureaux. */
export function Sign({ L, sign, on }: { L: Layout; sign: SceneSign; on?: { x: number; y: number; h: number; w: number } }) {
  const { name } = sign;
  const { map, text } = useMemo(() => nameTexture(name), [name]);
  useEffect(() => () => map.dispose(), [map]);
  const svg = companyLogoSvg(sign.logo, name);
  const { scale, max } = signRoom(on ? { ...L, w: on.w, line: true } : L);
  const { w, font } = signLayout(text, max);
  const y = (SIGN.h / 2) * PX;
  return (
    <group position={on ? [on.x, (on.h + 4) * PX, on.y - 0.12] : [L.w / 2, (L.h + 4) * PX, -0.12]} scale={scale}>
      <Block x={-w / 2} y={-0.05} w={w} d={0.1} h={SIGN.h} color="#2b2a33" />
      <LogoFace svg={svg} size={SIGN.logo} position={[-w / 2 + SIGN.pad + SIGN.logo / 2, y, 0.06]} />
      <mesh position={[-w / 2 + SIGN.pad * 2 + SIGN.logo + (text * font) / 2, y, 0.06]} scale={[text * font, LINE * font, 1]}>
        <planeGeometry />
        <meshBasicMaterial map={map} transparent toneMapped={false} />
      </mesh>
    </group>
  );
}
