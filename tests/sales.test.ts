// @vitest-environment jsdom
import { createElement, type ReactElement } from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { afterEach, expect, it, vi } from 'vitest';
import { createGame, eur, productExpenses, startProduct, type Product } from '../src/game/engine';
import { comparisonPartner, salesSummary, salesTimeline } from '../src/game/sales';
import { InboxDialog } from '../src/ui/game/Dialogs';
import { SalesReview } from '../src/ui/game/SalesReview';

const sale = (week: number, units: number, revenue: number, cost = 0) => ({ week, units, revenue, cost, rivals: 0 });

function model(id: string, releaseWeek: number, changes: Partial<Product> = {}): Product {
  const started = startProduct(createGame(), 'calc', 'bureau', id);
  if (!started.ok) throw new Error(started.error);
  return {
    ...started.state.products[0], id, status: 'market', releaseWeek, score: 7.5,
    style: { shape: 'compact', color: 'blanc', finish: 'alu' }, ...changes,
  };
}

const older = model('Atlas', 5, { status: 'retired', history: [sale(5, 6, 600), sale(6, 9, 900), sale(7, 11, 1100)] });
const newer = model('Atlas II', 204, { prev: older.id, line: older.line, history: [sale(204, 5, 1000), sale(205, 6, 1200)] });
const other = model('Orion', 60, { history: [sale(60, 0, 0)] });
const world = { ...createGame(), week: 206, products: [older, other, newer] };

it('aligne les semaines de sortie et compare les mêmes durées, même quand les résultats divergent en euros et en volume', () => {
  const result = salesTimeline(newer, older);
  expect(result.common).toBe(2);
  expect(result.left).toEqual({ units: 11, revenue: 2200 });
  expect(result.right).toEqual({ units: 15, revenue: 1500 });
  expect(result.rows[2]).toEqual({ week: 3, b: older.history[2] });
});

it('distingue une semaine à zéro d’une semaine manquante sans décaler la suivante', () => {
  const partial = { ...other, history: [sale(60, 0, 0), sale(62, 1, 200)] };
  const result = salesTimeline(partial, older);
  expect(result.common).toBe(1);
  expect(result.rows[0].a?.units).toBe(0);
  expect(result.rows[1].a).toBeUndefined();
  expect(result.rows[2].a?.units).toBe(1);
  expect(result.right.units).toBe(6);
});

it('utilise les recettes et coûts réels pour les moyennes pondérées et déduit les charges du modèle une seule fois', () => {
  const p = model('p4', 9, { unitPrice: 500, unitCost: 130, discount: 20, history: [sale(9, 1, 500, 300), sale(10, 4, 1600, 520)] });
  const expenses = productExpenses({ ...world, ledger: [
    { id: 'p4:dev', week: 2, amount: -300, label: '', kind: 'dev' },
    { id: 'p4:pub:presse', week: 3, amount: -120, label: '', kind: 'dev' },
    { id: 'p4:modules', week: 4, amount: -50, label: '', kind: 'dev' },
    { id: 'p4:rappel', week: 11, amount: -180, label: '', kind: 'charges' },
    { id: 'w10:charges', week: 10, amount: -220, label: '', kind: 'charges' },
  ] });
  expect(salesSummary(p, expenses)).toMatchObject({
    revenue: 2100, cost: 820, averagePrice: 420, averageMargin: 256,
    dev: 470, recall: 180, net: 630, peak: { week: 2, units: 4 },
  });
});

it('garde le coût du développement sans inventer de moyenne ou de pic avant les ventes', () => {
  const p = model('p5', 10, { status: 'retired' });
  expect(salesSummary(p, new Map([['p5', { dev: 100, recall: 0, ink: 0 }]]))).toMatchObject({
    net: -100, peak: undefined, averagePrice: null, averageMargin: null,
  });
  expect(salesTimeline(p, other).common).toBe(0);
});

it('propose la génération liée de préférence à une autre sortie et exclut le produit lui-même', () => {
  expect(comparisonPartner(newer, [other, newer, older])).toBe(older);
  expect(comparisonPartner(older, [other, newer, older])).toBe(newer);
  expect(comparisonPartner(newer, [newer, { ...older, status: 'review', releaseWeek: null }])).toBeUndefined();
});

function mount(element: ReactElement) {
  const host = document.body.appendChild(document.createElement('div'));
  const root = createRoot(host);
  flushSync(() => root.render(element));
  const click = (selector: string) => flushSync(() => host.querySelector<HTMLButtonElement>(selector)!.click());
  return { host, root, click };
}
afterEach(() => document.body.replaceChildren());

it('change de mesure, de semaine et de produit sans modifier la partie', () => {
  const copy = structuredClone(world);
  const { host, root, click } = mount(createElement(SalesReview, { world, product: newer }));
  const lead = () => host.querySelector('.g-sales-lead')?.textContent;
  expect(lead()).toContain('Atlas a vendu 4 unités de plus');
  click('.g-sales-toolbar button:last-child');
  expect(lead()).toContain('Atlas II a généré 7 €');
  expect(host.querySelector('tfoot')?.textContent).toContain(eur(2600));
  click('[aria-label="Semaine précédente"]');
  expect(host.querySelector('.g-sales-readout')?.textContent).toContain('Semaine 1');
  click('[aria-label="Semaine suivante"]');
  expect(host.querySelector('.g-sales-readout')?.textContent).toContain('Semaine 2');
  const select = host.querySelector<HTMLSelectElement>('[aria-label="Produit B"]')!;
  expect(Array.from(select.options, o => o.value)).not.toContain(newer.id);
  select.value = other.id;
  flushSync(() => select.dispatchEvent(new Event('change', { bubbles: true })));
  expect(lead()).toContain('une semaine');
  select.value = '';
  flushSync(() => select.dispatchEvent(new Event('change', { bubbles: true })));
  expect(lead()).toBeUndefined();
  expect(world).toEqual(copy);
  root.unmount();
});

it('garde les ressources des deux aperçus indépendantes avec une finition identique', () => {
  const { host, root } = mount(createElement(SalesReview, { world, product: newer }));
  const ids = [...host.querySelectorAll('.g-preview [id]')].map(e => e.id);
  expect(ids.length).toBeGreaterThan(1);
  expect(new Set(ids).size).toBe(ids.length);
  root.unmount();
});

it('montre le bilan de fin de vente, y compris en lecture seule, sans remplacer un rapport de contrat', () => {
  const item = { id: 'msg', ref: older.id, title: 'Atlas', kind: 'report' as const, lines: ['Ancien résumé'] };
  const props = { item, world, readOnly: true, onAck: vi.fn(), onRecall: vi.fn(), onIgnore: vi.fn() };
  const { host, root } = mount(createElement(InboxDialog, props));
  expect(host.querySelector('.g-sales-totals')?.textContent).toContain('Atlas');
  expect(host.querySelector('[aria-label="Produit A"]')).toBeNull();
  const contract = { ...item, ref: 'c1', title: 'Contrat livré', lines: ['Mission réussie'] };
  flushSync(() => root.render(createElement(InboxDialog, { ...props, item: contract })));
  expect(host.querySelector('.g-sales-totals')).toBeNull();
  expect(host.querySelector('.g-lines')?.textContent).toContain('Mission réussie');
  root.unmount();
});
