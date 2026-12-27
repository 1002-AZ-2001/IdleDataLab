/** La semaine : tout ce qui avance quand le temps passe. */
import { FAN, RESEARCH, SALES_CURVE, partsOf, RESEARCH_FAMILIES, MARKET } from '../../content/hardware';
import { PLATFORMS } from '../../content/platforms';
import { CANNIBAL, RIVAL } from '../../content/rivals';
import { FLAW } from '../../content/events';
import { currentExclusive, exclusiveSales } from '../exclusives';
import { companionSales } from '../companion';
import { inkClients, inkWeek } from '../ink';
import { platformSales } from '../platforms';
import { CONTRACT } from '../../content/business';
import { type Product, type GameState, type Result, fail, done, clone, log, post, inbox } from './state';
import { num, dateOf, calYear } from './format';
import { archDef, devProducts, locationDef, weeklyCosts, staffPoints, eraOf } from './lookup';
import { archiveLedger } from './archive';
import { bonus, megaprojectDef, megaprojectsDone, bonusFor, slotTechOf } from './bonus';
import { reviewBourse } from './bourse';
import { advancePlatforms, advanceExclusives } from './platform';
import { payMegaprojects } from './projects';
import { researchPerWeek, partCost } from './research';
import { phaseWeeks, phaseIndex } from './phases';
import { phasePoints, weekPoints, review } from './develop';
import { inkCostOf } from './parts';
import { salePrice, cannibalizedBy, retire } from './sale';
import { seasonFactor, priceDemand, fanBoost, fanBuyers, marketCurve, audienceSize, hypeBoost } from './market';
import { warrantyDef, advanceFlaws } from './flaws';
import { unlockArchs } from './move';
import { activeContracts, refreshOffers, workContracts } from './contracts';
import { announceShows, holdShows } from './shows';
import { anonRivals, subsidiaryIncome, drawRivals, releaseRivals, rivalPressure, rivalUnits } from './rivals';
import { marketMult, shortageFactor, updateEvents } from './events';
import { checkMilestones, routesUpkeep, exportBoost, patentIncome, weeklyUpkeep } from './career';

