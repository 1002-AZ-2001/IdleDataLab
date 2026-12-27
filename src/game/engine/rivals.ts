/** Concurrents, filiales et gammes (lots 6 et 16). */
import { SALES_CURVE, RIVALS_GROWTH, WEEKS_PER_YEAR, type ArchDef, type ArchId } from '../../content/hardware';
import { COMPANIES, LINE, RIVAL, SUB } from '../../content/rivals';
import { type Product, type RivalRelease, type GameState, type Result, fail, done, clone, log, post, inbox } from './state';
import { eur, num, calYear, seeded, yearOfWeek } from './format';
import { archDef, DEV, locIndex, companyDef } from './lookup';

/** Ventes hebdomadaires des fabricants sans nom (fond du marché) pour une architecture. */
export function anonRivals(a: ArchDef, gameYear: number): number {
  return Math.round(a.rivals * (1 + RIVALS_GROWTH * (gameYear - 1)));
}

/** L'entreprise est en activité cette année-là. */
function companyActive(id: string, year: number): boolean {
  const co = COMPANIES.find((c) => c.id === id);
  return !!co && co.from <= year && (co.to === null || year <= co.to);
}

/** Rachetée à cette semaine ou avant : ses sorties de cette semaine ne te font plus concurrence. */
export function isSubsidiary(s: GameState, company: string, week: number): boolean {
  return s.subsidiaries.some((x) => x.company === company && x.week <= week);
}

/** Part des ventes d'une entreprise reversée pour une semaine (0 si elle a fermé). */
export function subsidiaryIncome(s: GameState, company: string, week: number): number {
  if (!companyActive(company, yearOfWeek(s, week))) return 0;
  const units = s.rivals.filter((r) => r.company === company).reduce((t, r) => t + rivalUnits(r, week), 0);
  return Math.round(units * SUB.margin * SUB.share);
}

/** Unités vendues par une entreprise sur les 48 dernières semaines. */
function yearUnits(s: GameState, company: string): number {
  let u = 0;
  for (let w = Math.max(1, s.week - WEEKS_PER_YEAR); w < s.week; w++) u += s.rivals.filter((r) => r.company === company).reduce((t, r) => t + rivalUnits(r, w), 0);
  return u;
}

/** Prix de rachat : au moins SUB.min, sinon quelques années du revenu que l'entreprise aurait reversé sur un an. */
export function acquirePrice(s: GameState, company: string): number {
  let year = 0;
  for (let w = Math.max(1, s.week - WEEKS_PER_YEAR); w < s.week; w++) year += subsidiaryIncome(s, company, w);
  return Math.max(SUB.min, Math.round(year * SUB.payback));
}

/** Pourquoi le rachat est impossible (null : possible). */
export function acquireLock(s: GameState, company: string): string | null {
  if (locIndex(s.location) < locIndex('usine')) return 'Il faut l’usine.';
  if (s.subsidiaries.some((x) => x.company === company)) return 'Déjà ta filiale.';
  if (!companyActive(company, calYear(s))) return 'Cette entreprise n’existe plus.';
  const price = acquirePrice(s, company);
  if (s.cash < price) return `Il manque ${eur(price - s.cash)}.`;
  return null;
}

export function acquire(s: GameState, company: string): Result {
  const lock = acquireLock(s, company);
  if (lock) return fail(lock);
  const price = acquirePrice(s, company);
  const label = companyDef(company).label;
  const n = clone(s);
  post(n, `acq:${company}`, -price, 'charges', `Rachat · ${label}`);
  const fans = Math.round(SUB.fans * yearUnits(s, company));
  n.fans += fans;
  n.subsidiaries.push({ company, week: n.week, price });
  log(n, `Rachat de ${label} pour ${eur(price)} : c’est maintenant ta filiale.`);
  return done(n, `${label} est ta filiale${fans ? ` (+${num(fans)} fans)` : ''}.`);
}

