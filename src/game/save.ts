/**
 * Sauvegarde : format et version vérifiés avant toute écriture.
 * La trésorerie doit correspondre au grand livre : impossible d'encaisser deux fois la même vente.
 */
import { ALL_PARTS, ARCHS, AUDIENCES, DISCOUNTS, GAME_VERSION, LOCATIONS, PRICES, SCALE, SLOT_DEFS, TUNES, START_CASH, START_YEAR, STAFF, WEEKS_PER_YEAR, partFor, slotsOf, styleOf } from '../content/hardware';
import { CAMPAIGNS, CLIENTS, CONTRACT_SIZES, HYPE, ROUTES, STANDS } from '../content/business';
import { INK, INKS } from '../content/ink';
import { COMPANIES, LINE } from '../content/rivals';
import { BOURSE } from '../content/finance';
import { FEES, PLATFORMS } from '../content/platforms';
import { LOGO_COLORS, LOGO_SHAPES } from '../content/logos';
import { STUDIOS } from '../content/exclusives';
import { INVESTMENTS, MEGAPROJECT_SLOTS, MEGAPROJECTS, MILESTONES } from '../content/career';
import { closedPlatforms } from './platforms';
import { noOffers } from './exclusives';
import { OPENING_MESSAGE, RESEARCH_IDS, dateOf, knownResearch, retroMilestones, salePrice, type FlawState, type GameState } from './engine';

const FLAWS: readonly FlawState[] = ['none', 'hidden', 'found', 'recalled', 'ignored', 'scandal'];
const EVENT_TARGETS = ['all', ...ARCHS.map((a) => a.id), ...Object.keys(SLOT_DEFS)];

export const SAVE_FORMAT = 'idledatalab-hardware';

export interface GameSave {
  format: typeof SAVE_FORMAT;
  version: number;
  savedAt: number;
  world: GameState;
}

export function makeSave(world: GameState, savedAt: number): GameSave {
  return { format: SAVE_FORMAT, version: GAME_VERSION, savedAt, world };
}

class E extends Error {}
type O = Record<string, unknown>;

const obj = (x: unknown, p: string): O => {
  if (typeof x !== 'object' || x === null || Array.isArray(x)) throw new E(`${p} doit être un objet`);
  return x as O;
};
const list = (x: unknown, p: string): unknown[] => {
  if (!Array.isArray(x)) throw new E(`${p} doit être une liste`);
  return x;
};
const int = (x: unknown, p: string, min = Number.MIN_SAFE_INTEGER, max = Number.MAX_SAFE_INTEGER): number => {
  if (typeof x !== 'number' || !Number.isInteger(x) || x < min || x > max) throw new E(`${p} invalide`);
  return x;
};
const real = (x: unknown, p: string, min: number, max: number): number => {
  if (typeof x !== 'number' || !Number.isFinite(x) || x < min || x > max) throw new E(`${p} invalide`);
  return x;
};
const str = (x: unknown, p: string, max = 200): string => {
  if (typeof x !== 'string' || x.length > max) throw new E(`${p} invalide`);
  return x;
};
const oneOf = <T extends string>(x: unknown, p: string, allowed: readonly T[]): T => {
  if (typeof x !== 'string' || !allowed.includes(x as T)) throw new E(`${p} inconnu`);
  return x as T;
};
const unique = (ids: unknown[], p: string) => {
  if (new Set(ids).size !== ids.length) throw new E(`${p} contient des doublons`);
};

const STATUSES = ['conception', 'needHardware', 'prototype', 'needStyle', 'finitions', 'review', 'market', 'retired'] as const;
const DEV = ['conception', 'needHardware', 'prototype', 'needStyle', 'finitions', 'review'];

/**
 * Version 1 (0.10) : un garage, pas d'équipe.
 * Version 2 (0.11) : pas de recherche ; on garde les composants et architectures déjà disponibles.
 * Version 3 (0.12) : années numérotées (An 1, An 2…) ; le calendrier commence à 1970, décalé si besoin
 * pour que les composants déjà recherchés soient sortis.
 * Version 4 (0.13) : ni contrats, ni salons, ni hype.
 * Version 5 (0.14) : ni concurrents, ni gammes ; chaque produit devient sa propre gamme.
 * Version 6 (0.15) : ni jalons, ni investissements ; les jalons déjà atteints sont marqués au chargement, sans récompense.
 * Version 7 (0.16) : pas de nom d'entreprise.
 * Version 8 (0.19) : ni soldes, ni successeurs.
 */
