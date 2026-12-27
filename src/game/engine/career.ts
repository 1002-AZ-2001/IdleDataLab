/** Carrière : jalons, investissements et routes d'export (lots 7 et 22). */
import { UPGRADES, type ArchId } from '../../content/hardware';
import { CAREER, INVESTMENTS, MEGAPROJECTS, MILESTONES, type InvestmentDef, type MilestoneDef } from '../../content/career';
import { RIVAL } from '../../content/rivals';
import { ROUTES } from '../../content/business';
import { type GameState, type Result, fail, done, clone, log, post, inbox } from './state';
import { eur, num, dateOf, calYear } from './format';
import { archDef, locationDef, locIndex, needLocation, investmentDef } from './lookup';
import { bonus, megaprojectsDone, fabOf } from './bonus';
import { anonRivals, isSubsidiary, rivalUnits, reputationOf, groupLines } from './rivals';

const released = (s: GameState) => s.products.filter((p) => p.status === 'market' || p.status === 'retired');

/** Part de chaque architecture où tu as vendu, sur les dernières semaines (tes unités / toutes les unités). */
export function archShares(s: GameState): Map<ArchId, number> {
  const from = Math.max(1, s.week - RIVAL.shareWeeks);
  const mine = new Map<ArchId, number>();
  for (const p of s.products) {
    // L’historique est chronologique, y compris après un import.
    for (let i = p.history.length - 1; i >= 0; i--) {
      const h = p.history[i];
      if (h.week < from) break;
      if (h.week < s.week) mine.set(p.arch, (mine.get(p.arch) ?? 0) + h.units);
    }
  }
  const out = new Map<ArchId, number>();
  for (const [arch, units] of mine) {
    // Ventes concurrentes de chaque semaine de la fenêtre, même celles où tu ne vendais pas encore (même formule que tick).
    const a = archDef(arch);
    let rivals = 0;
    for (let w = from; w < s.week; w++) rivals += anonRivals(a, dateOf(w).year) + s.rivals.filter((r) => r.arch === arch).reduce((t, r) => t + rivalUnits(r, w), 0);
    out.set(arch, units + rivals ? units / (units + rivals) : 0);
  }
  return out;
}

function milestoneValue(s: GameState, id: string): number {
  // Beaucoup de jalons ne dépendent que d’un compteur de l’entreprise.
  switch (id) {
    case 'premier-produit':
    case 'produits-10':
    case 'produits-50':
      return released(s).length;
    case 'note-8':
    case 'note-9':
      return Math.max(0, ...released(s).map((p) => p.score ?? 0));
    case 'note-10':
      return released(s).filter((p) => (p.score ?? 0) >= 10).length;
    case 'cash-100k':
    case 'cash-1m':
    case 'cash-10m':
    case 'cash-100m':
      return s.cash;
    case 'fans-10k':
    case 'fans-100k':
    case 'fans-1m':
      return s.fans;
    case 'part-25':
    case 'part-75':
      return Math.floor(Math.max(0, ...archShares(s).values()) * 100);
    case 'archs-5':
      return new Set(released(s).map((p) => p.arch)).size;
    case 'atelier':
    case 'usine':
      return locIndex(s.location);
    case 'equipe-8':
      return s.staff.length;
    case 'recherches-25':
      return s.researched.length;
    case 'contrats-10':
      return s.ledger.filter((e) => e.id.endsWith(':paie')).length;
    case 'stands-5':
      return s.ledger.filter((e) => e.id.endsWith(':stand')).length;
    case 'gamme-3':
    case 'gamme-5':
      return Math.max(0, ...[...groupLines(released(s)).values()].map(group => group.length));
    case 'gamme-rep-8':
      return Math.round(Math.max(0, ...[...groupLines(released(s)).values()].map(group => reputationOf(group) ?? 0)) * 10);
    case 'invest-1':
    case 'invest-tous':
      return s.investments.length;
    case 'chantier-1':
    case 'chantiers-3':
    case 'chantiers-6':
      return megaprojectsDone(s).length;
    default:
      return 0;
  }
}

export function milestoneDef(id: string): MilestoneDef {
  return MILESTONES.find((m) => m.id === id)!;
}

/** Progression d'un jalon : valeur actuelle et valeur à atteindre. */
export function milestoneProgress(s: GameState, id: string): { value: number; target: number } {
  return { value: milestoneValue(s, id), target: milestoneDef(id).target };
}

export function milestoneReached(s: GameState, id: string): boolean {
  const p = milestoneProgress(s, id);
  return p.value >= p.target;
}

/** Texte d'une récompense : « +2 000 fans », « +20 000 € ». */
export function rewardText(m: MilestoneDef): string {
  return [m.reward.cash ? `+${eur(m.reward.cash)}` : '', m.reward.fans ? `+${num(m.reward.fans)} fans` : ''].filter(Boolean).join(' · ');
}

