import { describe, expect, it } from 'vitest';
import { START_CASH, WEEKS_PER_YEAR, type LocationId } from '../src/content/hardware';
import { DISTRESS } from '../src/content/business';
import { cashAdvice, cashAlert } from '../src/game/distress';
import {
  activeContracts,
  acceptContract,
  bankrupt,
  buyInvestment,
  contractLock,
  contractOffers,
  contractWeeks,
  createGame,
  devProducts,
  fixedCosts,
  goPublic,
  hire,
  launchCost,
  locationDef,
  moveTo,
  openRoute,
  restructure,
  restructureLock,
  startMegaproject,
  startProduct,
  stopInvestment,
  tick,
  weeklyCosts,
  type GameState,
  type LedgerEntry,
  type Result,
} from '../src/game/engine';
import { careerSummary } from '../src/game/achievements';
import { guideDone, guideProgress } from '../src/game/guide';
import { makeSave, validateSave } from '../src/game/save';

const ok = (r: Result): GameState => {
  if (!r.ok) throw new Error(r.error);
  return r.state;
};
const sum = (s: GameState) => s.ledger.reduce((a, e) => a + e.amount, START_CASH);
const valid = (s: GameState) => validateSave(JSON.parse(JSON.stringify(makeSave(s, 1))));
let n = 0;
/** Ajoute une écriture à sa place dans le temps : la caisse reste égale au grand livre. */
const entry = (s: GameState, amount: number, week = 1, kind: LedgerEntry['kind'] = 'charges'): GameState => ({ ...s, cash: s.cash + amount, ledger: [...s.ledger, { id: `test:${++n}`, week, amount, kind, label: 'test' }].sort((a, b) => a.week - b.week) });
/** Amène la caisse à un montant, sans toucher aux dernières semaines. */
const withCash = (s: GameState, cash: number) => entry(s, cash - s.cash);
const at = (year: number, location: LocationId, fans = 0): GameState => ({ ...createGame(), week: (year - 1970) * WEEKS_PER_YEAR + 1, location, fans });
const team = (s: GameState, k: number) => Array.from({ length: k }).reduce<GameState>((g) => ok(hire(g, 0)), s);
/** Une semaine perdante : le solde moyen devient négatif. */
const losing = (s: GameState, amount: number) => entry(s, -amount, s.week - 1);

describe('alerte de trésorerie', () => {
  it('ne dit rien dans une partie neuve', () => {
    expect(cashAlert(createGame())).toBeNull();
    expect(cashAlert(ok(tick(createGame())))).toBeNull();
  });

  it('compte le loyer, les salaires, l’entretien et la logistique', () => {
    let s = team(withCash(at(1990, 'usine', 9_000_000), 1e14), 2);
    s = ok(buyInvestment(ok(openRoute(s, 'camion')), 'bureau-etudes'));
    const c = weeklyCosts(s);
    expect(fixedCosts(s)).toBe(c.rent + c.salaries + 5_000_000 + 50_000_000);
  });

  it('prévient juste sous 8 semaines de charges, si la partie perd de l’argent', () => {
    const base = losing(at(1974, 'atelier'), 400_00);
    const limit = DISTRESS.warnWeeks * fixedCosts(base);
    expect(cashAlert(withCash(base, limit))).toBeNull();
    expect(cashAlert(withCash(base, limit - 1))).toEqual({ debt: 0, weeks: 7 });
    expect(cashAlert(withCash(entry(at(1974, 'atelier'), 100_00, 1, 'vente'), 100_00))).toBeNull();
  });

  it('ne prend pas un investissement ou une vieille perte pour une perte de la semaine', () => {
    const s = at(1974, 'atelier');
    expect(cashAlert(withCash(entry(s, -1e6, s.week - 1, 'investissement'), 100_00))).toBeNull();
    expect(cashAlert(withCash(entry(s, -1e6, s.week - DISTRESS.netWeeks - 1), 100_00))).toBeNull();
  });

  it('annonce toute dette, même quand la semaine est bonne', () => {
    const s = at(1974, 'atelier');
    expect(cashAlert(withCash(entry(s, 5_000_00, s.week - 1, 'vente'), -250_00))).toEqual({ debt: 250_00, weeks: null });
    expect(cashAlert(withCash(s, 0))).toBeNull();
  });
});