function migrate(raw: unknown): unknown {
  let w = obj(raw, 'La partie');
  if (w.version === 1) w = { ...w, version: 2, location: 'garage', staff: [], hires: 0, seen: [] };
  if (w.version === 2) {
    const week = typeof w.week === 'number' ? w.week : 1;
    const year = Math.floor((week - 1) / WEEKS_PER_YEAR) + 1;
    const archs = Array.isArray(w.archs) ? (w.archs as string[]) : [];
    const researched = [
      ...ARCHS.filter((a) => a.research > 0 && archs.includes(a.id)).map((a) => `arch:${a.id}`),
      ...ALL_PARTS.filter((c) => /^(cpu|ram|mb|k|d|u)\d+$/.test(c.id) && legacyYear(c.id) > 1 && legacyYear(c.id) <= year).map((c) => `part:${c.id}`),
    ];
    const staff = Array.isArray(w.staff) ? w.staff.map((e) => (typeof e === 'object' && e ? { role: 'ingenieur', research: 0, trained: 0, ...e } : e)) : w.staff;
    w = { ...w, version: 3, rp: 0, researched, staff };
  }
  if (w.version === 3) {
    const week = typeof w.week === 'number' ? w.week : 1;
    const year = Math.floor((week - 1) / WEEKS_PER_YEAR) + 1;
    const done = Array.isArray(w.researched) ? (w.researched as string[]) : [];
    const latest = Math.max(START_YEAR, ...ALL_PARTS.filter((c) => done.includes(`part:${c.id}`)).map((c) => c.year));
    w = { ...w, version: 4, startYear: Math.max(START_YEAR, latest - (year - 1)) };
  }
  if (w.version === 4) {
    const products = Array.isArray(w.products) ? w.products.map((p) => (typeof p === 'object' && p ? { hype: 0, campaigns: [], ...p } : p)) : w.products;
    w = { ...w, version: 5, products, contracts: [], shows: [] };
  }
  if (w.version === 5) {
    const products = Array.isArray(w.products) ? w.products.map((p) => (typeof p === 'object' && p ? { line: (p as O).name, lineBonus: 1, ...p } : p)) : w.products;
    w = { ...w, version: 6, products, rivals: [] };
  }
  if (w.version === 6) w = { ...w, version: 7, milestones: [], investments: [], bought: {} };
  if (w.version === 7) w = { ...w, version: 8, companyName: 'Mon entreprise' };
  if (w.version === 8) {
    const products = Array.isArray(w.products) ? w.products.map((p) => (typeof p === 'object' && p ? { discount: 0, prev: null, ...p } : p)) : w.products;
    w = { ...w, version: 9, products };
  }
  if (w.version === 9) {
    // Lot 12 : aucun événement en cours ; l'année en cours est marquée tirée pour que rien ne démarre au chargement.
    const products = Array.isArray(w.products) ? w.products.map((p) => (typeof p === 'object' && p ? { flaw: 'none', flawWeek: null, ...p } : p)) : w.products;
    const year = (typeof w.startYear === 'number' ? w.startYear : START_YEAR) + Math.floor(((typeof w.week === 'number' ? w.week : 1) - 1) / WEEKS_PER_YEAR);
    w = { ...w, version: 10, products, events: [], lastEventYear: year };
  }
  if (w.version === 10) {
    // Lot 16 : aucune filiale.
    w = { ...w, version: 11, subsidiaries: [] };
  }
  if (w.version === 11) {
    // Lot 22 : aucune route d'export.
    w = { ...w, version: 12, routes: [] };
  }
  if (w.version === 12) {
    // Lot 26 : aucune unité achetée par les fans jusque-là.
    w = { ...w, version: 13, products: Array.isArray(w.products) ? (w.products as Record<string, unknown>[]).map((p) => ({ ...p, fanUnits: 0 })) : w.products };
  }
  if (w.version === 13) {
    // Lot 27 : les crans d'effort deviennent un réglage (3 crans ou plus : Perf ; 1 ou moins : Éco).
    const tuneOf = (v: unknown) => (typeof v === 'number' ? (v >= 3 ? 'perf' : v <= 1 ? 'eco' : 'normal') : v);
    const conv = (p: Record<string, unknown>) => {
      if (!('effort' in p)) return p;
      const { effort, ...rest } = p;
      return { ...rest, tune: Array.isArray(effort) ? effort.map(tuneOf) : (effort ?? null) };
    };
    w = { ...w, version: 14, products: Array.isArray(w.products) ? (w.products as Record<string, unknown>[]).map(conv) : w.products };
  }
  if (w.version === 14) {
    // Lot 29 : tout passe à l'échelle ×SCALE (argent, fans, volumes) ; prix et coûts par unité inchangés.
    const k = (v: unknown) => (typeof v === 'number' ? Math.round(v * SCALE) : v);
    const each = (list: unknown, f: (o: Record<string, unknown>) => Record<string, unknown>) => (Array.isArray(list) ? list.map((o) => (o && typeof o === 'object' ? f(o as Record<string, unknown>) : o)) : list);
    w = {
      ...w,
      version: 15,
      cash: k(w.cash),
      fans: k(w.fans),
      ledger: each(w.ledger, (e) => ({ ...e, amount: k(e.amount) })),
      products: each(w.products, (p) => ({
        ...p,
        fansGained: k(p.fansGained),
        fanUnits: k(p.fanUnits),
        history: each(p.history, (h) => ({ ...h, units: k(h.units), revenue: k(h.revenue), cost: k(h.cost), rivals: k(h.rivals) })),
      })),
      staff: each(w.staff, (e) => ({ ...e, salary: k(e.salary) })),
      contracts: each(w.contracts, (c) => ({ ...c, pay: k(c.pay), penalty: k(c.penalty) })),
      subsidiaries: each(w.subsidiaries, (x) => ({ ...x, price: k(x.price) })),
    };
  }
  if (w.version === 15) {
    // Lot 34 : grand livre archivé au-delà de 2 ans ; une ancienne partie l'est au prochain changement d'année.
    w = { ...w, version: 16, ledgerCut: 1 };
  }
  if (w.version === 16) {
    // Lot 36 : grands chantiers.
    w = { ...w, version: 17, megaprojects: [] };
  }
  if (w.version === 17) {
    // Lot 37 : garantie choisie à la sortie ; les anciens produits ont 1 an.
    const products = Array.isArray(w.products) ? (w.products as Record<string, unknown>[]).map((p) => (p && typeof p === 'object' ? { ...p, warranty: 1 } : p)) : w.products;
    w = { ...w, version: 18, products };
  }
  if (w.version === 18) {
    // Lot 40 : bourse ; les anciennes parties commencent hors bourse.
    w = { ...w, version: 19, bourse: null };
  }
  if (w.version === 19) {
    // Lot 44 : plateformes ; elles ouvrent à la semaine suivante, sans commissions rétroactives.
    w = { ...w, version: 20, platforms: closedPlatforms() };
  }
  if (w.version === 20) {
    // Lot 46 : exclusivités de studios ; les premières offres arrivent dans les 24 semaines.
    w = { ...w, version: 21, exclusives: [], exclusiveOffers: noOffers() };
  }
  if (w.version === 21) {
    // Lot 54 : logo de l'entreprise, tiré du nom tant que le joueur n'a rien choisi.
    w = { ...w, version: 22, logo: null };
  }
  if (w.version === 22) {
    // Lot 68 : prix de l'encre des imprimantes ; aucun produit d'avant n'en vend.
    const products = Array.isArray(w.products) ? (w.products as Record<string, unknown>[]).map((p) => (p && typeof p === 'object' ? { ...p, ink: 'normal' } : p)) : w.products;
    w = { ...w, version: 23, products };
  }
  return w;
}

