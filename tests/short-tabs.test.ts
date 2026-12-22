// @vitest-environment jsdom
import { createElement, type ComponentType } from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { afterEach, describe, expect, it } from 'vitest';
import { WEEKS_PER_YEAR } from '../src/content/hardware';
import { createGame, researchItems, type GameState, type Result } from '../src/game/engine';
import { Research } from '../src/ui/game/Office';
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
