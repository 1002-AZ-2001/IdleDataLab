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
