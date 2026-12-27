// @vitest-environment jsdom
import { createElement, type ComponentType } from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { afterEach, describe, expect, it } from 'vitest';
import { WEEKS_PER_YEAR } from '../src/content/hardware';
import { createGame, discountProduct, researchItems, retireProduct, startProduct, type GameState, type Product, type Result } from '../src/game/engine';
import { Office } from '../src/ui/game/Office';
import { Market } from '../src/ui/game/office/Market';
import { Research } from '../src/ui/game/office/Research';
import { Stats } from '../src/ui/game/office/Stats';
import type { GameSession } from '../src/ui/game/useGameSession';

afterEach(() => document.body.replaceChildren());

const clean = (x: string | null | undefined) => (x ?? '').replace(/\s+/g, ' ').trim();
const weekOf = (year: number) => (year - 1970) * WEEKS_PER_YEAR + 1;

/** Affiche un onglet avec une session minimale : chaque commande acceptée redessine l'onglet. */
function show<P extends object>(Tab: ComponentType<P>, start: GameState, props: Partial<P> = {}) {
  const host = document.body.appendChild(document.createElement('div'));
  const root = createRoot(host);
  let world = start;
  const draw = (next = world) => {
    world = next;
    const session = {
      world,
      run: (cmd: (s: GameState) => Result) => {
        const r = cmd(world);
        if (r.ok) draw(r.state);
        return r.ok;
      },
    } as unknown as GameSession;
    flushSync(() => root.render(createElement(Tab, { session, readOnly: false, ...props } as unknown as P)));
  };
  draw();
  const buttons = (label: string | RegExp) => [...host.querySelectorAll('button')].filter((b) => (typeof label === 'string' ? clean(b.textContent).startsWith(label) : label.test(clean(b.textContent))));
  const fold = (title: string) => [...host.querySelectorAll('details')].find((d) => clean(d.querySelector('summary')?.textContent).includes(title));
  const click = (b: HTMLElement) => flushSync(() => b.click());
  return { host, draw, buttons, fold, click, world: () => world, end: () => root.unmount() };
}