/** Année (An 1 à An 6) d'un composant avant le lot 4, d'après son rang : cpu3 = An 2… */
function legacyYear(id: string): number {
  const n = Number(/\d+$/.exec(id)?.[0] ?? 0);
  return [1, 1, 2, 3, 4, 5, 6][n - 1] ?? 99;
}

function checkWorld(raw: unknown): GameState {
  const w = obj(raw, 'La partie');
  if (w.version !== GAME_VERSION) throw new E('version de partie inconnue');
  const loc = LOCATIONS.find((l) => l.id === oneOf(w.location, 'Le lieu', LOCATIONS.map((x) => x.id)))!;
  int(w.hires, 'Les embauches', 0);
  int(w.rp, 'Les points de recherche', 0);
  const startYear = int(w.startYear, 'L’année de départ', 1900, 2100);
  const year = startYear + dateOf(int(w.week, 'La semaine', 1, 100_000)).year - 1;
  // Recherches connues, plus les niveaux de recherche fondamentale `fond:1` à `fond:N` (lot 14).
  const researched = list(w.researched, 'Les recherches').map((x) =>
    typeof x === 'string' && (/^fond:[1-9]\d*$/.test(x) || knownResearch(x, year)) ? x : oneOf(x, 'Une recherche', RESEARCH_IDS),
  );
  unique(researched, 'Les recherches');
  const levels = researched.filter((x) => x.startsWith('fond:')).map((x) => Number(x.slice(5)));
  if (levels.some((n) => n > levels.length)) throw new E('Les niveaux de recherche fondamentale doivent se suivre.');
  list(w.seen, 'Les annonces').forEach((x) => str(x, 'Une annonce', 40));
  const staff = list(w.staff, 'L’équipe').map((x) => {
    const e = obj(x, 'Un employé');
    str(e.name, 'Le nom d’un employé', 40);
    oneOf(e.role, 'Le rôle d’un employé', STAFF.roles);
    int(e.research, 'La recherche d’un employé', 0, 1_000);
    int(e.trained, 'Les formations d’un employé', 0, 1_000);
    int(e.tech, 'La technique d’un employé', 0, 1_000);
    int(e.design, 'Le design d’un employé', 0, 1_000);
    int(e.salary, 'Le salaire d’un employé', 0);
    int(e.hiredWeek, 'L’arrivée d’un employé', 1, 100_000);
    return str(e.id, 'Un employé', 40);
  });
  unique(staff, 'L’équipe');
  if (staff.length > loc.seats) throw new E('Trop d’employés pour ce lieu');
  const company = str(w.companyName, 'Le nom de l’entreprise', 30);
  if (!company.trim() || company !== company.trim() || /[\r\n]/.test(company)) throw new E('Le nom de l’entreprise invalide');
  if (w.logo !== null) {
    const logo = obj(w.logo, 'Le logo');
    oneOf(logo.shape, 'La forme du logo', LOGO_SHAPES.map((x) => x.id));
    oneOf(logo.color, 'La couleur du logo', LOGO_COLORS.map((x) => x.id));
  }
  int(w.cash, 'La trésorerie');
  int(w.fans, 'Les fans', 0);
  int(w.best, 'Le record', 0);
  int(w.nextId, 'Le compteur', 1);
  const weeks = list(w.weeks, 'Le calendrier').map((x) => int(x, 'Une semaine', 1, 100_000));
  unique(weeks, 'Le calendrier');
  list(w.known, 'Les affinités connues').forEach((k) => str(k, 'Une affinité', 40));
  list(w.archs, 'Les architectures').forEach((a) => oneOf(a, 'Une architecture', ARCHS.map((x) => x.id)));
  const inboxIds = list(w.inbox, 'Les messages').map((x) => {
    const i = obj(x, 'Un message');
    oneOf(i.kind, 'Le type d’un message', ['review', 'report', 'unlock', 'show', 'rival', 'milestone', 'line', 'event', 'recall', 'scandal'] as const);
    if (i.ref !== null) str(i.ref, 'La référence d’un message', 40);
    str(i.title, 'Le titre d’un message');
    list(i.lines, 'Les lignes d’un message').forEach((l) => str(l, 'Une ligne de message'));
    return str(i.id, 'Un message', 40);
  });
  unique(inboxIds, 'Les messages');
  list(w.journal, 'Le journal').forEach((x) => {
    const j = obj(x, 'Une ligne du journal');
    int(j.week, 'La semaine d’une ligne du journal', 1, 100_000);
    str(j.text, 'Une ligne du journal', 400);
  });

  // Réconcilier aussi le détail des ventes, même si le solde global est juste.
  const sales = new Map<string, { amount: number; week: number; kind: string }>();
  // Avant `cut`, les ventes d'un produit sont regroupées en une archive (lot 34).
  const cut = int(w.ledgerCut, 'La coupure du grand livre', 1, w.week as number);
  const archived = new Map<string, { amount: number; week: number; kind: string }>();
  const addArchive = (id: string, amount: number, kind: string) => {
    const a = archived.get(id) ?? { amount: 0, week: cut - 1, kind };
    a.amount += amount;
    archived.set(id, a);
  };
  const products = list(w.products, 'Les produits').map((x) => {
    const p = obj(x, 'Un produit');
    str(p.id, 'Un produit', 40);
    str(p.name, 'Le nom d’un produit', 40);
    const arch = oneOf(p.arch, 'L’architecture d’un produit', ARCHS.map((a) => a.id));
    oneOf(p.audience, 'La clientèle d’un produit', AUDIENCES.map((a) => a.id));
    const status = oneOf(p.status, 'L’état d’un produit', STATUSES);
    int(p.phaseWeek, 'L’avancement d’un produit', 0, 20);
    int(p.tech, 'La technique', 0);
    int(p.design, 'Le design', 0);
    const unitPrice = int(p.unitPrice, 'Le prix', 0);
    int(p.unitCost, 'Le coût', 0);
    int(p.fansGained, 'Les fans gagnés', 0);
    int(p.fanUnits, 'Les unités achetées par les fans', 0);
    int(p.warranty, 'La garantie d’un produit', 1, 3);
    const ink = oneOf(p.ink, 'Le prix de l’encre d’un produit', INKS.map((x) => x.id));
    if (ink !== 'normal' && arch !== INK.arch) throw new E('Le prix de l’encre d’un produit est invalide');
    real(p.acc, 'Un report de ventes', 0, 1_000);
    const slots = slotsOf(arch);
    if (p.parts !== null) {
      const parts = list(p.parts, 'Les composants');
      // Un produit matériel d'avant le lot 8 garde ses trois pièces (processeur, mémoire, carte mère).
      const legacy = arch !== 'os' && parts.length === 3;
      if ((parts.length !== slots.length && !legacy) || parts.some((id, i) => typeof id !== 'string' || !partFor(slots[i], id, year))) throw new E('Un composant est inconnu');
      const tune = list(p.tune, 'Le réglage');
      if (tune.length !== parts.length) throw new E('Le réglage est invalide');
      for (const v of tune) oneOf(v, 'Le réglage', TUNES);
    }
    if (p.style !== null) {
      const st = obj(p.style, 'Le style');
      const def = styleOf(arch);
      oneOf(st.shape, 'La forme', def.shapes.map((x) => x.id));
      oneOf(st.finish, 'La finition', def.finishes.map((x) => x.id));
      oneOf(st.color, 'La couleur', def.colors.map((x) => x.id));
      if (st.detail !== undefined) oneOf(st.detail, 'Le détail', def.details.map((x) => x.id));
    }
    const needsParts = !['conception', 'needHardware'].includes(status);
    const needsStyle = ['finitions', 'review', 'market', 'retired'].includes(status);
    if (needsParts !== (p.parts !== null) || needsStyle !== (p.style !== null)) throw new E('Les étapes d’un produit sont incohérentes');
    const sold = status === 'market' || status === 'retired';
    if (sold !== (p.price !== null) || sold !== (p.releaseWeek !== null)) throw new E('La sortie d’un produit est incohérente');
    if (p.price !== null) oneOf(p.price, 'Le prix', PRICES.map((x) => x.id));
    if (p.score !== null) real(p.score, 'La note', 1, 10);
    list(p.reviews, 'Les critiques');
    const start = int(p.startWeek, 'Le début du projet', 1, w.week as number);
    const release = sold ? int(p.releaseWeek, 'La semaine de sortie', start, w.week as number) : null;
    const history = list(p.history, 'Les ventes');
    if (release === null && history.length) throw new E('Des ventes précèdent la sortie du produit');
    let previous = (release ?? 1) - 1;
    for (const row of history) {
      const h = obj(row, 'Une semaine de ventes');
      const week = int(h.week, 'La semaine de vente', previous + 1, (w.week as number) - 1);
      previous = week;
      const units = int(h.units, 'Les quantités vendues', 0);
      const revenue = int(h.revenue, 'Les recettes', 0);
      const cost = int(h.cost, 'La fabrication', 0);
      int(h.rivals, 'Les ventes concurrentes', 0);
      // Les remises peuvent avoir évolué depuis cette vente. Le prix de base reste fixe.
      if (!DISCOUNTS.some(({ pct }) => units * salePrice({ unitPrice, discount: pct }) === revenue)) {
        throw new E('Les quantités vendues ne correspondent pas aux recettes');
      }
      if (units ? cost % units !== 0 : cost !== 0) throw new E('Les quantités vendues ne correspondent pas à la fabrication');
      if (week < cut) {
        if (units) addArchive(`${p.id}:archive:vente`, revenue, 'vente');
        if (cost) addArchive(`${p.id}:archive:fab`, -cost, 'fabrication');
      } else {
        if (units) sales.set(`${p.id}:w${week}:vente`, { amount: revenue, week, kind: 'vente' });
        if (cost) sales.set(`${p.id}:w${week}:fab`, { amount: -cost, week, kind: 'fabrication' });
      }
    }
    list(p.dev, 'Le développement');
    int(p.hype, 'La hype', 0, HYPE.max);
    const camps = list(p.campaigns, 'Les campagnes').map((c) => oneOf(c, 'Une campagne', CAMPAIGNS.map((x) => x.id)));
    unique(camps, 'Les campagnes');
    const line = str(p.line, 'La gamme d’un produit', 32);
    if (!line.trim()) throw new E('La gamme d’un produit invalide');
    real(p.lineBonus, 'L’effet de gamme', LINE.min, LINE.max);
    if (!DISCOUNTS.some((d) => d.pct === p.discount)) throw new E('Le solde d’un produit est invalide');
    if (p.prev !== null) str(p.prev, 'Le prédécesseur d’un produit', 40);
    oneOf(p.flaw, 'Le défaut d’un produit', FLAWS);
    if (p.flawWeek !== null) int(p.flawWeek, 'La semaine du défaut d’un produit', 0, 100_000);
    return p;
  });
  unique(
    products.map((p) => p.id),
    'Les produits',
  );
  const ids = new Set(products.map((p) => p.id));
  for (const p of products) if (p.prev !== null && (p.prev === p.id || !ids.has(p.prev))) throw new E('Le prédécesseur d’un produit est inconnu');
  const lineArch = new Map<string, unknown>();
  for (const p of products) {
    const k = (p.line as string).toLowerCase();
    if (lineArch.has(k) && lineArch.get(k) !== p.arch) throw new E('Une gamme mélange deux architectures');
    lineArch.set(k, p.arch);
  }
  // L'année tirée suit le calendrier : de la veille du départ jusqu'à la dernière semaine possible.
  int(w.lastEventYear, 'La dernière année d’événements', (w.startYear as number) - 1, (w.startYear as number) + Math.ceil(100_000 / WEEKS_PER_YEAR));
  const events = list(w.events, 'Les événements').map((x) => {
    const e = obj(x, 'Un événement');
    oneOf(e.kind, 'Le type d’un événement', ['market', 'shortage'] as const);
    oneOf(e.target, 'La cible d’un événement', EVENT_TARGETS);
    real(e.value, 'La valeur d’un événement', 0, 10);
    const start = int(e.start, 'Le début d’un événement', 0, 100_000);
    if (int(e.end, 'La fin d’un événement', 0, 100_000) <= start) throw new E('Un événement finit avant de commencer');
    str(e.title, 'Le titre d’un événement', 80);
    return str(e.id, 'Un événement', 40);
  });
  unique(events, 'Les événements');
  const subs = list(w.subsidiaries, 'Les filiales').map((x) => {
    const f = obj(x, 'Une filiale');
    int(f.week, 'La semaine d’un rachat', 1, w.week as number);
    int(f.price, 'Le prix d’un rachat', 0, Number.MAX_SAFE_INTEGER);
    return oneOf(f.company, 'Une filiale', COMPANIES.map((c) => c.id));
  });
  unique(subs, 'Les filiales');
  const routes = list(w.routes, 'Les routes d’export').map((x) => oneOf(x, 'Une route d’export', ROUTES.map((r) => r.id)));
  unique(routes, 'Les routes d’export');
  const rivals = list(w.rivals, 'Les concurrents').map((x) => {
    const r = obj(x, 'Une sortie concurrente');
    const co = COMPANIES.find((c) => c.id === oneOf(r.company, 'Une entreprise', COMPANIES.map((c) => c.id)))!;
    oneOf(r.arch, 'L’architecture d’une sortie concurrente', co.archs.map((a) => a.arch));
    str(r.name, 'Le nom d’une sortie concurrente', 60);
    real(r.score, 'La note d’une sortie concurrente', 1, 10);
    int(r.week, 'La semaine d’une sortie concurrente', 1, 100_000);
    return str(r.id, 'Une sortie concurrente', 40);
  });
  unique(rivals, 'Les concurrents');
  const milestones = list(w.milestones, 'Les jalons').map((x) => {
    const m = obj(x, 'Un jalon');
    int(m.week, 'La semaine d’un jalon', 1, 100_000);
    if (m.retro !== undefined && typeof m.retro !== 'boolean') throw new E('Un jalon invalide');
    return oneOf(m.id, 'Un jalon', MILESTONES.map((d) => d.id));
  });
  unique(milestones, 'Les jalons');
  if (w.bourse !== null) {
    const b = obj(w.bourse, 'La bourse');
    if (typeof b.listed !== 'boolean' || typeof b.blocked !== 'boolean') throw new E('La bourse est invalide');
    const stake = int(b.stake, 'La part détenue', BOURSE.minStake, 100);
    if (b.listed === (stake === 100)) throw new E('La bourse est invalide');
    int(b.price, 'Le cours', 1);
    int(b.target, 'L’objectif des actionnaires', 0);
    if (b.lastRaise !== null) int(b.lastRaise, 'L’année de la dernière levée', START_YEAR, 3000);
    list(b.history, 'L’historique de la bourse').forEach((x) => {
      const h = obj(x, 'Une année de bourse');
      int(h.year, 'Une année de bourse', START_YEAR, 3000);
      int(h.revenue, 'Une année de bourse', 0);
      int(h.target, 'Une année de bourse', 0);
      int(h.price, 'Une année de bourse', 1);
      if (typeof h.met !== 'boolean') throw new E('Une année de bourse est invalide');
    });
  }
  const platforms = obj(w.platforms, 'Les plateformes');
  if (Object.keys(platforms).length !== PLATFORMS.length) throw new E('Les plateformes sont invalides');
  for (const def of PLATFORMS) {
    const p = obj(platforms[def.id], `La plateforme ${def.label}`);
    if (!FEES.some((f) => f === p.fee)) throw new E(`La commission de la plateforme ${def.label} est invalide`);
    const catalogue = real(p.catalogue, `Le catalogue de la plateforme ${def.label}`, 0, 100);
    if (p.openWeek === null) {
      if (p.feeWeek !== null || catalogue !== 0) throw new E(`La plateforme ${def.label} est invalide`);
      continue;
    }
    const opened = int(p.openWeek, `L’ouverture de la plateforme ${def.label}`, 1, w.week as number);
    if (p.feeWeek !== null) int(p.feeWeek, `Le dernier changement de la plateforme ${def.label}`, opened, w.week as number);
  }
  const megaprojects = list(w.megaprojects, 'Les grands chantiers').map((x) => {
    const m = obj(x, 'Un grand chantier');
    const id = oneOf(m.id, 'Un grand chantier', MEGAPROJECTS.map((d) => d.id));
    const cost = MEGAPROJECTS.find((d) => d.id === id)!.cost;
    const paid = int(m.paid, 'Le montant versé d’un chantier', 0, cost);
    const status = oneOf(m.status, 'L’état d’un chantier', ['building', 'paused', 'done']);
    if ((status === 'done') !== (paid === cost)) throw new E('Un chantier est incohérent');
    return { id, paid, status };
  });
  unique(megaprojects.map((m) => m.id), 'Les grands chantiers');
  if (megaprojects.filter((m) => m.status !== 'done').length > MEGAPROJECT_SLOTS) throw new E('Trop de chantiers en cours');
  const investments = list(w.investments, 'Les investissements').map((x) => oneOf(x, 'Un investissement', INVESTMENTS.map((d) => d.id)));
  unique(investments, 'Les investissements');
  for (const [k, v] of Object.entries(obj(w.bought, 'Les achats d’investissements'))) {
    oneOf(k, 'Un investissement acheté', INVESTMENTS.map((d) => d.id));
    int(v, 'Le nombre d’achats d’un investissement', 1, 1_000);
  }
  const contracts = list(w.contracts, 'Les contrats').map((x) => {
    const c = obj(x, 'Un contrat');
    str(c.id, 'Un contrat', 40);
    oneOf(c.client, 'Le client d’un contrat', CLIENTS.map((k) => k.id));
    oneOf(c.size, 'La taille d’un contrat', CONTRACT_SIZES.map((k) => k.id));
    const status = oneOf(c.status, 'L’état d’un contrat', ['offer', 'active', 'done', 'failed'] as const);
    for (const k of ['tech', 'design', 'techDone', 'designDone', 'pay', 'penalty'] as const) int(c[k], 'Un contrat', 0);
    int(c.weeks, 'La durée d’un contrat', 1, 100);
    int(c.offeredWeek, 'Un contrat', 1, 100_000);
    const started = status !== 'offer';
    if (started) {
      const start = int(c.startWeek, 'Le début d’un contrat', 1, 100_000);
      if (int(c.dueWeek, 'L’échéance d’un contrat', 1, 100_000) !== start + (c.weeks as number)) throw new E('L’échéance d’un contrat est incohérente');
    } else if (c.startWeek !== null || c.dueWeek !== null) throw new E('Une offre de contrat est incohérente');
    list(c.dev, 'Le travail d’un contrat');
    return c;
  });
  unique(
    contracts.map((c) => c.id),
    'Les contrats',
  );
  const busy = products.filter((p) => DEV.includes(p.status as string)).length + contracts.filter((c) => c.status === 'active').length;
  if (busy > loc.parallel) throw new E('Trop de projets en cours');
  const shows = list(w.shows, 'Les salons').map((x) => {
    const b = obj(x, 'Un salon');
    const key = str(b.key, 'Un salon', 40);
    if (!/^show:[a-z0-9]+:\d{4}$/.test(key)) throw new E('Un salon invalide');
    int(b.week, 'La semaine d’un salon', 1, 100_000);
    oneOf(b.stand, 'Le stand d’un salon', STANDS.map((k) => k.id));
    if (typeof b.done !== 'boolean') throw new E('Un salon invalide');
    return key;
  });
  unique(shows, 'Les salons');

  for (const [id, a] of archived) if (a.amount !== 0) sales.set(id, a);
  const ledger = list(w.ledger, 'Le grand livre').map((x) => {
    const e = obj(x, 'Une écriture');
    str(e.id, 'Une écriture', 80);
    int(e.amount, 'Une écriture');
    int(e.week, 'Une écriture', 1, 100_000);
    const id = e.id as string;
    const sale = sales.get(id);
    if (sale || /:(w\d+|archive):(vente|fab)$/.test(id)) {
      if (!sale || sale.week !== e.week || sale.kind !== e.kind || sale.amount !== e.amount) {
        throw new E('Les ventes ne correspondent pas au grand livre');
      }
      sales.delete(id);
    }
    return e;
  });
  const now = w.week as number;
  const studios = STUDIOS.map((x) => x.id);
  const platformIds = PLATFORMS.map((x) => x.id);
  const payments = new Map(ledger.filter((e) => (e.id as string).startsWith('exclu:')).map((e) => [e.id as string, e.amount as number]));
  const running = new Set<string>();
  const exclusiveIds = list(w.exclusives, 'Les exclusivités').map((x) => {
    const e = obj(x, 'Une exclusivité');
    const id = str(e.id, 'Une exclusivité', 40);
    const platform = oneOf(e.platform, 'La plateforme d’une exclusivité', platformIds);
    oneOf(e.studio, 'Le studio d’une exclusivité', studios);
    str(e.title, 'Le titre d’une exclusivité', 60);
    const price = int(e.price, 'Le prix d’une exclusivité', 1);
    int(e.gain, 'Le bilan d’une exclusivité');
    const signed = int(e.signedWeek, 'La signature d’une exclusivité', 1, now);
    const release = int(e.releaseWeek, 'La sortie d’une exclusivité', signed + 1, 100_000);
    const end = int(e.endWeek, 'La fin d’une exclusivité', release + 1, 100_000);
    // La note n'existe qu'une fois le titre sorti.
    if ((e.score === null) !== now < release) throw new E('La note d’une exclusivité est invalide');
    if (e.score !== null && !Number.isInteger(real(e.score, 'La note d’une exclusivité', 1, 10) * 2)) throw new E('La note d’une exclusivité est invalide');
    if (end > now) {
      if (running.has(platform)) throw new E('Deux exclusivités sont en cours sur la même plateforme');
      running.add(platform);
    }
    if (payments.get(`exclu:${id}`) !== -price) throw new E('Le paiement d’une exclusivité ne correspond pas au grand livre');
    payments.delete(`exclu:${id}`);
    return id;
  });
  if (payments.size) throw new E('Le paiement d’une exclusivité ne correspond pas au grand livre');
  const offers = obj(w.exclusiveOffers, 'Les offres d’exclusivité');
  if (Object.keys(offers).length !== PLATFORMS.length) throw new E('Les offres d’exclusivité sont invalides');
  for (const id of platformIds) {
    if (offers[id] === null) continue;
    const o = obj(offers[id], 'Une offre d’exclusivité');
    exclusiveIds.push(str(o.id, 'Une offre d’exclusivité', 40));
    oneOf(o.studio, 'Le studio d’une offre', studios);
    str(o.title, 'Le titre d’une offre', 60);
    int(o.price, 'Le prix d’une offre', 1);
    int(o.week, 'La semaine d’une offre', 1, now);
  }
  unique(exclusiveIds, 'Les exclusivités');
  unique(
    ledger.map((e) => e.id),
    'Le grand livre',
  );
  if (sales.size) throw new E('Des ventes manquent au grand livre');
  if (ledger.reduce((a, e) => a + (e.amount as number), START_CASH) !== w.cash) throw new E('La trésorerie ne correspond pas au grand livre');
  // Les versements d'un chantier (détaillés ou archivés) font exactement le montant versé.
  for (const m of megaprojects) {
    const own = new RegExp(`^(w\\d+|archive):chantier-${m.id}$`);
    const spent = -ledger.filter((e) => own.test(e.id as string)).reduce((a, e) => a + (e.amount as number), 0);
    if (spent !== m.paid) throw new E('Les versements d’un chantier ne correspondent pas au grand livre');
  }
  return w as unknown as GameState;
}

