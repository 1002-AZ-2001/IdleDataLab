import { describe, expect, it } from 'vitest';
import { START_CASH } from '../src/content/hardware';
import { cueOf, saleGate, SALE_GAP_MS } from '../src/audio/cues';
import { createGame, tick, type Contract, type GameState, type InboxItem, type Product } from '../src/game/engine';

const base = (patch: Partial<GameState> = {}): GameState => ({ ...createGame(), week: 40, ...patch });
const product = (patch: Partial<Product> = {}) => ({ id: 'p', name: 'P', arch: 'watch', style: null, status: 'market', score: 7, releaseWeek: 0, fansGained: 0, history: [], ...patch }) as unknown as Product;
const sold = (week: number, units = 10) => ({ week, units, revenue: 0, cost: 0 }) as Product['history'][number];
const mail = (kind: InboxItem['kind']) => ({ id: `m-${kind}`, kind, ref: null, title: '', lines: [] }) as InboxItem;
const contract = (status: Contract['status']) => ({ id: 'c', status, dev: [] }) as unknown as Contract;
const cue = (before: Partial<GameState>, after: Partial<GameState>, achieved = false) => cueOf(base(before), base({ ...before, ...after }), achieved);

describe('quel son pour quel moment (lot 65)', () => {
  it('rien quand rien ne change, ni pour une semaine ordinaire', () => {
    expect(cue({}, {})).toBeNull();
    expect(cue({}, { week: 42 })).toBeNull();
    const s = createGame();
    const r = tick(s);
    expect(r.ok && cueOf(s, r.state, false)).toBeNull();
  });

  it('alerte : à l’entrée en dette, puis plus rien tant qu’elle dure', () => {
    expect(cue({ cash: START_CASH }, { cash: -1 })).toBe('alerte');
    expect(cue({ cash: -1 }, { cash: -500, week: 41 })).toBeNull();
    expect(cue({ cash: -1 }, { cash: START_CASH })).toBeNull();
  });

  it('alerte : à l’avertissement « Argent à court », et encore si la dette arrive ensuite', () => {
    const loss: GameState['ledger'] = [{ id: 'x', week: 39, amount: -1e9, kind: 'charges', label: '' }];
    expect(cue({ cash: 1e12 }, { cash: 100, ledger: loss })).toBe('alerte');
    expect(cue({ cash: 100, ledger: loss }, { cash: 90, ledger: loss })).toBeNull();
    expect(cue({ cash: 100, ledger: loss }, { cash: -1, ledger: loss })).toBe('alerte');
  });

  it('réussite : succès, jalon ou grand chantier fini', () => {
    expect(cue({}, {}, true)).toBe('reussite');
    expect(cue({}, { milestones: [{ id: 'm', week: 40 }] })).toBe('reussite');
    const site = (status: 'building' | 'paused' | 'done') => ({ megaprojects: [{ id: 'fonderie', paid: 1, status }] });
    expect(cue(site('building'), site('done'))).toBe('reussite');
    expect(cue(site('building'), site('paused'))).toBeNull();
    expect(cue({}, site('building'))).toBeNull();
  });

  it('sortie : un produit arrive en vente', () => {
    expect(cue({ products: [product({ status: 'review' })] }, { products: [product()] })).toBe('sortie');
    expect(cue({ products: [product()] }, { products: [product({ status: 'retired' })] })).toBeNull();
  });

  it('décision : chaque produit qui attend, et chaque message qui arrête le temps', () => {
    for (const [from, to] of [['conception', 'needHardware'], ['prototype', 'needStyle'], ['finitions', 'review']] as const)
      expect(cue({ products: [product({ status: from })] }, { products: [product({ status: to })] }), to).toBe('decision');
    const waiting = product({ status: 'needStyle' });
    expect(cue({ products: [waiting] }, { products: [waiting] })).toBeNull();
    // Un second produit qui s'arrête sonne aussi, même si le premier attend déjà.
    expect(cue({ products: [waiting, product({ id: 'q', status: 'finitions' })] }, { products: [waiting, product({ id: 'q', status: 'review' })] })).toBe('decision');
    expect(cue({}, { inbox: [mail('report')] })).toBe('decision');
    expect(cue({ inbox: [mail('report')] }, { inbox: [] })).toBeNull();
    // Une actualité se lit quand on veut : elle ne sonne pas.
    for (const kind of ['rival', 'event', 'milestone'] as const) expect(cue({}, { inbox: [mail(kind)] }), kind).toBeNull();
  });

  it('recherche : une recherche achetée', () => {
    expect(cue({ researched: ['part:a'] }, { researched: ['part:a', 'up:b'] })).toBe('recherche');
  });

  it('vente : contrat livré, ou premier jour d’un mois qui suit des ventes', () => {
    expect(cue({ contracts: [contract('active')] }, { contracts: [contract('done')] })).toBe('vente');
    expect(cue({ contracts: [contract('active')] }, { contracts: [contract('failed')] })).toBeNull();
    const selling = (week: number, units?: number) => ({ products: [product({ history: [sold(week, units)] })] });
    // La semaine 41 ouvre un mois (40 semaines écoulées) ; la 42, non.
    expect(cue(selling(40), { week: 41 })).toBe('vente');
    expect(cue(selling(37), { week: 41 })).toBe('vente');
    expect(cue(selling(36), { week: 41 })).toBeNull();
    expect(cue(selling(40, 0), { week: 41 })).toBeNull();
    expect(cue({ ...selling(41), week: 41 }, { week: 42 })).toBeNull();
    // Une action pendant la première semaine du mois ne rejoue pas la vente.
    expect(cue({ ...selling(40), week: 41 }, { fans: 5 })).toBeNull();
  });

  it('un seul son, le plus important', () => {
    const before = { cash: 1e12, products: [product({ status: 'review' }), product({ id: 'q', status: 'finitions', history: [sold(40)] })], contracts: [contract('active')], week: 40 };
    const after: Partial<GameState> = { week: 41, contracts: [contract('done')] };
    expect(cue(before, after)).toBe('vente');
    after.researched = ['up:x'];
    expect(cue(before, after)).toBe('recherche');
    after.products = [before.products[0], product({ id: 'q', status: 'review', history: [sold(40)] })];
    expect(cue(before, after)).toBe('decision');
    after.products = [product(), after.products[1]];
    expect(cue(before, after)).toBe('sortie');
    expect(cue(before, after, true)).toBe('reussite');
    after.cash = -1;
    expect(cue(before, after, true)).toBe('alerte');
  });
});

describe('ventes espacées (lot 65)', () => {
  it('une vente toutes les 12 secondes au plus ; les autres sons passent toujours', () => {
    const open = saleGate();
    expect(SALE_GAP_MS).toBe(12_000);
    expect(open('vente', 0)).toBe(true);
    expect(open('vente', 11_999)).toBe(false);
    expect(open('alerte', 11_999)).toBe(true);
    expect(open('alerte', 11_999)).toBe(true);
    expect(open('vente', 12_000)).toBe(true);
    expect(open('vente', 20_000)).toBe(false);
  });
});
