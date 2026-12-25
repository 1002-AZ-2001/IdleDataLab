// @vitest-environment jsdom
import { createElement } from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { afterEach, expect, it, vi } from 'vitest';
import { ROUTES } from '../src/content/business';
import { createGame, type Employee, type GameState, type Result } from '../src/game/engine';
import { Company } from '../src/ui/game/office/Company';
import type { GameSession } from '../src/ui/game/useGameSession';

afterEach(() => document.body.replaceChildren());

const person = (i: number): Employee => ({ id: `e${i}`, name: `Personne ${i}.`, role: i % 4 ? 'ingenieur' : 'chercheur', tech: i % 4 ? 60 + i : 0, design: i % 4 ? 40 : 0, research: i % 4 ? 0 : 30, trained: 0, salary: 3_000_000, hiredWeek: 1 }) as Employee;
const campus = (n: number): GameState => ({ ...createGame(), week: 1969, location: 'campus', fans: 30_000_000, cash: 500_000_000_000, staff: Array.from({ length: n }, (_, i) => person(i + 1)) });
const hidden = (e: Element) => e.closest('details:not([open])') !== null;

function show(world: GameState) {
  const host = document.body.appendChild(document.createElement('div'));
  const root = createRoot(host);
  const run = vi.fn((_cmd: (s: GameState) => Result) => true);
  const draw = (w: GameState) => flushSync(() => root.render(createElement(Company, { session: { world: w, role: 'writer', run } as unknown as GameSession, readOnly: false })));
  draw(world);
  const button = (text: string) => [...host.querySelectorAll('button')].find((b) => b.textContent!.replace(/\s+/g, ' ').trim() === text);
  return { host, root, run, draw, button };
}

it('montre une ligne par employé, cinq puis tous', () => {
  const { host, button, root } = show(campus(16));
  const rows = () => [...host.querySelectorAll('details.g-staff')];
  expect(rows()).toHaveLength(5);
  const line = rows()[0].querySelector('summary')!.textContent!;
  expect(line).toContain('Personne 1.');
  expect(line).toContain('Ingénieur');
  expect(line).toContain('Technique 61');
  expect(line).toContain('Design 40');
  expect(line.replace(/\s/g, ' ')).toContain('30 000 €/sem');
  expect(rows()[3].querySelector('summary')!.textContent).toContain('Recherche 30');
  expect(host.textContent).toContain('16 sur 16 postes');
  flushSync(() => button('Voir les 16 employés')!.click());
  expect(rows()).toHaveLength(16);
  root.unmount();
});

it('licencie depuis la ligne ouverte, avec confirmation, et garde les autres lignes ouvertes', () => {
  const world = campus(3);
  const { host, run, draw, root } = show(world);
  const rows = () => [...host.querySelectorAll<HTMLDetailsElement>('details.g-staff')];
  const fire = [...rows()[1].querySelectorAll('button')].find((b) => b.textContent === 'Licencier')!;
  expect(hidden(fire)).toBe(true);
  rows()[1].open = true;
  rows()[2].open = true;
  flushSync(() => fire.click());
  expect(run).not.toHaveBeenCalled();
  expect(host.textContent).toContain('Licencier Personne 2.');
  draw({ ...world, staff: [world.staff[0], world.staff[2]] });
  expect(rows().map((r) => [r.textContent!.includes('Personne 3.'), r.open])).toEqual([[false, false], [true, true]]);
  root.unmount();
});

it('garde les routes à ouvrir visibles et range les autres', () => {
  const { host, root } = show({ ...campus(0), routes: [ROUTES[0].id] });
  const row = (label: string) => [...host.querySelectorAll('li')].find((li) => li.querySelector('strong')?.textContent === label)!;
  expect(hidden(row(ROUTES[0].label))).toBe(true);
  expect(row(ROUTES[0].label).querySelector('button')!.textContent).toBe('Fermer');
  expect(hidden(row(ROUTES[1].label))).toBe(false);
  expect(row(ROUTES[1].label).querySelector('button')!.textContent).toBe('Ouvrir');
  expect([...host.querySelectorAll('summary')].map((x) => x.textContent)).toContain('1 ouverte');
  root.unmount();
});

it('ne cache jamais les boutons éclairés par le guide', () => {
  const garage = show({ ...createGame(), fans: 300_000, cash: 900_000_000 });
  const move = garage.host.querySelector('[data-guide=atelier]')!;
  expect(hidden(move)).toBe(false);
  garage.root.unmount();
  const workshop = show({ ...createGame(), location: 'atelier' });
  const hires = [...workshop.host.querySelectorAll('[data-guide=employe]')];
  expect(hires.length).toBeGreaterThan(0);
  expect(hires.some(hidden)).toBe(false);
  expect(workshop.host.textContent).toContain('recrute un premier talent');
  workshop.root.unmount();
});
