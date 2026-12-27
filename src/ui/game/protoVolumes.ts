/**
 * Prototype posé sur l'établi (lot 10) : recette de volumes isométriques par architecture et
 * par forme, et teintes des faces selon la finition. Fonctions pures, sans React.
 *
 * Unités : x et y en cases, z en pixels de hauteur ; origine au centre du prototype, z = 0 sur
 * le plateau. La face avant est la face +y (face gauche de `Box`).
 */
import type { ArchId } from '../../content/hardware';

export type Tone = 'body' | 'dark' | 'screen' | 'keys' | 'paper';
export type Vol = { x: number; y: number; z: number; w: number; d: number; h: number; tone: Tone };

/** Emprise maximale d'un prototype : deux prototypes tiennent côte à côte sur l'établi. */
export const PROTO_LIMIT = { x: 0.34, y: 0.45, h: 60 } as const;

const B = (x: number, y: number, z: number, w: number, d: number, h: number, tone: Tone = 'body'): Vol => ({ x, y, z, w, d, h, tone });
/** Volume centré sur l'origine (décalable). */
const C = (w: number, d: number, h: number, z = 0, dy = 0, tone: Tone = 'body'): Vol => B(-w / 2, -d / 2 + dy, z, w, d, h, tone);

/** Ordinateur portable ouvert : base à plat, écran relevé à l'arrière. */
function laptop(w: number, d: number, base: number, lid: number, keys = true): Vol[] {
  const y0 = -d / 2 + 0.05;
  return [
    B(-w / 2, y0 - 0.03, base, w, 0.03, lid),
    B(-w / 2 + 0.03, y0, base + 3, w - 0.06, 0.01, lid - 6, 'screen'),
    B(-w / 2, y0, 0, w, d, base),
    ...(keys ? [B(-w / 2 + 0.04, y0 + 0.06, base, w - 0.08, d * 0.45, 1, 'keys')] : []),
  ];
}

/** Boîtier de charge ouvert (lot 63) : couvercle levé à l'arrière, voyant devant, deux écouteurs symétriques posés dedans. */
function earbuds(bud: Vol[]): Vol[] {
  return [
    C(0.56, 0.34, 12),
    C(0.5, 0.26, 1, 12, 0, 'dark'),
    C(0.56, 0.07, 26, 12, -0.205),
    B(-0.23, -0.17, 17, 0.46, 0.01, 17, 'dark'),
    B(-0.03, 0.17, 5, 0.06, 0.01, 3, 'screen'),
    ...bud.flatMap((v) => [v, { ...v, x: -v.x - v.w }]),
  ];
}

/** Téléphone debout, écran vers l'avant. */
function phone(w: number, d: number, h: number, inset: number, extra: Vol[] = []): Vol[] {
  return [C(w, d, h), B(-w / 2 + inset, d / 2, inset * 30, w - 2 * inset, 0.01, h - inset * 60, 'screen'), ...extra];
}

