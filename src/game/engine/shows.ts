/** Campagnes, salons et tournées (lots 5 et 51). */
import { WEEKS_PER_MONTH, WEEKS_PER_YEAR } from '../../content/hardware';
import { CAMPAIGNS, HYPE, SHOWS, STANDS, TOUR, type CampaignDef, type StandDef, type StandId } from '../../content/business';
import { type Product, type GameState, type Result, fail, done, clone, log, post, inbox, getP } from './state';
import { eur, num, dateOf, dateLabel, calYear } from './format';
import { DEV, devProducts, locationDef, needLocation, nextLocation } from './lookup';
import { money, locAtLeast } from './contracts';
import { checkMilestones } from './career';

function campaignLock(s: GameState, p: Product, def: CampaignDef, cost: number): string | null {
  if (!DEV.includes(p.status)) return 'Seulement pendant le développement.';
  if (p.status === 'review') return 'Trop tard : le produit est déjà noté.';
  if (calYear(s) < def.year) return `Apparaît en ${def.year}.`;
  if (p.campaigns.includes(def.id)) return 'Déjà faite pour ce produit.';
  if (p.hype >= HYPE.max) return 'La hype est déjà au maximum.';
  if (s.cash < cost) return `Il manque ${eur(cost - s.cash)}.`;
  return null;
}

export function campaignsFor(s: GameState, p: Product): { def: CampaignDef; cost: number; lock: string | null }[] {
  return CAMPAIGNS.map((def) => {
    const cost = money(s, def.cost);
    return { def, cost, lock: campaignLock(s, p, def, cost) };
  });
}

export function buyCampaign(s: GameState, pid: string, cid: string): Result {
  const p0 = s.products.find((p) => p.id === pid);
  const def = CAMPAIGNS.find((c) => c.id === cid);
  if (!p0 || !def) return fail('Campagne inconnue.');
  const cost = money(s, def.cost);
  const lock = campaignLock(s, p0, def, cost);
  if (lock) return fail(lock);
  const n = clone(s);
  const p = getP(n, pid);
  p.campaigns.push(def.id);
  p.hype = Math.min(HYPE.max, p.hype + def.hype);
  post(n, `${pid}:pub:${def.id}`, -cost, 'dev', `${def.label} · ${p.name}`);
  log(n, `${def.label} pour « ${p.name} » : hype ${p.hype}.`);
  return done(n, `${def.label} lancée : hype ${p.hype}/100.`);
}

/** Semaine de jeu du salon cette année-là (null : pas d'édition, ou avant le début de la partie). */
export function showWeek(s: GameState, showId: string, year: number): number | null {
  const sh = SHOWS.find((x) => x.id === showId);
  if (!sh || year < sh.from || (sh.to !== null && year > sh.to)) return null;
  const w = (year - s.startYear) * WEEKS_PER_YEAR + (sh.month - 1) * WEEKS_PER_MONTH + 1;
  return w >= 1 ? w : null;
}

/** Annonce les salons qui ont lieu dans `HYPE.showNotice` semaines (une fois chacun). */
export function announceShows(n: GameState): void {
  const target = n.week + HYPE.showNotice;
  const year = n.startYear + dateOf(target).year - 1;
  for (const sh of SHOWS) {
    if (showWeek(n, sh.id, year) !== target) continue;
    const key = `show:${sh.id}:${year}`;
    if (n.seen.includes(key)) continue;
    n.seen.push(key);
    inbox(n, 'show', key, `Salon ${sh.label} ${year}`, [
      sh.blurb,
      `Il ouvre dans ${HYPE.showNotice} semaines (${dateLabel(target, n.startYear)}).`,
      'Un stand fait monter la hype de tes produits en cours et t’apporte des fans.',
    ]);
  }
}

/** Salon et semaine d'une clé `show:<salon>:<année>`. */
export function showOf(s: GameState, key: string): { label: string; week: number } | null {
  const [, id, y] = key.split(':');
  const sh = SHOWS.find((x) => x.id === id);
  const week = sh ? showWeek(s, sh.id, Number(y)) : null;
  return sh && week !== null ? { label: `${sh.label} ${y}`, week } : null;
}

function standLock(s: GameState, def: StandDef, cost: number): string | null {
  if (!locAtLeast(s, def.location)) return needLocation(def.location);
  if (s.cash < cost) return `Il manque ${eur(cost - s.cash)}.`;
  return null;
}

export function standsFor(s: GameState): { def: StandDef; cost: number; lock: string | null }[] {
  return STANDS.map((def) => {
    const cost = money(s, def.cost);
    return { def, cost, lock: standLock(s, def, cost) };
  });
}

