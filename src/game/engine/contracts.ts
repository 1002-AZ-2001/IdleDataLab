/** Contrats de clients (lot 5) : offres, travail de l'équipe et paiement. */
import type { LocationId } from '../../content/hardware';
import { CLIENTS, CONTRACT, CONTRACT_SIZES } from '../../content/business';
import { type Contract, type GameState, type Result, fail, done, clone, newId, log, post, inbox } from './state';
import { eur, num, calYear, seeded } from './format';
import { devProducts, locationDef, locIndex, needLocation, staffPoints, eraNow, clientDef } from './lookup';
import { bonus } from './bonus';
import { checkMilestones } from './career';

/** Montant de base (1970) mis à l'échelle de l'époque, arrondi à l'euro. */
export function money(s: GameState, base: number): number {
  return Math.round((base * eraNow(s) ** 0.6) / 100) * 100;
}

export function contractOffers(s: GameState): Contract[] {
  return s.contracts.filter((c) => c.status === 'offer');
}

export function activeContracts(s: GameState): Contract[] {
  return s.contracts.filter((c) => c.status === 'active');
}

/** Projets en cours : produits en développement et contrats acceptés. */
export function projectCount(s: GameState): number {
  return devProducts(s).length + activeContracts(s).length;
}

/** Raison pour laquelle aucun nouveau projet ne peut démarrer (null : c'est possible). */
export function projectLock(s: GameState): string | null {
  const par = locationDef(s.location).parallel;
  if (projectCount(s) < par) return null;
  return par > 1 ? `Déjà ${par} projets en cours.` : 'Un projet est déjà en cours.';
}

export const locAtLeast = (s: GameState, loc: LocationId) => locIndex(s.location) >= locIndex(loc);

/** Nouvelles offres : remplacent les anciennes, tirées d'une graine (semaine). */
export function refreshOffers(n: GameState): void {
  n.contracts = n.contracts.filter((c) => c.status !== 'offer');
  const year = calYear(n);
  const clients = CLIENTS.filter((c) => c.year <= year);
  const sizes = CONTRACT_SIZES.filter((z) => locAtLeast(n, z.location));
  const era = eraNow(n);
  const first = Math.floor(seeded(`offer:${n.week}`) * clients.length);
  for (let i = 0; i < Math.min(CONTRACT.offers, clients.length); i++) {
    const cl = clients[(first + i * 3) % clients.length];
    const z = sizes[Math.floor(seeded(`offer:${n.week}:${i}`) * sizes.length)];
    const pay = money(n, z.pay);
    n.contracts.push({
      id: newId(n, 'c'),
      client: cl.id,
      size: z.id,
      tech: Math.round(z.points * cl.tech * era),
      design: Math.round(z.points * cl.design * era),
      techDone: 0,
      designDone: 0,
      weeks: z.weeks,
      pay,
      penalty: Math.round((pay * CONTRACT.penalty) / 100) * 100,
      status: 'offer',
      offeredWeek: n.week,
      startWeek: null,
      dueWeek: null,
      dev: [],
    });
  }
}

/** Semaines nécessaires pour livrer ce contrat avec l'équipe actuelle (partagée avec les autres projets). */
export function contractWeeks(s: GameState, c: Contract): number {
  const team = staffPoints(s);
  const share = Math.max(1, projectCount(s) + (c.status === 'offer' ? 1 : 0));
  const mult = 1 + bonus(s, 'dev');
  const era = eraNow(s);
  const t = Math.max(1, Math.round((CONTRACT.founder * era + team.tech / share) * mult));
  const d = Math.max(1, Math.round((CONTRACT.founder * era + team.design / share) * mult));
  return Math.max(Math.ceil(Math.max(0, c.tech - c.techDone) / t), Math.ceil(Math.max(0, c.design - c.designDone) / d));
}