const RECIPES: Partial<Record<ArchId, Record<string, () => Vol[]>>> = {
  calc: {
    tour: () => [C(0.5, 0.6, 8), B(-0.18, -0.3, 8, 0.36, 0.14, 6, 'dark'), B(-0.2, -0.12, 8, 0.24, 0.06, 1, 'screen'), B(-0.2, -0.02, 8, 0.4, 0.28, 1, 'keys')],
    compact: () => [C(0.26, 0.4, 5), B(-0.09, -0.16, 5, 0.18, 0.1, 1, 'screen'), B(-0.09, -0.02, 5, 0.18, 0.18, 1, 'keys')],
    rack: () => [C(0.5, 0.5, 10), B(-0.2, -0.2, 10, 0.4, 0.1, 1, 'screen'), B(-0.2, -0.05, 10, 0.4, 0.25, 1, 'keys')],
    scientifique: () => [C(0.24, 0.44, 4), B(-0.08, -0.19, 4, 0.16, 0.08, 1, 'screen'), B(-0.08, -0.08, 4, 0.16, 0.26, 1, 'keys')],
    graphique: () => [C(0.28, 0.6, 5), B(-0.1, -0.26, 5, 0.2, 0.2, 1, 'screen'), B(-0.1, -0.02, 5, 0.2, 0.28, 1, 'keys')],
  },
  pc: {
    tour: () => [C(0.3, 0.6, 44), B(-0.1, 0.3, 30, 0.2, 0.02, 4, 'dark')],
    compact: () => [C(0.45, 0.45, 22), B(-0.1, 0.225, 12, 0.2, 0.02, 3, 'dark')],
    rack: () => [C(0.6, 0.6, 12), B(-0.2, -0.1, 12, 0.4, 0.2, 18), B(-0.17, 0.1, 15, 0.34, 0.02, 12, 'screen')],
    kit: () => [C(0.6, 0.5, 12), B(-0.25, 0.25, 4, 0.5, 0.02, 4, 'dark')],
    clavier: () => [C(0.5, 0.6, 8), B(-0.18, -0.28, 8, 0.36, 0.22, 22), B(-0.15, -0.06, 11, 0.3, 0.02, 16, 'screen'), B(-0.2, 0, 8, 0.4, 0.25, 1, 'keys')],
    toutenun: () => [B(-0.25, -0.3, 0, 0.5, 0.6, 10), B(-0.25, -0.3, 10, 0.5, 0.35, 24), B(-0.18, 0.05, 14, 0.36, 0.02, 16, 'screen'), B(-0.2, 0.08, 10, 0.4, 0.18, 1, 'keys')],
    tourpc: () => [C(0.26, 0.56, 52), B(-0.08, 0.28, 40, 0.16, 0.02, 8, 'dark')],
    mini: () => [C(0.32, 0.32, 8), B(-0.05, 0.16, 3, 0.1, 0.02, 2, 'dark')],
  },
  console: {
    tour: () => [C(0.5, 0.4, 10), B(-0.12, 0.24, 0, 0.24, 0.16, 3, 'dark')],
    compact: () => [C(0.36, 0.3, 8), B(-0.1, 0.2, 0, 0.2, 0.14, 3, 'dark')],
    rack: () => [C(0.4, 0.4, 56), B(-0.16, 0.2, 20, 0.32, 0.08, 3, 'dark'), B(-0.14, 0.2, 30, 0.28, 0.02, 16, 'screen')],
    cartouche: () => [C(0.5, 0.4, 10), B(-0.08, -0.06, 10, 0.16, 0.06, 8, 'dark'), B(0.1, 0.24, 0, 0.12, 0.12, 3, 'dark')],
    poche: () => [C(0.22, 0.36, 5), B(-0.08, -0.14, 5, 0.16, 0.14, 1, 'screen'), B(-0.08, 0.04, 5, 0.16, 0.1, 1, 'keys')],
    hybride: () => [B(-0.3, -0.13, 0, 0.08, 0.26, 3, 'keys'), C(0.44, 0.26, 3), B(0.22, -0.13, 0, 0.08, 0.26, 3, 'keys'), B(-0.18, -0.1, 3, 0.36, 0.2, 1, 'screen')],
  },
  server: {
    tour: () => [C(0.34, 0.6, 46), B(-0.12, 0.3, 8, 0.24, 0.02, 32, 'dark')],
    compact: () => [C(0.6, 0.5, 26), B(-0.25, 0.25, 14, 0.5, 0.02, 8, 'dark')],
    rack: () => [C(0.5, 0.6, 58), ...[8, 20, 32, 44].map((z) => B(-0.2, 0.3, z, 0.4, 0.02, 6, 'dark'))],
    lames: () => [C(0.5, 0.6, 40), ...[0, 1, 2, 3, 4].map((i) => B(-0.2 + i * 0.085, 0.3, 6, 0.06, 0.02, 28, 'dark'))],
  },
  supercalc: {
    tour: () => [C(0.5, 0.5, 58), B(-0.18, 0.25, 10, 0.36, 0.02, 40, 'dark')],
    compact: () => [C(0.66, 0.66, 10), B(-0.24, -0.24, 10, 0.48, 0.48, 36)],
    rack: () => [0, 1, 2].map((i) => B(-0.33 + i * 0.22, -0.2, 0, 0.2, 0.4, 50)),
    bain: () => [C(0.6, 0.6, 36), B(-0.26, -0.26, 36, 0.52, 0.52, 1, 'screen')],
    grappe: () => [0, 22].flatMap((z) => [-0.3, 0.02].map((x) => B(x, -0.25, z, 0.28, 0.5, 20))),
  },
  portable: {
    tour: () => laptop(0.62, 0.4, 3, 30),
    compact: () => [C(0.6, 0.4, 30), B(-0.08, -0.04, 30, 0.16, 0.08, 4, 'dark'), B(-0.25, 0.2, 12, 0.16, 0.02, 10, 'screen'), B(-0.25, 0.2, 2, 0.5, 0.03, 8, 'keys')],
    rack: () => [...laptop(0.56, 0.42, 6, 26, false), B(-0.3, 0.12, 0, 0.06, 0.06, 8, 'dark'), B(0.24, 0.12, 0, 0.06, 0.06, 8, 'dark')],
    clapet: () => laptop(0.5, 0.36, 4, 22, false),
    notebook: () => laptop(0.52, 0.34, 3, 24),
    netbook: () => laptop(0.36, 0.26, 3, 18),
    ultrafin: () => laptop(0.6, 0.38, 1.5, 28, false),
  },
  mobile: {
    tour: () => phone(0.3, 0.07, 46, 0.045),
    compact: () => phone(0.26, 0.07, 40, 0.04, [B(-0.02, 0.035, 2, 0.04, 0.01, 3, 'dark')]),
    rack: () => phone(0.32, 0.12, 42, 0.06),
    phablette: () => phone(0.34, 0.07, 50, 0.04),
    pliable: () => phone(0.56, 0.07, 42, 0.045, [B(-0.01, 0.045, 0, 0.02, 0.01, 42, 'dark')]),
  },
  // Lot 18
  handheld: {
    tour: () => phone(0.3, 0.08, 46, 0.04, [B(-0.1, 0.04, 8, 0.06, 0.01, 6, 'dark'), B(0.05, 0.04, 8, 0.05, 0.01, 6, 'keys')]),
    compact: () => phone(0.24, 0.08, 36, 0.035, [B(-0.08, 0.04, 6, 0.05, 0.01, 5, 'dark')]),
    rack: () => phone(0.34, 0.12, 46, 0.05, [B(-0.17, -0.06, 0, 0.34, 0.03, 10, 'dark')]),
    clapet: () => [C(0.34, 0.24, 4), B(-0.17, -0.12, 4, 0.34, 0.03, 24), B(-0.14, -0.1, 7, 0.28, 0.01, 18, 'screen'), B(-0.12, 0, 4, 0.24, 0.08, 1, 'keys')],
    double: () => [C(0.34, 0.26, 5), B(-0.17, -0.13, 5, 0.34, 0.03, 26), B(-0.14, -0.11, 8, 0.28, 0.01, 20, 'screen'), B(-0.1, -0.02, 5, 0.2, 0.12, 1, 'screen')],
  },
  camera: {
    tour: () => [C(0.36, 0.16, 28), C(0.14, 0.12, 14, 8, 0.12, 'dark'), C(0.12, 0.1, 8, 28, 0, 'dark')],
    compact: () => [C(0.32, 0.1, 22), C(0.1, 0.06, 10, 6, 0.07, 'dark')],
    rack: () => [C(0.36, 0.2, 30), C(0.16, 0.16, 16, 8, 0.14, 'dark'), B(-0.18, -0.1, 0, 0.06, 0.2, 30, 'dark')],
    etanche: () => [C(0.3, 0.14, 30), C(0.12, 0.06, 12, 8, 0.09, 'dark'), C(0.34, 0.16, 4, 12, 0, 'keys')],
    hybride: () => [C(0.34, 0.12, 24), C(0.14, 0.12, 14, 5, 0.1, 'dark')],
  },
  player: {
    tour: () => phone(0.2, 0.05, 36, 0.03, [B(-0.05, 0.025, 4, 0.1, 0.01, 10, 'keys')]),
    compact: () => phone(0.14, 0.05, 26, 0.025, [B(-0.04, 0.025, 3, 0.08, 0.01, 8, 'keys')]),
    rack: () => [...phone(0.16, 0.05, 30, 0.03), B(-0.3, -0.04, 8, 0.6, 0.02, 12, 'dark')],
    cle: () => [C(0.3, 0.1, 6), B(-0.2, -0.04, 1, 0.06, 0.08, 4, 'dark'), B(-0.05, -0.05, 6, 0.12, 0.08, 1, 'screen')],
    tactile: () => phone(0.2, 0.04, 40, 0.02),
  },
  tablet: {
    tour: () => [C(0.62, 0.5, 3), B(-0.28, -0.22, 3, 0.56, 0.44, 1, 'screen')],
    compact: () => [C(0.4, 0.5, 3), B(-0.17, -0.22, 3, 0.34, 0.44, 1, 'screen')],
    rack: () => [C(0.64, 0.54, 6, 0, 0, 'dark'), C(0.54, 0.44, 7), B(-0.24, -0.19, 7, 0.48, 0.38, 1, 'screen')],
    clavier: () => laptop(0.6, 0.42, 3, 30),
    stylet: () => [C(0.6, 0.48, 3), B(-0.27, -0.21, 3, 0.54, 0.42, 1, 'screen'), B(0.3, -0.2, 0, 0.02, 0.4, 2, 'dark')],
  },
  watch: {
    tour: () => [C(0.08, 0.5, 2, 0, 0, 'dark'), C(0.2, 0.2, 6), B(-0.08, -0.08, 6, 0.16, 0.16, 1, 'screen')],
    compact: () => [C(0.08, 0.5, 2, 0, 0, 'keys'), C(0.18, 0.2, 6), B(-0.07, -0.08, 6, 0.14, 0.16, 1, 'screen')],
    rack: () => [C(0.1, 0.5, 3, 0, 0, 'dark'), C(0.24, 0.24, 8), B(-0.1, -0.1, 8, 0.2, 0.2, 1, 'screen')],
    carre: () => [C(0.08, 0.5, 2, 0, 0, 'dark'), C(0.18, 0.22, 7), B(-0.07, -0.09, 7, 0.14, 0.18, 1, 'screen')],
    anneau: () => [C(0.12, 0.12, 10), C(0.06, 0.06, 10, 0, 0, 'dark')],
  },
  vr: {
    tour: () => [C(0.5, 0.26, 26), B(-0.22, 0.13, 4, 0.44, 0.01, 18, 'dark'), B(-0.02, -0.45, 20, 0.04, 0.32, 4, 'dark')],
    compact: () => [C(0.42, 0.2, 20), B(-0.18, 0.1, 3, 0.36, 0.01, 14, 'dark')],
    rack: () => [C(0.54, 0.3, 28), B(-0.24, 0.15, 4, 0.48, 0.01, 20, 'dark'), C(0.6, 0.06, 4, 0, -0.3, 'keys')],
    autonome: () => [C(0.5, 0.3, 24), B(-0.22, 0.15, 4, 0.44, 0.01, 16, 'screen'), B(-0.02, -0.45, 16, 0.04, 0.3, 4, 'dark')],
    lunettes: () => [C(0.5, 0.08, 12), B(-0.22, 0.04, 2, 0.18, 0.01, 8, 'screen'), B(0.04, 0.04, 2, 0.18, 0.01, 8, 'screen')],
  },
  earbuds: {
    tour: () => earbuds([B(0.1, -0.03, 13, 0.05, 0.06, 12), B(0.07, -0.05, 25, 0.12, 0.12, 9), B(0.1, 0.07, 27, 0.05, 0.01, 4, 'dark')]),
    compact: () => earbuds([B(0.05, -0.07, 13, 0.16, 0.16, 9), B(0.09, -0.03, 22, 0.08, 0.08, 2, 'keys')]),
    rack: () => earbuds([B(0.08, -0.05, 13, 0.12, 0.12, 9), B(0.11, -0.08, 22, 0.04, 0.03, 14, 'dark'), B(0.11, -0.08, 34, 0.04, 0.16, 3, 'dark')]),
    intra: () => earbuds([B(0.06, -0.06, 13, 0.14, 0.13, 10), B(0.1, 0.07, 15, 0.06, 0.06, 6, 'keys')]),
    ouverts: () => earbuds([B(0.05, -0.05, 13, 0.05, 0.1, 16), B(0.17, -0.05, 13, 0.05, 0.1, 16), B(0.05, -0.05, 29, 0.17, 0.1, 4)]),
  },
  // Lot 68 : une feuille blanche sort toujours du bac.
  printer: {
    tour: () => [C(0.56, 0.5, 28), B(-0.21, -0.12, 28, 0.42, 0.28, 1, 'dark'), B(-0.17, -0.1, 29, 0.34, 0.24, 2, 'paper'), B(-0.24, 0.25, 4, 0.48, 0.02, 7, 'dark')],
    compact: () => [B(-0.17, -0.17, 10, 0.34, 0.02, 30, 'paper'), C(0.52, 0.26, 16), B(-0.2, 0.13, 3, 0.4, 0.01, 5, 'dark'), B(-0.17, 0.14, 2, 0.34, 0.22, 1, 'paper')],
    rack: () => [C(0.6, 0.56, 46), ...[4, 16, 28].map((z) => B(-0.25, 0.28, z, 0.5, 0.02, 8, 'dark')), B(-0.22, -0.18, 46, 0.36, 0.3, 2, 'paper'), B(0.17, 0.02, 46, 0.11, 0.2, 5, 'screen')],
    multifonction: () => [C(0.6, 0.44, 20), C(0.54, 0.38, 3, 20, 0, 'dark'), C(0.6, 0.44, 7, 23), B(-0.2, 0.22, 4, 0.4, 0.01, 7, 'dark'), B(-0.17, 0.23, 4, 0.34, 0.2, 1, 'paper'), B(0.1, 0.22, 13, 0.16, 0.01, 5, 'screen')],
    reservoirs: () => [B(-0.17, -0.23, 12, 0.32, 0.02, 28, 'paper'), B(-0.31, -0.21, 0, 0.48, 0.4, 22), B(0.17, -0.21, 0, 0.14, 0.4, 17), ...[0, 1, 2].map((i) => B(0.19 + i * 0.035, 0.19, 3, 0.025, 0.01, 11, 'screen')), B(-0.22, 0.19, 3, 0.32, 0.01, 6, 'dark'), B(-0.2, 0.2, 3, 0.28, 0.2, 1, 'paper')],
  },
};

