import { ARCHS, CATEGORIES, type ArchDef, type CategoryId } from '../../content/hardware';
import { archLock, type GameState } from '../../game/engine';

/** Architectures d'une catégorie (lot 25) : celles qu'on peut lancer, et les autres avec leur verrou. */
export type ArchGroup = { id: CategoryId; label: string; open: ArchDef[]; locked: { def: ArchDef; why: string }[] };

/** Une entrée par catégorie, dans l'ordre de CATEGORIES puis de ARCHS. */
export function archGroups(s: GameState): ArchGroup[] {
  return CATEGORIES.map((c) => {
    const list = ARCHS.filter((d) => d.category === c.id);
    const locked = list.flatMap((def) => {
      const lock = archLock(s, def);
      return lock ? [{ def, why: lockReason(lock) }] : [];
    });
    return { id: c.id, label: c.label, open: list.filter((d) => !archLock(s, d)), locked };
  });
}

/** Raison courte d'un verrou : « Apparaît en 2016. » donne « 2016 », sinon le texte sans majuscule ni point final. */
export function lockReason(lock: string): string {
  const year = /^Apparaît en (\d{4})\.$/.exec(lock);
  if (year) return year[1];
  const text = lock.replace(/\.$/, '');
  return text.charAt(0).toLowerCase() + text.slice(1);
}

/** « Bientôt : Smartphone (2007), Tablette (2010). », ou une chaîne vide si rien n'est verrouillé. */
export function soonLine(g: ArchGroup): string {
  if (!g.locked.length) return '';
  return `Bientôt : ${g.locked.map((l) => `${l.def.label} (${l.why})`).join(', ')}.`;
}