/** Vérifie un état courant sans faire de copie. IndexedDB le copiera lors de l’écriture. */
export function canCheckpoint(world: GameState): boolean {
  try {
    checkWorld(world);
    return true;
  } catch {
    return false;
  }
}

export type Validation = { ok: true; save: GameSave } | { ok: false; error: string };

export function validateSave(raw: unknown): Validation {
  try {
    const o = obj(raw, 'Le fichier');
    if (o.format !== SAVE_FORMAT) throw new E('ce n’est pas une partie de cette version du jeu');
    if (![1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, GAME_VERSION].includes(o.version as number)) throw new E(`version ${String(o.version)} non prise en charge`);
    int(o.savedAt, 'La date', 0);
    const from = obj(o.world, 'La partie').version;
    const world = checkWorld(migrate(o.world));
    if (typeof from === 'number' && from < 7) world.milestones = retroMilestones(world);
    const copy = structuredClone(world);
    const first = copy.journal[0];
    if (first?.week === 1 && first.text === '1970 : tu ouvres ton atelier dans un garage avec 15 000 €. Premier objectif : concevoir une calculatrice.') {
      first.text = OPENING_MESSAGE;
    }
    return { ok: true, save: { format: SAVE_FORMAT, version: GAME_VERSION, savedAt: o.savedAt as number, world: copy } };
  } catch (e) {
    if (e instanceof E) return { ok: false, error: e.message };
    return { ok: false, error: 'fichier illisible' };
  }
}

export function parseImport(text: string): Validation {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { ok: false, error: 'le fichier n’est pas du JSON' };
  }
  return validateSave(raw);
}
