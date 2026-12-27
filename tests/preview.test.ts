import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { styleOf } from '../src/content/hardware';
import { Preview, PreviewArt } from '../src/ui/game/Preview';

type R = { x: number; y: number; w: number; h: number };
const rects = (svg: string, pick: (attrs: string) => boolean): R[] =>
  [...svg.matchAll(/<rect ([^>]*)\/?>/g)]
    .map((m) => m[1])
    .filter(pick)
    .map((a) => {
      const n = (k: string) => Number(new RegExp(`(?:^| )${k}="([^"]+)"`).exec(a)?.[1] ?? NaN);
      return { x: n('x'), y: n('y'), w: n('width'), h: n('height') };
    });
const inside = (a: R, b: R) => a.x >= b.x && a.y >= b.y && a.x + a.w <= b.x + b.w && a.y + a.h <= b.y + b.h;

describe('lot 9 : aperçu', () => {
  it('le clavier rétroéclairé éclaire le clavier de chaque portable, sans sortir du cadre', () => {
    for (const shape of styleOf('portable').shapes.filter((o) => !o.hidden)) {
      const svg = renderToStaticMarkup(
        createElement(Preview, { arch: 'portable', style: { shape: shape.id, finish: 'plastique', color: 'gris', detail: 'retro' } as never }),
      );
      const glow = rects(svg, (a) => a.includes('fill="#a8f2ff"') && a.includes('opacity="0.45"'));
      const bodies = rects(svg, (a) => a.includes('stroke="#00000055"'));
      expect(glow, shape.id).toHaveLength(1);
      expect(inside(glow[0], { x: 0, y: 0, w: 160, h: 120 }), `${shape.id} dans le cadre`).toBe(true);
      expect(bodies.some((b) => inside(glow[0], b)), `${shape.id} sur le boîtier`).toBe(true);
    }
  });
});

describe('lot 10 : dessin réutilisable', () => {
  it('PreviewArt rend un groupe pour chaque architecture, OS compris', () => {
    for (const arch of ['calc', 'os', 'mobile'] as const) {
      const svg = renderToStaticMarkup(createElement(PreviewArt, { arch, style: { shape: 'compact', finish: 'plastique', color: 'gris', detail: 'aucun' } as never }));
      expect(svg.startsWith('<g'), arch).toBe(true);
      expect(svg).toContain('<rect');
    }
  });
});

describe('lot 18 : aperçus des nouveaux produits', () => {
  const NEW = ['handheld', 'camera', 'player', 'tablet', 'watch', 'vr', 'earbuds', 'printer'] as const;
  const svg = (arch: (typeof NEW)[number], shape: string) =>
    renderToStaticMarkup(createElement(PreviewArt, { arch, style: { shape, finish: 'plastique', color: 'gris', detail: 'aucun' } as never }));

  it('chaque forme des nouveaux produits a son propre dessin', async () => {
    const { styleOf } = await import('../src/content/hardware');
    for (const a of NEW) {
      const shapes = styleOf(a).shapes.filter((o) => !o.hidden).map((o) => o.id);
      const fallback = svg(a, 'zzz');
      const all = shapes.map((sh) => svg(a, sh));
      for (const [i, s] of all.entries()) {
        expect(s, `${a}/${shapes[i]}`).toContain('<rect');
        expect(s, `${a}/${shapes[i]} différent du générique`).not.toBe(fallback);
      }
      expect(new Set(all).size, a).toBe(all.length);
    }
  });

  it('imprimante : chaque détail se voit sur chaque forme, et une feuille sort toujours (lot 68)', () => {
    const st = styleOf('printer');
    const draw = (shape: string, detail: string) => renderToStaticMarkup(createElement(PreviewArt, { arch: 'printer', style: { shape, finish: 'plastique', color: 'noir', detail } as never }));
    for (const sh of st.shapes.filter((o) => !o.hidden)) {
      const all = st.details.filter((o) => !o.hidden).map((o) => draw(sh.id, o.id));
      expect(new Set(all).size, sh.id).toBe(all.length);
      expect(all[0], sh.id).toContain('#fffaf1');
    }
  });

  it('écouteurs : chaque détail se voit sur chaque forme (lot 63)', () => {
    const st = styleOf('earbuds');
    const draw = (shape: string, detail: string) => renderToStaticMarkup(createElement(PreviewArt, { arch: 'earbuds', style: { shape, finish: 'plastique', color: 'noir', detail } as never }));
    for (const sh of st.shapes.filter((o) => !o.hidden)) {
      const all = st.details.filter((o) => !o.hidden).map((o) => draw(sh.id, o.id));
      expect(new Set(all).size, sh.id).toBe(all.length);
    }
    expect(draw('tour', 'bandes')).toContain('stroke="#d9822b"');
  });

  it('forme inconnue : repli générique, sans erreur', () => {
    for (const a of NEW) expect(svg(a, 'zzz')).toContain('<rect');
  });
});