/** Jalons atteints : date, récompense unique, journal et nouvelle non bloquante. */
export function checkMilestones(n: GameState): void {
  for (const m of MILESTONES) {
    if (n.milestones.some((x) => x.id === m.id) || !milestoneReached(n, m.id)) continue;
    n.milestones.push({ id: m.id, week: n.week });
    if (m.reward.cash) post(n, `ms:${m.id}`, m.reward.cash, 'vente', `Jalon · ${m.label}`);
    if (m.reward.fans) n.fans += m.reward.fans;
    log(n, `Jalon atteint : ${m.label}${rewardText(m) ? ` (${rewardText(m)})` : ''}.`);
    const old = n.inbox.filter((i) => i.kind === 'milestone');
    if (old.length >= CAREER.news) n.inbox = n.inbox.filter((i) => i !== old[0]);
    inbox(n, 'milestone', `ms:${m.id}`, `Jalon atteint : ${m.label}`, rewardText(m) ? [rewardText(m)] : []);
  }
}

/** Jalons déjà vrais au chargement d'une partie d'avant la 0.16 : marqués, sans récompense. */
export function retroMilestones(s: GameState): GameState['milestones'] {
  return MILESTONES.filter((m) => milestoneReached(s, m.id)).map((m) => ({ id: m.id, week: s.week, retro: true }));
}

/** Pourquoi un investissement n'est pas encore possible (null : possible, hors argent). */
export function investmentLock(s: GameState, def: InvestmentDef): string | null {
  if (locIndex(s.location) < locIndex(def.location)) return needLocation(def.location);
  if (def.year && calYear(s) < def.year) return `Apparaît en ${def.year}.`;
  if (def.fans && s.fans < def.fans) return `Il faut ${num(def.fans)} fans.`;
  return null;
}

/** Entretien hebdomadaire des investissements actifs. */

/** Pourquoi une route d'export ne peut pas s'ouvrir (null : possible, hors argent). */
export function routeLock(s: GameState, id: string): string | null {
  const r = ROUTES.find((x) => x.id === id);
  if (!r) return 'Route inconnue.';
  if (locIndex(s.location) < locIndex(r.location)) return needLocation(r.location);
  if (s.fans < r.fans) return `Il faut ${num(r.fans)} fans.`;
  return null;
}

export function openRoute(s: GameState, id: string): Result {
  const r = ROUTES.find((x) => x.id === id);
  if (!r) return fail('Route inconnue.');
  if (s.routes.includes(id)) return fail('Route déjà ouverte.');
  const lock = routeLock(s, id);
  if (lock) return fail(lock);
  if (s.cash < r.setup) return fail(`Il manque ${eur(r.setup - s.cash)}.`);
  const n = clone(s);
  // Rang de cette ouverture (une route fermée puis rouverte repaie sa mise en place) : écriture unique.
  const k = n.ledger.filter((e) => e.id.startsWith(`route:${id}:`)).length + 1;
  post(n, `route:${id}:${k}`, -r.setup, 'investissement', `Logistique · ${r.label}`);
  n.routes.push(id);
  log(n, `${r.label} : ouverte (${eur(r.setup)}, ${eur(r.weekly)} par semaine).`);
  return done(n, `Route ouverte · ${r.label} : ventes +${Math.round(r.bonus * 100)} %.`);
}

export function closeRoute(s: GameState, id: string): Result {
  const r = ROUTES.find((x) => x.id === id);
  if (!r || !s.routes.includes(id)) return fail('Route non ouverte.');
  const n = clone(s);
  n.routes = n.routes.filter((x) => x !== id);
  log(n, `${r.label} : fermée.`);
  return done(n, `Route fermée · ${r.label}.`);
}

/** Entretien hebdomadaire des routes ouvertes. */
export function routesUpkeep(s: GameState): number {
  const base = ROUTES.filter((r) => s.routes.includes(r.id)).reduce((t, r) => t + r.weekly, 0);
  return Math.round(base * Math.max(0, 1 + bonus(s, 'routeCost')));
}

/** Bonus de ventes des routes ouvertes pour un produit en vente depuis `age` semaines (le bateau arrive plus tard). */
export function exportBoost(s: GameState, age: number): number {
  const shift = bonus(s, 'shipDelay');
  const extra = bonus(s, 'export');
  // `delay` est la semaine de vente (1re = âge 0) à partir de laquelle la route agit : bateau dès la 6e semaine, soit l'âge 5.
  const from = (r: (typeof ROUTES)[number]) => (r.delay ? Math.max(0, r.delay + shift - 1) : 0);
  return 1 + ROUTES.filter((r) => s.routes.includes(r.id) && age >= from(r)).reduce((t, r) => t + r.bonus + extra, 0);
}

