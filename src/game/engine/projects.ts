/** Grands chantiers (lot 36) : lancement, pause, reprise et paiement. */
import { MEGAPROJECT_SLOTS, type MegaprojectDef } from '../../content/career';
import { type GameState, type Result, fail, done, clone, log, post, inbox } from './state';
import { shortEur, calYear } from './format';
import { locIndex, needLocation } from './lookup';
import { megaprojectDef, fabOf } from './bonus';
import { rescaleFab } from './career';

/** Versement de la semaine : coût / durée arrondi au-dessus ; le dernier solde le reste. */
export function megaprojectInstallment(def: MegaprojectDef, paid: number): number {
  return Math.min(Math.ceil(def.cost / def.weeks), def.cost - paid);
}

export function megaprojectLock(s: GameState, def: MegaprojectDef): string | null {
  if (s.megaprojects.some((m) => m.id === def.id)) return 'Déjà lancé.';
  if (calYear(s) < def.year) return `Disponible en ${def.year}.`;
  if (locIndex(s.location) < locIndex(def.location)) return needLocation(def.location);
  if (s.megaprojects.filter((m) => m.status !== 'done').length >= MEGAPROJECT_SLOTS) return `Déjà ${MEGAPROJECT_SLOTS} chantiers en cours.`;
  return null;
}

export function startMegaproject(s: GameState, id: string): Result {
  const def = megaprojectDef(id);
  if (!def) return fail('Chantier inconnu.');
  const lock = megaprojectLock(s, def);
  if (lock) return fail(lock);
  const n = clone(s);
  n.megaprojects.push({ id, paid: 0, status: 'building' });
  log(n, `Chantier lancé : ${def.label} (${shortEur(def.cost)} sur ${def.weeks} semaines).`);
  return done(n, `${def.label} : chantier lancé. ${shortEur(megaprojectInstallment(def, 0))} par semaine.`);
}

export function pauseMegaproject(s: GameState, id: string): Result {
  const i = s.megaprojects.findIndex((m) => m.id === id && m.status === 'building');
  if (i < 0) return fail('Ce chantier n’est pas en construction.');
  const n = clone(s);
  n.megaprojects[i] = { ...n.megaprojects[i], status: 'paused' };
  return done(n);
}

export function resumeMegaproject(s: GameState, id: string): Result {
  const i = s.megaprojects.findIndex((m) => m.id === id && m.status === 'paused');
  if (i < 0) return fail('Ce chantier n’est pas en pause.');
  const n = clone(s);
  n.megaprojects[i] = { ...n.megaprojects[i], status: 'building' };
  return done(n);
}

/** Versements de la semaine ; sans trésorerie suffisante, le chantier passe en pause (jamais de dette). */
export function payMegaprojects(n: GameState): void {
  const fab = fabOf(n);
  n.megaprojects = n.megaprojects.map((m) => {
    const def = megaprojectDef(m.id);
    if (!def || m.status !== 'building') return m;
    const amount = megaprojectInstallment(def, m.paid);
    if (n.cash < amount) {
      inbox(n, 'event', `chantier:${def.id}`, `${def.label} : chantier en pause`, [`Il manque ${shortEur(amount - n.cash)} pour le versement de la semaine.`, 'Reprends-le depuis l’onglet Carrière du bureau.']);
      return { ...m, status: 'paused' };
    }
    post(n, `w${n.week}:chantier-${def.id}`, -amount, 'investissement', `Chantier · ${def.label}`);
    const paid = m.paid + amount;
    if (paid < def.cost) return { ...m, paid };
    if (def.fans) n.fans += def.fans;
    log(n, `Chantier terminé : ${def.label}.`);
    inbox(n, 'event', `chantier:${def.id}`, `${def.label} : chantier terminé`, [def.blurb]);
    return { ...m, paid, status: 'done' };
  });
  // Une fonderie terminée baisse aussi le coût des produits déjà en vente.
  rescaleFab(n, fab);
}
