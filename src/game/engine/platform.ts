/** Plateformes et exclusivités (lots 44 et 46) : commissions, signatures et avancée de la semaine. */
import { FEES, PLATFORM, PLATFORMS, type PlatformFee, type PlatformId } from '../../content/platforms';
import { EXCLUSIVE, STUDIOS, TITLES } from '../../content/exclusives';
import { currentExclusive, exclusivePrice, exclusiveScore, scoreBoost, studioDef, yearlyMargin } from '../exclusives';
import { catalogueTarget, nextCatalogue, platformBase, platformDef, weeklyCommission } from '../platforms';
import { type GameState, type Result, fail, done, clone, newId, log, post, inbox } from './state';
import { eur, num, shortEur, dateLabel, calYear, seeded } from './format';

/** Raison qui empêche de changer la commission d'une plateforme, ou null. */
export function platformFeeLock(s: GameState, id: PlatformId): string | null {
  const p = s.platforms[id];
  if (p.openWeek === null) return `La plateforme ${platformDef(id).label} est fermée : elle ouvre ${platformDef(id).need}.`;
  if (p.feeWeek !== null && s.week < p.feeWeek + PLATFORM.every) return `Prochain changement possible : ${dateLabel(p.feeWeek + PLATFORM.every, s.startYear)}.`;
  return null;
}

export function setPlatformFee(s: GameState, id: PlatformId, fee: PlatformFee): Result {
  const lock = platformFeeLock(s, id);
  if (lock) return fail(lock);
  if (!FEES.includes(fee)) return fail('Commission inconnue.');
  if (s.platforms[id].fee === fee) return fail(`La commission est déjà à ${fee} %.`);
  const n = clone(s);
  n.platforms[id] = { ...n.platforms[id], fee, feeWeek: n.week };
  log(n, `Plateforme ${platformDef(id).label} : commission à ${fee} %.`);
  return done(n, `Commission de la plateforme ${platformDef(id).label} : ${fee} %.`);
}

/** Semaine des plateformes : ouverture, commission sur le catalogue du début de semaine, puis catalogue suivant. */
export function advancePlatforms(n: GameState): void {
  const year = calYear(n);
  let total = 0;
  for (const def of PLATFORMS) {
    const p = n.platforms[def.id];
    if (p.openWeek === null) {
      if (year < def.year || !n.products.some((x) => def.base.includes(x.arch) && (x.status === 'market' || x.status === 'retired'))) continue;
      p.openWeek = n.week;
      const title = `Plateforme ${def.label} ouverte`;
      inbox(n, 'event', `plateforme:${def.id}`, title, [`D’autres studios vendent sur tes appareils : tu touches ${p.fee} % de commission.`, 'Règle la commission dans l’onglet Marché.']);
      log(n, `${title} : commission à ${p.fee} %.`);
    }
    const base = platformBase(n, def.id);
    total += weeklyCommission(base, p.catalogue, p.fee);
    p.catalogue = nextCatalogue(p.catalogue, catalogueTarget(def, base, p.fee));
  }
  if (total > 0) post(n, `plateformes:${n.week}`, total, 'vente', 'Commissions');
}

/** Raison qui empêche de signer l'offre en attente d'une plateforme, ou null. */
export function signLock(s: GameState, id: PlatformId): string | null {
  const offer = s.exclusiveOffers[id];
  if (!offer) return 'Cette offre n’est plus disponible.';
  const current = currentExclusive(s, id);
  if (current) return `« ${current.title} » est déjà ton exclusivité sur cette plateforme.`;
  if (s.cash < offer.price) return `Il manque ${eur(offer.price - s.cash)}.`;
  return null;
}

/** Signe l'offre `offerId` : un clic sur une offre remplacée entre-temps ne paie rien. */
export function signExclusive(s: GameState, id: PlatformId, offerId: string): Result {
  const offer = s.exclusiveOffers[id];
  if (offer?.id !== offerId) return fail('Cette offre n’est plus disponible.');
  const lock = signLock(s, id);
  if (lock) return fail(lock);
  const n = clone(s);
  const releaseWeek = n.week + EXCLUSIVE.delay;
  n.exclusives.push({ id: offer.id, platform: id, studio: offer.studio, title: offer.title, price: offer.price, signedWeek: n.week, releaseWeek, endWeek: releaseWeek + EXCLUSIVE.weeks, score: null, gain: 0 });
  n.exclusiveOffers[id] = null;
  dropExclusiveNews(n, id);
  post(n, `exclu:${offer.id}`, -offer.price, 'investissement', `Exclusivité · ${offer.title}`);
  log(n, `Exclusivité signée : « ${offer.title} » (${studioDef(offer.studio).name}), sortie ${dateLabel(releaseWeek, n.startYear)}.`);
  return done(n, `« ${offer.title} » sera ton exclusivité. Sortie : ${dateLabel(releaseWeek, n.startYear)}.`);
}

