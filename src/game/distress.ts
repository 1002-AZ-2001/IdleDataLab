/** Argent à court (lot 50) : lectures pures de la partie, rien n'est sauvegardé. */
import { DISTRESS } from '../content/business';
import { contractLock, contractOffers, contractWeeks, fixedCosts, routesUpkeep, weeklyCosts, weeklyUpkeep, type GameState } from './engine';

export interface CashAlert {
  /** Dette en centimes ; 0 tant que la caisse est positive. */
  debt: number;
  /** Semaines de charges fixes que la caisse couvre encore ; null en dette. */
  weeks: number | null;
}

/** Solde moyen des dernières semaines, hors investissements. Le grand livre est lu depuis la fin. */
function averageNet(s: GameState): number {
  let sum = 0;
  for (let i = s.ledger.length - 1; i >= 0; i--) {
    const e = s.ledger[i];
    if (e.week < s.week - DISTRESS.netWeeks) break;
    if (e.week < s.week && e.kind !== 'investissement') sum += e.amount;
  }
  return sum / DISTRESS.netWeeks;
}

/** Alerte affichée sous la barre du haut (null : tout va bien). */
export function cashAlert(s: GameState): CashAlert | null {
  if (s.cash < 0) return { debt: -s.cash, weeks: null };
  const costs = fixedCosts(s);
  if (s.cash >= DISTRESS.warnWeeks * costs) return null;
  return averageNet(s) < 0 ? { debt: 0, weeks: Math.floor(s.cash / costs) } : null;
}

export type AdviceId = 'salaires' | 'contrat' | 'entretien' | 'logistique';

/** Trois conseils au plus, du plus rentable au moins rentable (euros par semaine). */
export function cashAdvice(s: GameState): { id: AdviceId; amount: number }[] {
  const deals = contractOffers(s).filter((c) => !contractLock(s, c) && contractWeeks(s, c) <= c.weeks);
  const all: { id: AdviceId; amount: number }[] = [
    { id: 'salaires', amount: weeklyCosts(s).salaries },
    { id: 'contrat', amount: Math.max(0, ...deals.map((c) => Math.round(c.pay / c.weeks))) },
    { id: 'entretien', amount: weeklyUpkeep(s) },
    { id: 'logistique', amount: routesUpkeep(s) },
  ];
  return all.filter((x) => x.amount > 0).sort((a, b) => b.amount - a.amount).slice(0, 3);
}
