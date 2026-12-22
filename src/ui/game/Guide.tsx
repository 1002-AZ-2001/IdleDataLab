import { GUIDE_STEPS } from '../../content/guide';
import { guideDone, guideProgress } from '../../game/guide';
import type { GameState } from '../../game/engine';
import { Icon } from '../common/Icon';

/** Lot 43 : carte « Premiers pas », étapes cochées d'après la partie, sans jamais arrêter le temps. */
export function GuideCard({ world, onHide }: { world: GameState; onHide(): void }) {
  const g = guideProgress(world);
  if (!g.current) return null;
  const done = guideDone(world);
  const hide = (
    <button type="button" className="g-icon g-guide-hide" aria-label="Masquer le guide" title="Masquer le guide" onClick={onHide}>
      ✕
    </button>
  );
  if (g.waiting)
    return (
      <aside className="g-card g-guide is-waiting" aria-label="Premiers pas">
        <p className="g-sub" aria-live="polite">
          Prochain cap : l’atelier · {g.waiting}
        </p>
        {hide}
      </aside>
    );
  return (
    <aside className="g-card g-guide" aria-label="Premiers pas">
      <div className="g-guide-head">
        <p className="g-kicker">
          Premiers pas · {g.done}/{g.total}
        </p>
        {hide}
      </div>
      <div aria-live="polite">
        <h2>{g.current.title}</h2>
        <p className="g-sub">{g.current.hint}</p>
      </div>
      <ol className="g-guide-steps">
        {GUIDE_STEPS.map((x) => (
          <li key={x.id} className={done[x.id] ? 'is-done' : x.id === g.current!.id ? 'is-now' : undefined} title={x.title}>
            {done[x.id] ? <Icon name="check" size={12} /> : null}
            <span className="sr-only">
              {x.title}
              {done[x.id] ? ' (faite)' : ''}
            </span>
          </li>
        ))}
      </ol>
    </aside>
  );
}
