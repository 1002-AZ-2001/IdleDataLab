import { readFileSync, readdirSync } from 'node:fs';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { ARCHS, AUDIENCES, RESEARCH_FAMILIES, SLOT_DEFS } from '../src/content/hardware';
import { Icon, type IconName } from '../src/ui/common/Icon';
import { ICON_ART } from '../src/ui/common/iconArt';
import { LINES } from '../src/ui/common/iconLines';
import { contrast } from './contrast';

const PANEL = '#fffaf1';
const names = [...Object.keys(ICON_ART), ...Object.keys(LINES)];
const html = (name: string, size = 20) => renderToStaticMarkup(createElement(Icon, { name: name as IconName, size }));
const source = (dir: string): string =>
  readdirSync(dir, { withFileTypes: true }).map((f) => (f.isDirectory() ? source(`${dir}/${f.name}`) : readFileSync(`${dir}/${f.name}`, 'utf8'))).join('\n');

describe('icônes en couleur (lot 54)', () => {
  it('chaque icône citée par le contenu existe en couleur', () => {
    const cited = [...ARCHS, ...AUDIENCES, ...Object.values(SLOT_DEFS), ...RESEARCH_FAMILIES].map((x) => x.icon);
    expect(cited.filter((n) => !(n in ICON_ART))).toEqual([]);
  });

  it('chaque type de produit a son propre dessin, différent de ceux des composants', () => {
    const archs = ARCHS.map((a) => a.icon);
    expect(new Set(archs).size).toBe(archs.length);
    expect(Object.values(SLOT_DEFS).map((s) => s.icon).filter((n) => archs.includes(n))).toEqual([]);
  });

  it('seuls les signes de commande et d’état restent au trait, dans la couleur du texte', () => {
    expect(Object.keys(LINES).sort()).toEqual(['alert', 'check', 'down', 'forward', 'lock', 'mute', 'pause', 'pencil', 'play', 'sound', 'up']);
    for (const n of Object.keys(LINES)) expect(html(n)).toContain('stroke="currentColor"');
    for (const n of Object.keys(ICON_ART)) expect(html(n), n).not.toContain('currentColor');
  });

  it('la forme principale se détache du panneau (3:1)', () => {
    for (const [n, { main }] of Object.entries(ICON_ART)) {
      expect(contrast(main, PANEL), n).toBeGreaterThanOrEqual(3);
      expect(html(n), n).toContain(main);
    }
  });

  it('toutes sont décoratives, à la taille demandée, et servent quelque part', () => {
    const code = source('src').replace(/export const (ICON_ART|LINES)[\s\S]*?\n};?/g, '');
    for (const n of names) {
      expect(html(n, 14)).toMatch(/^<svg[^>]* width="14" height="14"[^>]* aria-hidden="true"/);
      expect(code, n).toMatch(new RegExp(`['"]${n}['"]`));
    }
  });
});