describe('conseils', () => {
  it('classe les charges et ne cite que celles qui existent', () => {
    expect(cashAdvice({ ...createGame(), contracts: [] })).toEqual([]);
    let s = team(withCash(at(1990, 'usine', 9_000_000), 1e14), 2);
    s = { ...ok(buyInvestment(ok(openRoute(s, 'camion')), 'bureau-etudes')), contracts: [] };
    const a = cashAdvice(s);
    expect(a.map((x) => x.id).sort()).toEqual(['entretien', 'logistique', 'salaires']);
    expect(a[0].amount >= a[1].amount && a[1].amount >= a[2].amount).toBe(true);
    expect(a.find((x) => x.id === 'salaires')!.amount).toBe(weeklyCosts(s).salaries);
  });

  it('propose un contrat seulement s’il est tenable et qu’une place est libre', () => {
    const g = createGame();
    const good = contractOffers(g).filter((c) => !contractLock(g, c) && contractWeeks(g, c) <= c.weeks);
    const best = Math.max(0, ...good.map((c) => Math.round(c.pay / c.weeks)));
    const offer = { ...contractOffers(g)[0], tech: 1, design: 1 };
    const easy = { ...g, contracts: [offer] };
    expect(cashAdvice(easy)).toEqual([{ id: 'contrat', amount: Math.round(offer.pay / offer.weeks) }]);
    expect(cashAdvice(g).find((x) => x.id === 'contrat')?.amount ?? 0).toBe(best);
    expect(cashAdvice({ ...g, contracts: [{ ...offer, tech: 1e6 }] })).toEqual([]);
    expect(cashAdvice(ok(startProduct(easy, 'calc', 'bureau', 'Abaque')))).toEqual([]);
  });
});