describe('Recherche', () => {
  const lab = (): GameState => {
    const g: GameState = { ...createGame(), week: weekOf(1990), rp: 100_000 };
    const cpu = researchItems(g).filter((x) => x.slot === 'cpu');
    const first = cpu.find((x) => x.state === 'ready')!;
    return { ...g, researched: [first.id] };
  };

  it('montre les recherches possibles d’abord, les autres dans un pli', () => {
    const s = lab();
    const cpu = researchItems(s).filter((x) => x.slot === 'cpu');
    const n = (state: string) => cpu.filter((x) => x.state === state).length;
    const v = show(Research, s);
    const fam = v.fold('Processeur')!;
    const others = fam.querySelector<HTMLDetailsElement>('.g-others')!;
    expect(fam.open).toBe(true);
    expect(others.open).toBe(false);
    const rows = [...fam.querySelectorAll('li')];
    expect(rows).toHaveLength(cpu.length);
    expect(rows.filter((r) => !others.contains(r)).every((r) => r.className.includes('is-ready'))).toBe(true);
    expect(rows.filter((r) => others.contains(r)).some((r) => r.className.includes('is-ready'))).toBe(false);
    const title = clean(others.querySelector('summary')!.textContent);
    expect(title).toContain(`${n('done') + n('locked')} autres : ${n('done')} acquise${n('done') > 1 ? 's' : ''}, ${n('locked')} à venir`);
    expect(v.host.textContent).not.toMatch(/\b0 (acquise|à venir)/);
    v.end();
  });

  it('ne garde que les étiquettes utiles', () => {
    const s = lab();
    const v = show(Research, s);
    const labels = () => [...v.host.querySelectorAll('.g-chip')].map((c) => clean(c.textContent));
    expect(labels()[0]).toMatch(/^À rechercher/);
    expect(labels()[1]).toBe('Tout');
    expect(labels().slice(2).every((x) => /\d+$/.test(x))).toBe(true);
    expect(labels().some((x) => x.startsWith('Processeur'))).toBe(true);
    v.end();
  });

  it('montre directement une famille sans recherche possible, sous « Tout »', () => {
    const v = show(Research, createGame());
    v.click(v.buttons('Tout')[0]);
    const families = [...v.host.querySelectorAll<HTMLDetailsElement>('details.g-tree')];
    const idle = families.filter((d) => !d.querySelector('li.is-ready'));
    expect(idle.length).toBeGreaterThan(0);
    for (const d of idle) expect(d.querySelector('.g-others')).toBeNull();
    v.end();
  });

  it('garde les plis ouverts après une recherche', () => {
    const v = show(Research, lab());
    v.click(v.buttons('Tout')[0]);
    const fam = v.fold('Processeur')!;
    fam.querySelector<HTMLDetailsElement>('.g-others')!.open = true;
    // Rechercher tout ce qui est possible dans la famille : elle reste ouverte.
    for (let i = 0; i < 40; i++) {
      const b = [...fam.querySelectorAll('button')].find((x) => clean(x.textContent).startsWith('Rechercher') && !x.disabled);
      if (!b) break;
      v.click(b);
      expect(v.host.contains(fam)).toBe(true);
      expect(fam.open).toBe(true);
      const others = fam.querySelector<HTMLDetailsElement>('.g-others');
      if (others) expect(others.open).toBe(true);
    }
    expect(v.world().researched.length).toBeGreaterThan(1);
    v.end();
  });

  it('replie la formation avec une équipe, et laisse le message visible sans équipe', () => {
    const none = show(Research, createGame());
    expect(none.fold('Formation')).toBeUndefined();
    expect(none.host.textContent).toContain('Recrute une équipe');
    none.end();
    const e = { id: 'e1', name: 'Ada', role: 'ingenieur' as const, tech: 10, design: 10, research: 0, trained: 0, salary: 100_000, hiredWeek: 1 };
    const v = show(Research, { ...lab(), staff: [e] });
    const f = v.fold('Formation')!;
    expect(f.open).toBe(false);
    expect(clean(f.querySelector('summary')!.textContent)).toContain('1 employé');
    f.open = true;
    v.click([...f.querySelectorAll('button')][0]);
    expect(v.world().staff[0].trained).toBe(1);
    expect(v.fold('Formation')!.open).toBe(true);
    v.end();
  });
});

