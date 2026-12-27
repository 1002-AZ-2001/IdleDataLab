/** Flèches d'étage du bâtiment (lot 60), au bord droit de la scène. Rien tant qu'il n'y a que le rez-de-chaussée. */
import { Icon } from '../../common/Icon';
import { levelName, type SceneLevel } from './map';

export function LevelNav({ levels, level, onLevel }: { levels: SceneLevel[]; level: number; onLevel(level: number): void }) {
  if (levels.length < 2) return null;
  const arrow = (step: 1 | -1) => {
    const to = level + step;
    const on = to >= 0 && to < levels.length;
    const verb = step > 0 ? 'Monter' : 'Descendre';
    // `aria-disabled` et non `disabled` : au dernier étage, le clavier garde sa place sur la flèche.
    return (
      <button type="button" className="g-level" aria-disabled={!on} aria-label={on ? `${verb} : ${levelName(levels, to)}` : verb} onClick={() => on && onLevel(to)}>
        <Icon name={step > 0 ? 'up' : 'down'} size={22} />
      </button>
    );
  };
  return (
    <div className="g-levels" role="group" aria-label="Étages du bâtiment">
      {arrow(1)}
      <span role="status">{levelName(levels, level)}</span>
      {arrow(-1)}
    </div>
  );
}