export function drawRivals(n: GameState, week: number): void {
  const year = yearOfWeek(n, week);
  for (const co of COMPANIES) {
    if (year < co.from || (co.to !== null && year > co.to)) continue;
    const id = `rv:${co.id}:${week}`;
    if (n.rivals.some((r) => r.id === id) || seeded(`rival:${co.id}:${week}`) >= 1 / co.every) continue;
    const archs = co.archs.filter((a) => a.from <= year && archDef(a.arch).year <= year);
    if (!archs.length) continue;
    const a = archs[Math.floor(seeded(`${id}:a`) * archs.length)];
    const raw = co.quality + (2 * seeded(`${id}:s`) - 1) * RIVAL.spread;
    const score = Math.round(Math.max(1, Math.min(10, raw)) * 10) / 10;
    let name = `${a.model} ${year - Math.max(a.from, archDef(a.arch).year) + 1}`;
    for (const extra of ['Plus', 'Pro', 'Max']) {
      if (!n.rivals.some((r) => r.name === name)) break;
      name = `${name.replace(/ (Plus|Pro)$/, '')} ${extra}`;
    }
    n.rivals.push({ id, company: co.id, arch: a.arch, name, score, week });
  }
  n.rivals.sort((x, y) => x.week - y.week || x.id.localeCompare(y.id));
}

/** Sorties de la semaine : message pour les gros produits et ceux qui te concernent ; ménage des anciennes. */
export function releaseRivals(n: GameState): void {
  for (const r of n.rivals.filter((x) => x.week === n.week)) {
    const mine = n.products.some((p) => p.arch === r.arch && (DEV.includes(p.status) || p.status === 'market'));
    if (r.score < RIVAL.bigScore && !mine) continue;
    const co = companyDef(r.company);
    const a = archDef(r.arch);
    log(n, `${co.label} sort ${r.name} (${a.label}) : ${r.score.toLocaleString('fr-FR')}/10.`);
    // Nouvelle non bloquante : on n'en garde que les plus récentes.
    const old = n.inbox.filter((i) => i.kind === 'rival');
    if (old.length >= RIVAL.news) n.inbox = n.inbox.filter((i) => i !== old[0]);
    inbox(n, 'rival', `rival:${r.id}`, `${co.label} sort ${r.name}`, [
      `${a.label} · note ${r.score.toLocaleString('fr-FR')}/10`,
      mine ? 'Il prendra des ventes à tes produits sur cette architecture, surtout s’il est mieux noté.' : 'Un gros produit : le marché de cette architecture sera plus disputé.',
    ]);
  }
  const live = (r: RivalRelease) => r.week > n.week - SALES_CURVE.length;
  const past = n.rivals
    .filter((r) => !live(r))
    .sort((x, y) => y.week - x.week)
    .slice(0, RIVAL.keep);
  n.rivals = n.rivals.filter((r) => live(r) || past.includes(r));
}

/** Multiplicateur de tes ventes face aux produits concurrents en vente sur la même architecture (0,5 à 1). */
export function rivalPressure(s: GameState, p: Product, week: number): number {
  let sum = 0;
  for (const r of s.rivals) {
    const k = week - r.week;
    if (r.arch !== p.arch || k < 0 || k >= SALES_CURVE.length || isSubsidiary(s, r.company, r.week)) continue;
    sum += SALES_CURVE[k] * (r.score / Math.max(1, p.score ?? 1)) ** 2 * RIVAL.weight;
  }
  return Math.max(RIVAL.floor, 1 / (1 + sum));
}

/** Unités vendues par un produit concurrent une semaine donnée. */
export function rivalUnits(r: RivalRelease, week: number): number {
  const k = week - r.week;
  if (k < 0 || k >= SALES_CURVE.length) return 0;
  return Math.round(archDef(r.arch).market * (r.score / 6) ** 2 * SALES_CURVE[k]);
}

/** Sorties annoncées (pas encore parues), les plus proches d'abord. */
export function announcedRivals(s: GameState): RivalRelease[] {
  return s.rivals.filter((r) => r.week > s.week).sort((x, y) => x.week - y.week);
}

