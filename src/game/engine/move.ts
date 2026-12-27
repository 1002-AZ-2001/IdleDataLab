/** Déménagement et architectures débloquées. */
import { ARCHS, LOCATIONS, type LocationId } from '../../content/hardware';
import { type GameState, type Result, fail, done, clone, log, post, inbox } from './state';
import { eur, num, calYear } from './format';
import { nextLocation, moveLock } from './lookup';
import { checkMilestones } from './career';

/** Annonce (une fois) chaque architecture devenue recherchable ; celles sans coût se débloquent seules. */
export function unlockArchs(n: GameState): void {
  const order = LOCATIONS.map((l) => l.id);
  for (const a of ARCHS) {
    if (n.archs.includes(a.id) || calYear(n) < a.year || n.fans < a.fans || order.indexOf(n.location) < order.indexOf(a.location)) continue;
    if (a.research === 0) {
      n.archs.push(a.id);
      log(n, `Nouvelle architecture : ${a.label}.`);
      inbox(n, 'unlock', a.id, `Nouvelle architecture : ${a.label}`, [a.blurb]);
    } else if (!n.seen.includes(`arch:${a.id}`)) {
      n.seen.push(`arch:${a.id}`);
      log(n, `${a.label} peut être recherché (${num(a.research)} points).`);
      inbox(n, 'unlock', `arch:${a.id}`, `${a.label} à rechercher`, [a.blurb, `Coût : ${num(a.research)} points de recherche.`, 'Recherche-le depuis l’onglet Recherche du bureau.']);
    }
  }
  // Annonce (une fois) qu'un nouveau lieu est à portée.
  const next = nextLocation(n);
  if (next && !moveLock(n, next) && !n.seen.includes(`loc:${next.id}`)) {
    n.seen.push(`loc:${next.id}`);
    log(n, `Tu peux t’installer dans un ${next.label.toLowerCase()}.`);
    inbox(n, 'unlock', `loc:${next.id}`, `${next.label} disponible`, [
      next.blurb,
      `Prix : ${eur(next.price)} · loyer ${eur(next.rent)}/semaine.`,
      'Déménage depuis le bouton Entreprise, en haut.',
    ]);
  }
}

export function moveTo(s: GameState, loc: LocationId): Result {
  const next = nextLocation(s);
  if (!next || next.id !== loc) return fail('Ce lieu n’est pas le suivant.');
  const lock = moveLock(s, next);
  if (lock) return fail(lock);
  const n = clone(s);
  n.location = loc;
  // Après un redressement (lot 50), le même lieu peut être racheté : identifiant unique, sinon l'achat serait gratuit.
  const k = n.ledger.filter((e) => e.id === `move:${loc}` || e.id.startsWith(`move:${loc}:`)).length + 1;
  post(n, k === 1 ? `move:${loc}` : `move:${loc}:${k}`, -next.price, 'dev', `Achat · ${next.label}`);
  log(n, `Déménagement : bienvenue dans ton ${next.label.toLowerCase()} !`);
  unlockArchs(n);
  checkMilestones(n);
  return done(n, `Bienvenue dans ton ${next.label.toLowerCase()} : ${next.seats} postes pour ton équipe.`);
}
