/**
 * Prévision, saut au prochain événement et retour après absence.
 * Tout passe par advanceTo : une partie visible, une absence et une
 * prévision obéissent aux mêmes règles.
 */
import { CONTRACTS, SCENARIO } from '../content/scenario';
import { advanceTo, cloneState, objectives, profit, totalExpenses, totalRevenue } from './engine';
import { formatEur } from './format';
import { formatGameTime, formatHour } from './time';
import type { GameState, JournalEntry } from './types';

/** Simule une copie de l'état jusqu'à lundi 07:00. Avant le départ de l'horloge, suppose qu'elle démarre maintenant. */
export function forecast(state: GameState): GameState {
  const copy = cloneState(state);
  copy.started = true;
  return advanceTo(copy, SCENARIO.durationMin);
}

export interface ForecastSummary {
  profit: number;
  revenue: number;
  expenses: number;
  saturationMinutes: number;
  peakDemandMbps: number;
  peakAt: number | null;
  tournament: 'won' | 'lost' | 'pending' | 'running';
  backup: { status: string; deliveredAt: number | null; slotStart: number | null };
  render: { status: string; deliveredAt: number | null };
  objectivesMet: number;
}

export function summarize(end: GameState): ForecastSummary {
  return {
    profit: profit(end),
    revenue: totalRevenue(end),
    expenses: totalExpenses(end),
    saturationMinutes: end.stats.saturationMinutes,
    peakDemandMbps: end.stats.peakDemandMbps,
    peakAt: end.stats.peakAt,
    tournament: end.contracts.gaming.tournament.status,
    backup: {
      status: end.contracts.backup.status,
      deliveredAt: end.contracts.backup.deliveredAt,
      slotStart: end.contracts.backup.slotStart,
    },
    render: { status: end.contracts.render.status, deliveredAt: end.contracts.render.deliveredAt },
    objectivesMet: objectives(end).filter((o) => o.met).length,
  };
}

/** Prochain événement prévu après l'instant courant. */
export function nextEvent(state: GameState, predicted?: GameState): { t: number; label: string } | null {
  if (!state.started || state.finished) return null;
  const end = predicted ?? forecast(state);
  const entry = end.journal.find((e) => e.t > state.time + 1e-6);
  if (entry) return { t: entry.t, label: shortLabel(entry) };
  return { t: SCENARIO.durationMin, label: 'Fin du week-end' };
}

function shortLabel(e: JournalEntry): string {
  switch (e.kind) {
    case 'saturation-start':
      return 'Début de saturation';
    case 'saturation-end':
      return 'Fin de saturation';
    case 'backup-start':
      return 'Départ de la sauvegarde';
    case 'backup-delivered':
      return 'Livraison de la sauvegarde';
    case 'backup-failed':
      return 'Échéance de la sauvegarde';
    case 'tournament-start':
      return 'Début du tournoi';
    case 'tournament-won':
    case 'tournament-lost':
      return 'Fin du tournoi';
    case 'render-paused':
      return 'Pause du rendu';
    case 'render-resumed':
      return 'Reprise du rendu';
    case 'render-delivered':
      return 'Fin du rendu';
    case 'data-ready':
      return 'Données de la photographe disponibles';
    case 'scenario-end':
      return 'Fin du week-end';
    case 'offer-expired':
      return 'Expiration d’une offre';
    default:
      return 'Événement';
  }
}

export interface AbsenceReport {
  from: number;
  to: number;
  sentences: string[];
  revenue: number;
  expenses: number;
  profitDelta: number;
}

/** Produit le récit du retour après absence à partir du journal réel. */
export function absenceReport(before: GameState, after: GameState): AbsenceReport {
  const entries = after.journal.filter((e) => e.id >= before.nextJournalId);
  const parts: string[] = [];
  for (const e of entries) {
    switch (e.kind) {
      case 'backup-delivered':
        parts.push(`le NAS a livré les ${CONTRACTS.backup.sizeGb} Go à ${formatHour(e.t)} (+${formatEur(e.amount ?? 0)})`);
        break;
      case 'backup-start':
        parts.push(`la sauvegarde a démarré à ${formatHour(e.t)}`);
        break;
      case 'backup-failed':
        parts.push(`la sauvegarde n'a pas été livrée à temps`);
        break;
      case 'tournament-start':
        parts.push(`le tournoi a commencé à ${formatHour(e.t)}`);
        break;
      case 'tournament-won':
        parts.push('la prime du tournoi est acquise (+80,00 €)');
        break;
      case 'tournament-lost':
        parts.push(`la prime du tournoi est perdue : ${e.text.replace(/^Prime du tournoi perdue : /, '').replace(/\.$/, '')}`);
        break;
      case 'saturation-start':
        parts.push(`la liaison a saturé ${formatGameTime(e.t)} pour ${e.client === 'gaming' ? 'les joueurs' : 'la sauvegarde'}`);
        break;
      case 'saturation-end':
        parts.push(`la saturation a cessé à ${formatHour(e.t)}`);
        break;
      case 'render-paused':
        parts.push(`le rendu s'est mis en pause à ${formatHour(e.t)}`);
        break;
      case 'render-resumed':
        parts.push(`le rendu a repris à ${formatHour(e.t)}`);
        break;
      case 'render-delivered':
        parts.push(`le rendu a été livré à ${formatHour(e.t)} (+${formatEur(e.amount ?? 0)})`);
        break;
      case 'render-failed':
        parts.push("le rendu n'a pas été terminé à temps");
        break;
      case 'offer-expired':
        parts.push(e.text.charAt(0).toLowerCase() + e.text.slice(1).replace(/\.$/, ''));
        break;
      case 'scenario-end':
        parts.push('le week-end est terminé : le bilan est prêt');
        break;
      default:
        break;
    }
  }
  const sentences: string[] = [];
  if (parts.length === 0) {
    sentences.push('Pendant ton absence, tout a tourné sans incident.');
  } else {
    sentences.push(`Pendant ton absence, ${parts[0]}.`);
    for (const p of parts.slice(1)) sentences.push(p.charAt(0).toUpperCase() + p.slice(1) + '.');
  }
  const revenue = totalRevenue(after) - totalRevenue(before);
  const expenses = totalExpenses(after) - totalExpenses(before);
  return { from: before.time, to: after.time, sentences, revenue, expenses, profitDelta: revenue - expenses };
}
