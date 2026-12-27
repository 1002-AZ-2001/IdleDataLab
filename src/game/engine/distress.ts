/** Redressement et faillite (lot 50). */
import { ARCHS, START_CASH } from '../../content/hardware';
import { DISTRESS } from '../../content/business';
import { type ProductStatus, type Product, type GameState, type Result, fail, done, clone, log, post } from './state';
import { num, shortEur } from './format';
import { devProduct, devProducts } from './lookup';
import { fabOf } from './bonus';
import { launchCost } from './parts';
import { contractOffers, activeContracts, contractLock } from './contracts';
import { rescaleFab } from './career';
import { fixedCosts } from './stats';

/** Lancement le moins cher parmi les produits débloqués. */
const cheapestLaunch = (s: GameState) => Math.min(...ARCHS.filter((a) => s.archs.includes(a.id)).map((a) => launchCost(s, a.id)));

/** Raison pour laquelle le redressement (lot 50) n'est pas possible. */
export function restructureLock(s: GameState): string | null {
  if (bankrupt(s)) return null;
  const limit = DISTRESS.offerWeeks * fixedCosts(s);
  return s.cash < 0 && -s.cash >= limit ? null : `Possible à partir de ${shortEur(limit)} de dette.`;
}

/** Caisse après un redressement : de quoi relancer quelques produits. */
export const restructureCash = (s: GameState) => Math.max(START_CASH, DISTRESS.launches * cheapestLaunch(s));

/** Projet gardé par un redressement : le plus avancé. */
export function restructureKeeps(s: GameState): Product | null {
  const order: ProductStatus[] = ['conception', 'needHardware', 'prototype', 'needStyle', 'finitions', 'review'];
  return devProducts(s).reduce<Product | null>((best, p) => {
    const d = best ? order.indexOf(p.status) - order.indexOf(best.status) || p.phaseWeek - best.phaseWeek : 1;
    return d > 0 ? p : best;
  }, null);
}

/** Redressement (lot 50) : dette effacée contre un retour au garage ; ce qui coûte chaque semaine s'arrête. */
export function restructure(s: GameState): Result {
  const lock = restructureLock(s);
  if (lock) return fail(lock);
  const n = clone(s);
  const kept = restructureKeeps(s)?.id;
  const gone = new Set(devProducts(s).filter((p) => p.id !== kept).map((p) => p.id));
  n.products = n.products.filter((p) => !gone.has(p.id));
  n.inbox = n.inbox.filter((i) => i.ref === null || !gone.has(i.ref));
  n.contracts = n.contracts.filter((c) => c.status !== 'active');
  n.megaprojects = n.megaprojects.map((m) => (m.status === 'building' ? { ...m, status: 'paused' } : m));
  // Avant de quitter le lieu : seule la remise des investissements part, comme dans `stopInvestment`.
  const fab = fabOf(n);
  n.investments = [];
  rescaleFab(n, fab);
  n.location = 'garage';
  n.staff = [];
  n.routes = [];
  n.fans = Math.round(n.fans * (1 - DISTRESS.fans));
  const k = n.ledger.filter((e) => e.id.startsWith('redressement:')).length + 1;
  post(n, `redressement:${k}`, restructureCash(s) - s.cash, 'investissement', 'Redressement · dette effacée');
  log(n, `Redressement : retour au garage, dette effacée. ${num(s.fans - n.fans)} fans sont partis.`);
  return done(n, `Dette effacée. Tu repars du garage avec ${shortEur(n.cash)}.`);
}

/** Faillite : rien en vente ni en développement, aucun contrat possible, et plus de quoi lancer le moins cher des produits. */
export function bankrupt(s: GameState): boolean {
  if (devProduct(s) || activeContracts(s).length || s.products.some((p) => p.status === 'market')) return false;
  if (contractOffers(s).some((c) => !contractLock(s, c))) return false;
  return s.cash < cheapestLaunch(s);
}