/** Sorties parues, les plus récentes d'abord. */
export function releasedRivals(s: GameState): RivalRelease[] {
  return s.rivals.filter((r) => r.week <= s.week).sort((x, y) => y.week - x.week);
}

/** Parts entre les marques connues (toi et les entreprises), toutes architectures, sur les dernières semaines. */
export function companyShares(s: GameState): { id: string; label: string; share: number }[] {
  const units = new Map<string, number>();
  const add = (k: string, v: number) => units.set(k, (units.get(k) ?? 0) + v);
  for (let w = Math.max(1, s.week - RIVAL.shareWeeks); w < s.week; w++) {
    for (const p of s.products) add('toi', p.history.find((h) => h.week === w)?.units ?? 0);
    for (const r of s.rivals) add(isSubsidiary(s, r.company, r.week) ? 'toi' : r.company, rivalUnits(r, w));
  }
  const total = [...units.values()].reduce((a, v) => a + v, 0);
  const label = (id: string) => (id === 'toi' ? s.companyName : companyDef(id).label);
  return [...units.entries()]
    .filter(([id, v]) => v > 0 || id === 'toi')
    .map(([id, v]) => ({ id, label: label(id), share: total ? v / total : 0 }))
    .sort((x, y) => y.share - x.share);
}

/** Réputation d'une gamme : moyenne pondérée (3, 2, 1) des derniers produits sortis ; null si aucun. */
export function lineReputation(s: GameState, line: string, exclude?: string): number | null {
  const k = line.toLowerCase();
  return reputationOf(s.products.filter(p => p.id !== exclude && p.line.toLowerCase() === k));
}

export function reputationOf(products: Product[]): number | null {
  const sold = products
    .filter(p => (p.status === 'market' || p.status === 'retired') && p.score !== null)
    .sort((x, y) => (y.releaseWeek ?? 0) - (x.releaseWeek ?? 0))
    .slice(0, LINE.weights.length);
  if (!sold.length) return null;
  const w = LINE.weights.slice(0, sold.length);
  return Math.round((sold.reduce((a, p, i) => a + p.score! * w[i], 0) / w.reduce((a, v) => a + v, 0)) * 10) / 10;
}

/** Effet d'une réputation : multiplicateur de ventes et hype de départ. */
export function lineEffect(rep: number | null): { sales: number; hype: number } {
  if (rep === null) return { sales: 1, hype: 0 };
  const sales = Math.round(Math.max(LINE.min, Math.min(LINE.max, 1 + (rep - 6) * LINE.sales)) * 100) / 100;
  const hype = rep >= LINE.hypeFrom ? Math.min(LINE.hypeMax, Math.round((rep - 6) * LINE.hypePerPoint)) : 0;
  return { sales, hype };
}

/** Gammes d'une architecture, avec leur réputation et leur nombre de produits. */
export function linesFor(s: GameState, arch?: ArchId): { line: string; arch: ArchId; reputation: number | null; count: number }[] {
  return [...groupLines(s.products, arch).values()].map(group => ({
    line: group[0].line,
    arch: group[0].arch,
    reputation: reputationOf(group),
    count: group.length,
  }));
}

/** Un seul parcours du catalogue, même avec une gamme différente par produit. */
export function groupLines(products: Product[], arch?: ArchId): Map<string, Product[]> {
  const groups = new Map<string, Product[]>();
  for (const p of products) {
    if (arch && p.arch !== arch) continue;
    const key = p.line.toLowerCase();
    const group = groups.get(key);
    if (group) group.push(p);
    else groups.set(key, [p]);
  }
  return groups;
}

/** Nom proposé pour le produit suivant d'une gamme : « Atlas 2 », « Atlas 3 »… */
export function nextLineName(s: GameState, line: string): string {
  const taken = (x: string) => s.products.some((p) => p.name.toLowerCase() === x.toLowerCase());
  let k = s.products.filter((p) => p.line.toLowerCase() === line.toLowerCase()).length + 1;
  while (taken(`${line} ${k}`)) k += 1;
  return `${line} ${k}`;
}