/** Raison pour laquelle une offre ne peut pas être acceptée (null : c'est possible). */
export function contractLock(s: GameState, c: Contract): string | null {
  if (c.status !== 'offer') return 'Cette offre n’est plus disponible.';
  const z = CONTRACT_SIZES.find((x) => x.id === c.size)!;
  if (!locAtLeast(s, z.location)) return needLocation(z.location);
  return projectLock(s);
}

export function acceptContract(s: GameState, cid: string): Result {
  const c0 = s.contracts.find((c) => c.id === cid);
  if (!c0) return fail('Contrat inconnu.');
  const lock = contractLock(s, c0);
  if (lock) return fail(lock);
  const n = clone(s);
  const c = n.contracts.find((x) => x.id === cid)!;
  c.status = 'active';
  c.startWeek = n.week;
  c.dueWeek = n.week + c.weeks;
  const cl = clientDef(c.client);
  log(n, `Contrat signé avec ${cl.label} : ${cl.job}, en ${c.weeks} semaines.`);
  checkMilestones(n);
  return done(n, `Contrat signé : ${cl.job} pour ${cl.label}.`);
}

export function abandonContract(s: GameState, cid: string): Result {
  const c0 = s.contracts.find((c) => c.id === cid);
  if (!c0 || c0.status !== 'active') return fail('Ce contrat n’est pas en cours.');
  const n = clone(s);
  failContract(n, n.contracts.find((x) => x.id === cid)!, 'abandonné');
  return done(n, `Contrat abandonné : pénalité de ${eur(c0.penalty)}.`);
}

function failContract(n: GameState, c: Contract, why: string): void {
  const cl = clientDef(c.client);
  c.status = 'failed';
  post(n, `${c.id}:penalite`, -c.penalty, 'charges', `Pénalité · ${cl.label}`);
  log(n, `Contrat ${why} (${cl.label}) : pénalité de ${eur(c.penalty)}.`);
  inbox(n, 'report', c.id, `Contrat ${why}`, [`${cl.label} : ${cl.job}.`, `Pénalité : ${eur(c.penalty)}.`]);
  trimContracts(n);
}

function trimContracts(n: GameState): void {
  const ended = n.contracts.filter((c) => c.status === 'done' || c.status === 'failed');
  const drop = new Set(ended.slice(0, Math.max(0, ended.length - CONTRACT.keep)).map((c) => c.id));
  if (drop.size) n.contracts = n.contracts.filter((c) => !drop.has(c.id));
}

/** Une semaine de travail sur chaque contrat : le fondateur et sa part de l'équipe. */
export function workContracts(n: GameState, deals: Contract[], projects: number, team: { tech: number; design: number }, devMult: number): void {
  const era = eraNow(n);
  for (const c of deals) {
    const t = Math.round((CONTRACT.founder * era + team.tech / projects) * devMult);
    const d = Math.round((CONTRACT.founder * era + team.design / projects) * devMult);
    c.techDone += t;
    c.designDone += d;
    n.rp += CONTRACT.research;
    c.dev.push({ week: n.week, tech: t, design: d, research: CONTRACT.research });
    if (c.dev.length > 20) c.dev.splice(0, c.dev.length - 20);
    const cl = clientDef(c.client);
    if (c.techDone >= c.tech && c.designDone >= c.design) {
      c.status = 'done';
      const fans = CONTRACT.fans[c.size];
      post(n, `${c.id}:paie`, c.pay, 'vente', `Contrat · ${cl.label}`);
      n.fans += fans;
      log(n, `Contrat livré à ${cl.label} : ${eur(c.pay)}, +${num(fans)} fans.`);
      inbox(n, 'report', c.id, 'Contrat livré', [`${cl.label} : ${cl.job}.`, `Paiement : ${eur(c.pay)}`, `+${num(fans)} fans`]);
      trimContracts(n);
    } else if (n.week + 1 >= (c.dueWeek ?? 0)) {
      failContract(n, c, 'raté');
    }
  }
}
