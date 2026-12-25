/**
 * Succès de carrière (lot 41) : conditions pures sur l'état de la partie.
 * Les succès obtenus sont gardés hors de la sauvegarde (session) et ne changent rien au jeu.
 */
import { ACHIEVEMENTS } from '../content/achievements';
import { MEGAPROJECTS } from '../content/career';
import { ARCHS, WEEKS_PER_YEAR, type LocationId } from '../content/hardware';
import { COMPANIES } from '../content/rivals';
import { calYear, megaprojectsDone, type GameState, type Product } from './engine';

export type EarnedAchievements = Record<string, { at: number; year: number }>;

const yearOf = (s: GameState, week: number) => s.startYear + Math.floor((week - 1) / WEEKS_PER_YEAR);
const released = (s: GameState) => s.products.filter((p) => p.releaseWeek !== null && (p.status === 'market' || p.status === 'retired'));
const units = (p: Product) => p.history.reduce((a, h) => a + h.units, 0);

const CHECKS: Record<string, (s: GameState) => boolean> = {
  prodige: (s) => released(s).some((p) => (p.score ?? 0) >= 10 && yearOf(s, p.releaseWeek!) < 1980),
  'sans-tache': (s) => calYear(s) >= 1990 && !s.products.some((p) => p.flaw === 'scandal'),
  milliardaire: (s) => calYear(s) < 1990 && s.cash >= 1_000_000_000 * 100,
  'campus-2000': (s) => s.ledger.some((e) => e.id === 'move:campus' && yearOf(s, e.week) < 2000),
  'best-seller': (s) => s.products.some((p) => units(p) >= 10_000_000),
  'touche-a-tout': (s) => new Set(released(s).map((p) => p.arch)).size >= ARCHS.length,
  saga: (s) => {
    const count = new Map<string, number>();
    for (const p of released(s)) count.set(p.line, (count.get(p.line) ?? 0) + 1);
    return Math.max(0, ...count.values()) >= 10;
  },
  equipe: (s) => s.staff.length >= 16,
  marches: (s) => {
    const h = s.bourse?.history ?? [];
    return h.length >= 5 && h.slice(-5).every((x) => x.met);
  },
  independance: (s) => s.bourse !== null && !s.bourse.listed,
  conquerant: (s) => COMPANIES.every((c) => s.subsidiaries.some((x) => x.company === c.id)),
  impossible: (s) => calYear(s) <= 2020 && megaprojectsDone(s).length === MEGAPROJECTS.length,
};

/** Succès remplis par l'état actuel. */
export function achievementsMet(s: GameState): string[] {
  return ACHIEVEMENTS.filter((a) => CHECKS[a.id]?.(s)).map((a) => a.id);
}

/** Succès remplis mais pas encore obtenus. */
export function newAchievements(s: GameState, earned: EarnedAchievements): string[] {
  return achievementsMet(s).filter((id) => !earned[id]);
}

/** Récapitulatif de la partie en cours. */
export function careerSummary(s: GameState) {
  const out = released(s);
  const best = [...out].sort((a, b) => (b.score ?? 0) - (a.score ?? 0) || units(b) - units(a))[0];
  const moves = s.ledger
    .filter((e) => e.id.startsWith('move:'))
    .map((e) => ({ location: e.id.split(':')[1] as LocationId, year: yearOf(s, e.week) }));
  return {
    firstRelease: out.length ? Math.min(...out.map((p) => yearOf(s, p.releaseWeek!))) : null,
    best: best ? { name: best.name, score: best.score ?? 0, year: yearOf(s, best.releaseWeek!) } : null,
    released: out.length,
    units: s.products.reduce((a, p) => a + units(p), 0),
    revenue: s.products.reduce((a, p) => a + p.history.reduce((t, h) => t + h.revenue, 0), 0),
    fans: s.fans,
    milestones: s.milestones.length,
    moves,
  };
}