describe('Statistiques', () => {
  const W = weekOf(1990);
  const ok = (r: Result): GameState => {
    if (!r.ok) throw new Error(r.error);
    return r.state;
  };
  const model = ok(startProduct(createGame(), 'calc', 'bureau', 'Modèle')).products[0];
  const product = (name: string, releaseWeek: number, changes: Partial<Product> = {}): Product => ({
    ...model, id: name, name, line: name, status: 'market', price: 'juste', score: 7.5, unitPrice: 10_000, unitCost: 4_000, releaseWeek,
    history: [{ week: releaseWeek, units: 500, revenue: 5_000_000, cost: 2_000_000, rivals: 0 }, { week: releaseWeek + 1, units: 362, revenue: 3_620_000, cost: 1_448_000, rivals: 0 }], ...changes,
  });
  const game = (products: Product[], changes: Partial<GameState> = {}): GameState => ({ ...createGame(), week: W, products, ...changes });
  const stats = (s: GameState) => show(Stats, s, { onNew: () => {}, onSuccessor: () => {} });
  const title = (d: HTMLDetailsElement | undefined) => clean(d?.querySelector('summary')?.textContent);
  const cards = (v: ReturnType<typeof stats>) => [...v.host.querySelectorAll<HTMLDetailsElement>('details.g-product-fold')];

  it('ouvre seulement le produit en vente le plus récent', () => {
    const v = stats(game([product('Atlas', W - 30, { status: 'retired' }), product('Orion', W - 9), product('Vega', W - 4), product('Zeta', W - 3, { status: 'retired' })]));
    expect(cards(v).filter((d) => d.open).map(title)).toEqual([expect.stringContaining('Vega')]);
    expect(cards(v)).toHaveLength(4);
    v.end();
    const one = stats(game([product('Atlas', W - 30, { status: 'retired' })]));
    expect(cards(one)[0].open).toBe(true);
    one.end();
  });

  it('imprimante : la fiche montre l’encre, les autres produits non (lot 68)', () => {
    const facts = (arch: 'printer' | 'calc') => {
      const v = stats(game([product('Atlas', W - 4, { arch, ink: 'normal', parts: ['cpu1', 'ram1', 'mb1', 'ps1', 'io1'] } as Partial<Product>)]));
      const rows = Object.fromEntries([...v.host.querySelectorAll('.g-mini div')].map((d) => [clean(d.querySelector('dt')?.textContent), clean(d.querySelector('dd')?.textContent)]));
      v.end();
      return rows;
    };
    const p = facts('printer');
    expect(p['Clients d’encre']).toMatch(/^8[0-6]\d$/);
    expect(p['Encre, dernière semaine']).toMatch(/€$/);
    expect(p['Encre depuis la sortie']).toMatch(/€$/);
    expect(Object.keys(facts('calc')).filter((k) => /encre/i.test(k))).toEqual([]);
  });

  it('l’encre a sa ligne dans l’origine des recettes et dans le bilan (lot 68)', () => {
    const v = stats(game([product('Atlas', W - 4, { arch: 'printer', ink: 'normal', parts: ['cpu1', 'ram1', 'mb1', 'ps1', 'io1'] } as Partial<Product>)], { ledger: [{ id: `encre:${W - 1}`, week: W - 1, amount: 12_300, kind: 'vente', label: 'Encre' }] }));
    expect(clean([...v.host.querySelectorAll('.g-income div')].find((d) => d.querySelector('dt')?.textContent === 'Encre')?.textContent)).toContain('100 %');
    flushSync(() => [...v.host.querySelectorAll('button')].find((b) => b.textContent?.includes('Bilan des ventes'))!.click());
    expect([...document.querySelectorAll('.g-sales-totals th')].map((x) => x.textContent)).toContain('Encre');
    v.end();
  });

  it('dit l’essentiel dans le titre, alertes comprises', () => {
    const v = stats(game([product('Vieux', W - 40, { status: 'retired' }), product('Honte', W - 9, { flaw: 'scandal' }), product('Rappel', W - 8, { flaw: 'recalled' }), product('Vega', W - 4)]));
    expect(title(v.fold('Honte'))).toMatch(/Honte.*Scandale.*7[.,]5\/10.*362\/sem.*\+51 720 €/);
    expect(title(v.fold('Rappel'))).toContain('Rappelé');
    expect(title(v.fold('Vieux'))).toContain('terminé');
    expect(title(v.fold('Vieux'))).not.toContain('/sem');
    v.end();
  });

  it('solder ou retirer ne change pas les plis', () => {
    const v = stats(game([product('Atlas', W - 12), product('Orion', W - 9), product('Vega', W - 4)]));
    v.fold('Orion')!.open = true;
    const open = () => cards(v).filter((d) => d.open).map((d) => title(d).split(' ')[0]).sort();
    expect(open()).toEqual(['Orion', 'Vega']);
    v.draw(ok(discountProduct(v.world(), 'Orion')));
    expect(open()).toEqual(['Orion', 'Vega']);
    v.draw(ok(retireProduct(v.world(), 'Orion')));
    expect(title(v.fold('Orion'))).toContain('terminé');
    expect(open()).toEqual(['Orion', 'Vega']);
    v.end();
  });

  it('replie les filiales avec leur nombre et leur total', () => {
    const v = stats(game([product('Vega', W - 4)], { subsidiaries: [{ company: 'ibn', week: W - 20, price: 1_000_000 }] }));
    const f = v.fold('Filiale')!;
    expect(f.open).toBe(false);
    expect(title(f)).toMatch(/1.*\/sem/);
    v.end();
  });

  it('reste lisible dans une partie neuve', () => {
    const v = stats(createGame());
    expect(v.host.textContent).toContain('Aucun produit sorti');
    expect(v.buttons('Nouveau produit')).toHaveLength(1);
    expect(v.host.querySelectorAll('details')).toHaveLength(0);
    v.end();
  });
});