/** Boîtier générique (OS, formes cachées des anciennes versions) : tailles du prototype 0.18. */
function generic(arch: ArchId, shape: string): Vol[] {
  const [w, d, h] =
    arch === 'os'
      ? [0.5, 0.12, 30]
      : arch === 'calc'
        ? [0.3, 0.42, 6]
        : arch === 'portable'
          ? [0.6, 0.45, 5]
          : arch === 'mobile'
            ? [0.08, 0.22, 24]
            : shape === 'rack'
              ? [0.9, 0.55, 14]
              : shape === 'compact'
                ? [0.45, 0.45, 22]
                : [0.4, 0.7, 40];
  const cw = Math.min(w, PROTO_LIMIT.x * 2);
  const cd = Math.min(d, PROTO_LIMIT.y * 2);
  return [C(cw, cd, Math.min(h, PROTO_LIMIT.h))];
}

export function protoVolumes(arch: ArchId, shape: string): Vol[] {
  const r = RECIPES[arch]?.[shape];
  return r ? r() : generic(arch, shape);
}

const rgb = (hex: string): [number, number, number] => {
  const h = hex.replace('#', '');
  const n = parseInt(h.length === 3 ? h.replace(/./g, (c) => c + c) : h.slice(0, 6), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
const hexOf = ([r, g, b]: number[]) => '#' + [r, g, b].map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('');
const mix = (a: string, b: string, t: number) => {
  const x = rgb(a);
  const y = rgb(b);
  return hexOf(x.map((v, i) => v + (y[i] - v) * t));
};

/** Teintes des trois faces visibles d'un volume, selon sa couleur, sa finition et son rôle. */
export function faceColors(hex: string, finish: string, tone: Tone): { top: string; left: string; right: string; opacity: number } {
  if (tone === 'screen') return { top: '#1d2430', left: '#151a22', right: '#10141b', opacity: 1 };
  if (tone === 'dark') return { top: '#2b2a33', left: '#222128', right: '#1a191f', opacity: 1 };
  if (tone === 'paper') return { top: '#fffaf1', left: '#e8dfcd', right: '#d6cbb6', opacity: 1 };
  let base = hex;
  if (finish === 'carbone') base = mix(hex, '#222222', 0.5);
  else if (finish === 'bois') base = mix(hex, '#8a5a2b', 0.45);
  else if (finish === 'cuir') base = mix(hex, '#5a3a2a', 0.3);
  if (tone === 'keys') base = mix(base, '#000000', 0.35);
  const light = finish === 'verre' ? 0.45 : finish === 'alu' ? 0.35 : finish === 'metal' ? 0.2 : 0;
  return {
    top: light ? mix(base, '#ffffff', light) : base,
    left: finish === 'panneaux' ? mix(base, '#ffffff', 0.25) : mix(base, '#000000', 0.15),
    right: mix(base, '#000000', finish === 'grille' ? 0.45 : 0.3),
    opacity: finish === 'translucide' && tone === 'body' ? 0.6 : 1,
  };
}