/** Fait passer une semaine : développement, ventes, fans, charges. */
export function tick(s: GameState): Result {
  if (s.weeks.includes(s.week)) return fail('Semaine déjà traitée.');
  const n = clone(s);
  n.weeks.push(n.week);
  if (n.weeks.length > 400) n.weeks.splice(0, n.weeks.length - 400);
  const yearBefore = dateOf(n.week).year;

  // Développement : une semaine de travail dans la phase en cours ; l'équipe se partage entre les produits actifs.
  const active = devProducts(n).filter((p) => p.status === 'conception' || p.status === 'prototype' || p.status === 'finitions');
  const deals = activeContracts(n);
  const projects = active.length + deals.length;
  const team = staffPoints(n);
  const devMult = 1 + bonus(n, 'dev');
  // Les chercheurs travaillent chaque semaine, même sans produit en cours.
  n.rp += researchPerWeek(n).staff;
  // Les produits finis la même semaine sont notés face aux mêmes attentes ; le record est mis à jour après.
  const finished: Product[] = [];
  for (const p of active) {
    const ph = phaseIndex(p);
    const weeks = phaseWeeks(p, ph);
    const { tech: t, design: d } = weekPoints(phasePoints(p, ph, eraOf(n, p), slotTechOf(n)), weeks, p.phaseWeek, team, ph, projects, devMult);
    const r = Math.round(RESEARCH.dev[ph] * (1 + bonus(n, 'rp')));
    p.tech += t;
    p.design += d;
    n.rp += r;
    p.dev.push({ week: n.week, tech: t, design: d, research: r });
    p.phaseWeek += 1;
    if (p.phaseWeek >= weeks) {
      p.phaseWeek = 0;
      if (p.status === 'conception') p.status = 'needHardware';
      else if (p.status === 'prototype') p.status = 'needStyle';
      else finished.push(p);
    }
  }
  for (const p of finished) review(n, p);
  workContracts(n, deals, projects, team, devMult);
  holdShows(n);
  // Record ramené à la taille d'un projet normal : un grand projet ne pénalise pas le produit suivant.
  for (const p of finished) n.best = Math.max(n.best, Math.round((p.tech + p.design) / archDef(p.arch).weeksMult));

  // Ventes.
  const year = dateOf(n.week).year;
  for (const q of n.products.filter((x) => x.status === 'market' && x.releaseWeek !== null && x.releaseWeek <= n.week)) {
    if (q.history.some((h) => h.week === n.week)) continue;
    const a = archDef(q.arch);
    const age = n.week - q.releaseWeek!;
    const boost = fanBoost(n.fans) * (1 + bonus(n, 'sales'));
    const demand = priceDemand(q);
    const cannibal = cannibalizedBy(n, q) ? CANNIBAL : 1;
    const exclu = exclusiveSales(n, q.arch);
    const platform = 1 + platformSales(n, q.arch) + exclu;
    q.acc += a.market * MARKET.boost * marketCurve(q.arch, calYear(n)) * audienceSize(q.arch, q.audience) * marketMult(n, q.arch) * ((q.score ?? 1) / 6) ** 2 * demand * cannibal * boost * (SALES_CURVE[age] ?? 0) * hypeBoost(q, age) * exportBoost(n, age) * (1 + bonusFor(n, 'audience', q.audience) + bonusFor(n, 'catSales', a.category)) * rivalPressure(n, q, n.week) * q.lineBonus * (q.flaw === 'scandal' ? FLAW.scandalSales : 1) * seasonFactor(n.week) * (1 + warrantyDef(q.warranty).sales) * platform * (1 + companionSales(n, q.arch));
    const base = Math.floor(q.acc + 1e-9);
    q.acc = Math.max(0, q.acc - base);
    const fan = fanBuyers(n, q, age);
    const units = base + fan;
    q.fanUnits += fan;
    const revenue = units * salePrice(q);
    const unitCost = Math.round(q.unitCost * shortageFactor(n, q));
    const cost = units * unitCost;
    if (exclu > 0) {
      // Part des ventes due au titre exclusif : pour le bilan, hors trésorerie.
      const deal = currentExclusive(n, PLATFORMS.find((d) => d.boosts.includes(q.arch))!.id)!;
      deal.gain += Math.round((base * exclu * (salePrice(q) - unitCost)) / platform);
    }
    const r = anonRivals(a, year) + n.rivals.filter((x) => x.arch === q.arch).reduce((t, x) => t + rivalUnits(x, n.week), 0);
    if (units) {
      post(n, `${q.id}:w${n.week}:vente`, revenue, 'vente', `Ventes · ${q.name} (${units})`);
      if (cost) post(n, `${q.id}:w${n.week}:fab`, -cost, 'fabrication', `Fabrication · ${q.name}`);
    }
    q.history.push({ week: n.week, units, revenue, cost, rivals: r });
    const f = Math.round(base * Math.max(0, (q.score ?? 0) - 5) * FAN.perUnit);
    q.fansGained += f;
    n.fans += f;
    if (age + 1 >= SALES_CURVE.length) retire(n, q);
  }
  const ink = n.products.reduce((t, p) => (inkClients(p, n.week) ? t + inkWeek(p, inkCostOf(p), n.week) : t), 0);
  if (ink > 0) post(n, `encre:${n.week}`, ink, 'vente', 'Encre');
  advanceFlaws(n);
  const subs = n.subsidiaries.reduce((t, x) => t + subsidiaryIncome(n, x.company, n.week), 0);
  if (subs > 0) post(n, `filiales:${n.week}`, subs, 'vente', 'Filiales');
  const royalties = patentIncome(n, n.week);
  if (royalties > 0) post(n, `brevets:${n.week}`, royalties, 'vente', 'Brevets');
  advancePlatforms(n);
  const costs = weeklyCosts(n);
  post(n, `w${n.week}:charges`, -costs.rent, 'charges', `Loyer · ${locationDef(n.location).label}`);
  if (costs.salaries) post(n, `w${n.week}:salaires`, -costs.salaries, 'charges', `Salaires · ${n.staff.length} employé(s)`);
  const upkeep = weeklyUpkeep(n);
  if (upkeep) post(n, `w${n.week}:entretien`, -upkeep, 'charges', `Entretien · ${n.investments.length} investissement(s)`);
  const logistics = routesUpkeep(n);
  if (logistics) post(n, `w${n.week}:logistique`, -logistics, 'charges', `Logistique · ${n.routes.length} route(s)`);
  payMegaprojects(n);
  checkMilestones(n);
  n.week += 1;
  if ((n.week - 1) % CONTRACT.every === 0) refreshOffers(n);
  drawRivals(n, n.week + RIVAL.notice);
  releaseRivals(n);
  advanceExclusives(n);
  updateEvents(n);
  announceShows(n);
  unlockArchs(n);
  if (dateOf(n.week).year > yearBefore) {
    archiveLedger(n);
    reviewBourse(n);
    for (const id of megaprojectsDone(n)) n.fans += megaprojectDef(id)?.yearlyFans ?? 0;
    const y = calYear(n);
    const fresh = RESEARCH_FAMILIES.flatMap((sl) => partsOf(sl, y).filter((c) => c.year === y).map((c) => `${sl.label} : ${c.label} (${num(partCost(c))} pts)`));
    log(n, `${y}.${fresh.length ? ` Nouveaux composants à rechercher : ${fresh.length}.` : ''}`);
    if (fresh.length) inbox(n, 'unlock', null, `${y} : nouveaux composants à rechercher`, [...fresh, 'Débloque-les depuis l’onglet Recherche du bureau.']);
  }
  return done(n);
}