/** Réserve un stand pour le salon annoncé par ce message ; l'effet a lieu la semaine du salon. */
export function bookShow(s: GameState, iid: string, standId: StandId): Result {
  const item = s.inbox.find((i) => i.id === iid && i.kind === 'show');
  const def = STANDS.find((x) => x.id === standId);
  if (!item || !item.ref || !def) return fail('Salon inconnu.');
  const sh = showOf(s, item.ref);
  if (!sh || sh.week <= s.week) return fail('Ce salon est passé.');
  if (s.shows.some((b) => b.key === item.ref)) return fail('Un stand est déjà réservé.');
  const cost = money(s, def.cost);
  const lock = standLock(s, def, cost);
  if (lock) return fail(lock);
  const n = clone(s);
  post(n, `${item.ref}:stand`, -cost, 'dev', `${def.label} · ${sh.label}`);
  n.shows.push({ key: item.ref, week: sh.week, stand: def.id, done: false });
  if (n.shows.length > 30) n.shows.splice(0, n.shows.length - 30);
  n.inbox = n.inbox.filter((i) => i.id !== iid);
  log(n, `${def.label} réservé au salon ${sh.label}.`);
  checkMilestones(n);
  return done(n, `${def.label} réservé : rendez-vous au salon ${sh.label}.`);
}

/** Tournées déjà parties (lot 51) : le grand livre suffit, rien d'autre n'est sauvegardé. */
const tours = (s: GameState) => s.ledger.filter((e) => e.id.startsWith('tournee:'));

/** Prochaine tournée : le produit en vente le mieux noté qui n'est pas encore parti. */
export function tourOffer(s: GameState): { product: Product; cost: number; fans: number } | null {
  const gone = new Set(tours(s).map((e) => e.id));
  const product = s.products
    .filter((p) => p.status === 'market' && (p.score ?? 0) >= TOUR.minScore && !gone.has(`tournee:${p.id}`))
    .reduce<Product | null>((best, p) => (!best || p.score! > best.score! ? p : best), null);
  return product && { product, cost: money(s, TOUR.cost), fans: Math.round(product.score! ** 2 * TOUR.perScore2) };
}

/** Pourquoi aucune tournée ne peut partir (null : possible). */
export function tourLock(s: GameState): string | null {
  const next = nextLocation(s);
  if (s.location !== TOUR.location || !next) return `Les tournées partent de l’${locationDef(TOUR.location).label.toLowerCase()}.`;
  if (s.fans >= next.fans) return 'Tu as déjà assez de fans pour l’usine.';
  const wait = Math.max(0, ...tours(s).map((e) => e.week + TOUR.every - s.week));
  if (wait) return `Prochain départ dans ${wait} semaine${wait > 1 ? 's' : ''}.`;
  const offer = tourOffer(s);
  if (!offer) {
    const good = s.products.some((p) => p.status === 'market' && (p.score ?? 0) >= TOUR.minScore);
    return good ? 'Tes produits en vente ont déjà tourné : sors-en un nouveau.' : `Il faut un produit en vente noté au moins ${TOUR.minScore}.`;
  }
  return s.cash < offer.cost ? `Il manque ${eur(offer.cost - s.cash)}.` : null;
}

export function startTour(s: GameState): Result {
  const lock = tourLock(s);
  const offer = tourOffer(s);
  if (lock || !offer) return fail(lock ?? 'Aucun produit à présenter.');
  const n = clone(s);
  const { product, cost, fans } = offer;
  post(n, `tournee:${product.id}`, -cost, 'dev', `Tournée · ${product.name}`);
  n.fans += fans;
  log(n, `« ${product.name} » part en tournée : +${num(fans)} fans.`);
  checkMilestones(n);
  return done(n, `« ${product.name} » en tournée : +${num(fans)} fans.`);
}

/** Les salons de la semaine : hype pour les produits en cours, fans pour l'entreprise. */
export function holdShows(n: GameState): void {
  for (const b of n.shows.filter((x) => x.week === n.week && !x.done)) {
    const def = STANDS.find((x) => x.id === b.stand)!;
    const sh = showOf(n, b.key);
    const dev = devProducts(n);
    for (const p of dev) p.hype = Math.min(HYPE.max, p.hype + def.hype);
    n.fans += def.fans;
    b.done = true;
    log(n, `Salon ${sh?.label ?? ''} : +${num(def.fans)} fans${dev.length ? `, hype +${def.hype} pour ${dev.map((p) => `« ${p.name} »`).join(' et ')}` : ''}.`);
  }
}