/** Redevances des brevets pour une semaine : unités vendues par les concurrents (hors filiales) × redevance de la catégorie. */
export function patentIncome(s: GameState, week: number): number {
  const patents = UPGRADES.filter((u) => u.effect === 'patent' && s.researched.includes(`up:${u.id}`));
  if (!patents.length) return 0;
  let total = 0;
  for (const r of s.rivals) {
    if (isSubsidiary(s, r.company, r.week)) continue;
    const cat = archDef(r.arch).category;
    const fee = patents.filter((u) => u.target === cat).reduce((t, u) => t + u.value, 0);
    if (fee) total += rivalUnits(r, week) * fee;
  }
  return Math.round(total);
}

export function weeklyUpkeep(s: GameState): number {
  return INVESTMENTS.filter((i) => s.investments.includes(i.id)).reduce((a, i) => a + i.upkeep, 0);
}

export function buyInvestment(s: GameState, id: string): Result {
  const def = investmentDef(id);
  if (!def) return fail('Investissement inconnu.');
  if (s.investments.includes(id)) return fail('Déjà acquis.');
  const lock = investmentLock(s, def);
  if (lock) return fail(lock);
  if (s.cash < def.price) return fail('Pas assez d’argent.');
  const n = clone(s);
  const k = (n.bought[id] ?? 0) + 1;
  n.bought[id] = k;
  post(n, k === 1 ? `inv:${id}` : `inv:${id}:${k}`, -def.price, 'investissement', `Investissement · ${def.label}`);
  const fab = fabOf(n);
  n.investments.push(id);
  rescaleFab(n, fab);
  log(n, `Investissement : ${def.label} (${eur(def.price)}, entretien ${eur(def.upkeep)} par semaine).`);
  checkMilestones(n);
  return done(n, `${def.label} : c’est fait. Entretien : ${eur(def.upkeep)} par semaine.`);
}

/** Un investissement de fabrication change aussi le coût des produits déjà en vente (l'historique ne bouge pas). */
export function rescaleFab(n: GameState, before: number): void {
  const after = fabOf(n);
  if (after === before) return;
  for (const p of n.products) if (p.status === 'market') p.unitCost = Math.round((p.unitCost * after) / before);
}

/** Arrête un investissement : plus d'entretien ni de bonus, le prix n'est pas remboursé. */
export function stopInvestment(s: GameState, id: string): Result {
  const def = investmentDef(id);
  if (!def || !s.investments.includes(id)) return fail('Investissement inactif.');
  const n = clone(s);
  const fab = fabOf(n);
  n.investments = n.investments.filter((x) => x !== id);
  rescaleFab(n, fab);
  log(n, `Investissement arrêté : ${def.label}.`);
  return done(n, `${def.label} arrêté.`);
}

/** Le jalon non atteint le plus avancé. */
export function nextMilestone(s: GameState): { def: MilestoneDef; value: number; target: number } | null {
  let best: { def: MilestoneDef; value: number; target: number } | null = null;
  for (const def of MILESTONES) {
    if (s.milestones.some((x) => x.id === def.id)) continue;
    const p = milestoneProgress(s, def.id);
    if (p.value >= p.target) continue;
    if (!best || p.value / p.target > best.value / best.target) best = { def, ...p };
  }
  return best;
}

/** Jalon atteignable sans changer de lieu. */
function milestoneOpen(s: GameState, id: string): boolean {
  const invest = INVESTMENTS.filter((d) => !investmentLock(s, d)).length;
  switch (id) {
    case 'atelier':
    case 'usine':
      return false;
    case 'equipe-8':
      return locationDef(s.location).seats >= milestoneDef(id).target;
    case 'invest-1':
    case 'invest-tous':
      return invest >= milestoneDef(id).target;
    case 'chantier-1':
    case 'chantiers-3':
    case 'chantiers-6':
      return MEGAPROJECTS.filter((d) => calYear(s) >= d.year && locIndex(s.location) >= locIndex(d.location)).length >= milestoneDef(id).target;
    default:
      return true;
  }
}

/** Jalons proches qui rapportent des fans (lot 51) : trois au plus, le plus avancé d'abord, une ligne gardée pour les gammes. */
export function fanMilestones(s: GameState): { def: MilestoneDef; value: number; target: number }[] {
  // Le premier investissement avance avec la caisse, pas avec un compteur qui reste à 0.
  const cheapest = Math.min(...INVESTMENTS.filter((d) => !investmentLock(s, d)).map((d) => d.price));
  const share = (x: { def: MilestoneDef; value: number; target: number }) => (x.def.id === 'invest-1' ? Math.min(1, s.cash / cheapest) : x.value / x.target);
  const all = MILESTONES.filter((def) => def.reward.fans && !s.milestones.some((x) => x.id === def.id) && milestoneOpen(s, def.id))
    .map((def) => ({ def, ...milestoneProgress(s, def.id) }))
    .filter((x) => x.value < x.target)
    .sort((a, b) => share(b) - share(a));
  // Une gamme à peine commencée resterait en bas de la liste, alors qu'elle change le plus l'attente.
  const top = all.slice(0, 3);
  const line = all.find((x) => x.def.id === 'gamme-5');
  return line && !top.includes(line) ? [...top.slice(0, 2), line] : top;
}