export function passExclusive(s: GameState, id: PlatformId, offerId: string): Result {
  const offer = s.exclusiveOffers[id];
  if (offer?.id !== offerId) return fail('Cette offre n’est plus disponible.');
  const n = clone(s);
  n.exclusiveOffers[id] = null;
  dropExclusiveNews(n, id);
  log(n, `« ${offer.title} » part chez un concurrent.`);
  return done(n, `Tu laisses passer « ${offer.title} ».`);
}

/** Une seule actualité d'exclusivité par plateforme : la dernière remplace la précédente. */
function exclusiveNews(n: GameState, id: PlatformId, title: string, lines: string[]): void {
  dropExclusiveNews(n, id);
  inbox(n, 'event', `exclu:${id}`, title, lines);
}

function dropExclusiveNews(n: GameState, id: PlatformId): void {
  n.inbox = n.inbox.filter((i) => i.ref !== `exclu:${id}`);
}

/** Début de semaine des exclusivités : sorties, fins, offres expirées, puis nouvelles offres. */
export function advanceExclusives(n: GameState): void {
  for (const x of n.exclusives) {
    if (x.score === null && n.week >= x.releaseWeek) {
      const studio = studioDef(x.studio);
      x.score = exclusiveScore(x.id, studio.stars, seeded);
      const fans = x.score >= EXCLUSIVE.hit ? Math.round(n.fans * EXCLUSIVE.fans) : 0;
      n.fans += fans;
      const note = x.score.toLocaleString('fr-FR');
      const lines = [`Ventes de tes ${platformDef(x.platform).helps} : +${(100 * scoreBoost(x.score)).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} % jusqu’en ${dateLabel(x.endWeek, n.startYear)}.`];
      if (fans) lines.push(`+${num(fans)} fans.`);
      exclusiveNews(n, x.platform, `« ${x.title} » est noté ${note}/10`, lines);
      log(n, `« ${x.title} », ton exclusivité, sort avec la note de ${note}/10.`);
    } else if (x.endWeek === n.week) {
      const text = `Elle a rapporté ${shortEur(x.gain)} pour ${shortEur(x.price)} payés.`;
      exclusiveNews(n, x.platform, `Fin de l’exclusivité « ${x.title} »`, [text]);
      log(n, `Fin de l’exclusivité « ${x.title} ». ${text}`);
    }
  }
  for (const def of PLATFORMS) {
    const offer = n.exclusiveOffers[def.id];
    if (offer && n.week >= offer.week + EXCLUSIVE.offerWeeks) {
      n.exclusiveOffers[def.id] = null;
      dropExclusiveNews(n, def.id);
      log(n, `« ${offer.title} » part chez un concurrent.`);
    }
    const { openWeek } = n.platforms[def.id];
    if (openWeek === null || n.week <= openWeek || (n.week - openWeek) % EXCLUSIVE.every !== 0) continue;
    if (n.exclusiveOffers[def.id] || currentExclusive(n, def.id)) continue;
    const seed = `offre:${def.id}:${n.week}:${n.nextId}`;
    const studio = STUDIOS[Math.floor(seeded(seed) * STUDIOS.length)];
    const price = exclusivePrice(yearlyMargin(n, def.id), studio.stars);
    if (price < EXCLUSIVE.minPrice) continue;
    const used = new Set(n.exclusives.map((x) => x.title));
    const fresh = TITLES[def.id].filter((t) => !used.has(t));
    const titles = fresh.length ? fresh : TITLES[def.id];
    const title = titles[Math.floor(seeded(`${seed}:titre`) * titles.length)];
    n.exclusiveOffers[def.id] = { id: newId(n, 'x'), studio: studio.id, title, price, week: n.week };
    exclusiveNews(n, def.id, `Offre d’exclusivité : « ${title} »`, [`${studio.name} (${studio.stars}/5) demande ${shortEur(price)} pour ta plateforme ${def.label}.`, `Réponds dans l’onglet Marché avant ${EXCLUSIVE.offerWeeks} semaines.`]);
  }
}