describe('Marché', () => {
  const W = weekOf(1990);
  const started = startProduct(createGame(), 'calc', 'bureau', 'Modèle');
  if (!started.ok) throw new Error(started.error);
  const model = started.state.products[0];
  // Réputation d'une gamme = note de ses produits ; une gamme sans note reste en dernier.
  const line = (name: string, score: number | null): Product[] => [1, 2].map((k) => ({ ...model, id: `${name}${k}`, name: `${name} ${k}`, line: name, status: score === null ? 'conception' : 'retired', score, price: 'juste', releaseWeek: score === null ? null : W - 50 }) as Product);
  const scores: [string, number | null][] = [['A', 5], ['Sans note', null], ['B', 9], ['C', 6], ['D', 8], ['E', 7], ['F', 4]];

  it('montre les 5 gammes les mieux notées, puis toutes', () => {
    const v = show(Market, { ...createGame(), week: W, products: scores.flatMap(([n, x]) => line(n, x)) });
    const section = [...v.host.querySelectorAll('section')].find((x) => clean(x.querySelector('h3')?.textContent).startsWith('Tes gammes'))!;
    const names = () => [...section.querySelectorAll('li strong:first-child')].map((x) => x.textContent).filter((x) => scores.some(([n]) => n === x));
    expect(names()).toEqual(['B', 'D', 'E', 'C', 'A']);
    const more = v.buttons('Voir les 7 gammes')[0];
    v.click(more);
    expect(names()).toEqual(['B', 'D', 'E', 'C', 'A', 'F', 'Sans note']);
    v.end();
  });

  it('montre 5 sorties concurrentes, puis toutes', () => {
    const rivals = Array.from({ length: 9 }, (_, i) => ({ id: `r${i}`, company: 'ibn', arch: 'pc' as const, name: `Rival ${i}`, score: 6, week: W - 10 + i }));
    const v = show(Market, { ...createGame(), week: W, rivals });
    const section = [...v.host.querySelectorAll('section')].find((x) => clean(x.querySelector('h3')?.textContent) === 'Dernières sorties')!;
    expect(section.querySelectorAll('li')).toHaveLength(5);
    v.click(v.buttons('Voir les 9 sorties')[0]);
    expect(section.querySelectorAll('li')).toHaveLength(9);
    v.end();
  });

  it('reste lisible dans une partie neuve', () => {
    const v = show(Market, createGame());
    expect(v.host.textContent).toContain('Pas encore de gamme');
    expect(v.buttons('Voir les')).toHaveLength(0);
    v.end();
  });
});

it('chaque onglet s’ouvre en haut de page, même si le précédent était défilé', () => {
  HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) { this.open = true; };
  HTMLDialogElement.prototype.close ??= function (this: HTMLDialogElement) { this.open = false; };
  const host = document.body.appendChild(document.createElement('div'));
  const root = createRoot(host);
  const session = { world: createGame(), role: 'writer', notice: null, run: () => true } as unknown as GameSession;
  const draw = (tab: string) => flushSync(() => root.render(createElement(Office, { session, updates: {}, tab, onTab: () => {}, onClose: () => {}, onNew: () => {}, onSuccessor: () => {} } as never)));
  draw('recherche');
  document.getElementById('g-tabpanel')!.scrollTop = 300;
  draw('recherche');
  expect(document.getElementById('g-tabpanel')!.scrollTop).toBe(300);
  draw('marche');
  expect(document.getElementById('g-tabpanel')!.scrollTop).toBe(0);
  root.unmount();
});