describe('redressement', () => {
  it('s’ouvre à 12 semaines de charges de dette, pas avant', () => {
    const s = at(1974, 'atelier');
    const limit = DISTRESS.offerWeeks * fixedCosts(s);
    expect(restructureLock(withCash(s, -limit + 1))).toMatch(/dette/);
    expect(restructure(withCash(s, -limit + 1)).ok).toBe(false);
    expect(restructureLock(withCash(s, -limit))).toBeNull();
  });

  it('s’ouvre aussi en faillite, même sans dette', () => {
    const s = { ...withCash(createGame(), 100_00), contracts: [] };
    expect(bankrupt(s)).toBe(true);
    expect(restructureLock(s)).toBeNull();
    expect(bankrupt(ok(restructure(s)))).toBe(false);
  });

  /** Grande entreprise avec tout ce qui peut s'arrêter. */
  const rich = (location: 'usine' | 'campus') => {
    let s = team(withCash(at(2006, location, 20_000_000), 1e15), locationDef(location).seats);
    s = ok(openRoute(s, 'camion'));
    s = ok(openRoute(s, 'bateau'));
    s = ok(buyInvestment(s, 'bureau-etudes'));
    s = ok(goPublic(entry(s, 1e12, s.week - 1, 'vente')));
    s = ok(startMegaproject(s, 'fondation'));
    s = ok(startProduct(s, 'calc', 'bureau', 'Premier'));
    for (let i = 0; i < 2; i++) s = ok(tick(s));
    s = ok(startProduct(s, 'calc', 'bureau', 'Second'));
    if (location === 'campus') {
      const c = { ...contractOffers(s)[0], size: 'petit' as const };
      s = ok(acceptContract({ ...s, contracts: [c, ...s.contracts.slice(1)] }, c.id));
    }
    return withCash(s, -1e13);
  };

  it.each(['usine', 'campus'] as const)('repart du garage depuis l’%s, sans dette, avec une partie valide', (location) => {
    const s = rich(location);
    expect(valid(s).ok).toBe(true);
    const r = ok(restructure(s));
    expect(r.location).toBe('garage');
    expect([r.staff, r.routes, r.investments, activeContracts(r)]).toEqual([[], [], [], []]);
    expect(devProducts(r).map((p) => p.name)).toEqual(['Premier']);
    expect(r.fans).toBe(Math.round(s.fans * 0.75));
    expect(r.megaprojects.map((m) => m.status)).toEqual(['paused']);
    expect(r.megaprojects[0].paid).toBe(s.megaprojects[0].paid);
    expect([r.bourse, r.researched, r.archs, r.milestones, r.subsidiaries, r.platforms]).toEqual([s.bourse, s.researched, s.archs, s.milestones, s.subsidiaries, s.platforms]);
    expect(r.cash).toBe(Math.max(START_CASH, 3 * Math.min(...s.archs.map((a) => launchCost(s, a)))));
    expect(r.cash).toBe(sum(r));
    expect(r.ledger.at(-1)).toMatchObject({ id: 'redressement:1', kind: 'investissement' });
    expect(valid(r)).toMatchObject({ ok: true });
    // La partie continue une année entière, bilan de bourse compris.
    let g = r;
    for (let i = 0; i < WEEKS_PER_YEAR + 1; i++) g = ok(tick(g));
    expect(valid(g)).toMatchObject({ ok: true });
  });

  it('rend la remise de fabrication de l’usine automatisée, sans changer celle du lieu', () => {
    const base = ok(startProduct(withCash(at(2006, 'campus', 20_000_000), 1e14), 'calc', 'bureau', 'Abaque'));
    const s = { ...base, products: base.products.map((p) => ({ ...p, status: 'market' as const, unitCost: 22_600 })) };
    const auto = ok(buyInvestment(s, 'usine-auto'));
    expect(auto.products[0].unitCost).toBeLessThan(22_600);
    // Même coût qu'en arrêtant l'investissement : un produit garde le prix du lieu où il a été lancé.
    const r = ok(restructure(withCash(auto, -1e12)));
    expect(r.products[0].unitCost).toBe(ok(stopInvestment(auto, 'usine-auto')).products[0].unitCost);
  });

  it('retire les messages des projets abandonnés', () => {
    const s = rich('usine');
    const gone = devProducts(s).find((p) => p.name === 'Second')!;
    const kept = devProducts(s).find((p) => p.name === 'Premier')!;
    const msg = (id: string, ref: string) => ({ id, kind: 'review' as const, ref, title: 'prêt', lines: [] });
    const r = ok(restructure({ ...s, inbox: [msg('i-a', gone.id), msg('i-b', kept.id)] }));
    expect(r.inbox.map((i) => i.ref)).toEqual([kept.id]);
  });

  it('peut servir deux fois, et chaque nouvel achat de l’atelier est payé', () => {
    let s = createGame();
    const price = locationDef('atelier').price;
    for (let k = 1; k <= 2; k++) {
      s = { ...withCash(s, price + 1000), fans: 1_000_000 };
      s = ok(moveTo(s, 'atelier'));
      expect(s.ledger.filter((e) => e.id.startsWith('move:atelier')).at(-1)!.amount).toBe(-price);
      expect(s.cash).toBe(sum(s));
      s = ok(restructure(withCash(s, -1e12)));
      expect(s.ledger.filter((e) => e.id.startsWith('redressement:'))).toHaveLength(k);
      expect(s.cash).toBe(sum(s));
    }
    expect(s.ledger.filter((e) => e.id.startsWith('move:atelier')).map((e) => e.id)).toEqual(['move:atelier', 'move:atelier:2']);
    expect(valid(s)).toMatchObject({ ok: true });
    // Le récapitulatif de carrière connaît toujours les lieux, même rachetés.
    expect(careerSummary(s).moves.map((m) => m.location)).toEqual(['atelier', 'atelier']);
    expect(guideDone(s).atelier).toBe(true);
  });

  it('ne ramène pas les premiers pas dans une partie avancée', () => {
    const move = (id: string): LedgerEntry => ({ id, week: 1, amount: 0, kind: 'dev', label: 'test' });
    const s = { ...withCash(at(1990, 'usine'), -1e12), ledger: [move('move:atelier'), move('move:usine')] };
    expect(guideProgress(ok(restructure(s))).current).toBeNull();
  });
});
