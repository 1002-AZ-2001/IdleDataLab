/** Nouvelle partie, nom et logo de l'entreprise. */
import { ARCHS, GAME_VERSION, START_CASH, START_YEAR } from '../../content/hardware';
import { autoLogo, isLogo, type Logo } from '../../content/logos';
import { RIVAL } from '../../content/rivals';
import { noOffers } from '../exclusives';
import { closedPlatforms } from '../platforms';
import { type GameState, type Result, fail, done, clone, log } from './state';
import { eur } from './format';
import { refreshOffers } from './contracts';
import { drawRivals } from './rivals';

export const OPENING_MESSAGE = `En ${START_YEAR}, tu ouvres ton atelier dans un garage avec ${eur(START_CASH)}. Ton premier objectif est de concevoir une calculatrice.`;

export function createGame(name = 'Mon entreprise', logo: Logo | null = null): GameState {
  const n: GameState = {
    version: GAME_VERSION,
    companyName: name,
    logo,
    week: 1,
    cash: START_CASH,
    fans: 0,
    products: [],
    ledger: [],
    ledgerCut: 1,
    inbox: [],
    journal: [],
    weeks: [],
    best: 0,
    known: [],
    archs: ARCHS.filter((a) => a.research === 0 && a.fans === 0 && a.location === 'garage' && a.year <= START_YEAR).map((a) => a.id),
    nextId: 1,
    location: 'garage',
    staff: [],
    hires: 0,
    seen: [],
    rp: 0,
    researched: [],
    startYear: START_YEAR,
    contracts: [],
    shows: [],
    rivals: [],
    milestones: [],
    investments: [],
    megaprojects: [],
    bourse: null,
    platforms: closedPlatforms(),
    exclusives: [],
    exclusiveOffers: noOffers(),
    bought: {},
    events: [],
    subsidiaries: [],
    routes: [],
    lastEventYear: START_YEAR - 1,
  };
  refreshOffers(n);
  for (let w = 1; w <= RIVAL.notice; w++) drawRivals(n, w);
  log(n, OPENING_MESSAGE);
  return n;
}

/** Logo affiché : celui choisi, sinon celui tiré du nom. */
export const logoOf = (s: Pick<GameState, 'logo' | 'companyName'>): Logo => s.logo ?? autoLogo(s.companyName);

/** Nom et logo de l'entreprise : gratuits, à tout moment. `logo` nul : tiré du nom. */
export function setIdentity(s: GameState, name: string, logo: Logo | null): Result {
  const v = name.trim();
  if (!v || v.length > 30 || /[\r\n]/.test(v)) return fail('Le nom doit faire 1 à 30 caractères.');
  if (logo && !isLogo(logo)) return fail('Ce logo n’existe pas.');
  const n = clone(s);
  n.companyName = v;
  n.logo = logo && { shape: logo.shape, color: logo.color };
  const renamed = v !== s.companyName;
  const redrawn = s.logo?.shape !== logo?.shape || s.logo?.color !== logo?.color;
  if (!renamed && !redrawn) return done(n);
  // Revenir au logo automatique en changeant de nom n'annonce que le nom.
  const text = !renamed ? `${v} a un nouveau logo.` : `L’entreprise s’appelle désormais ${v}${redrawn && logo ? ', avec un nouveau logo' : ''}.`;
  log(n, text);
  return done(n, text);
}
