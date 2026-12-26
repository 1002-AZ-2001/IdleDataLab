/** À la place de la scène (lot 52) : chargement, 3D arrêtée ou système sans 3D. Le jeu reste jouable. */
import { useMemo } from 'react';
import type { GameState } from '../../../game/engine';
import { sceneOf } from './sceneModel';
import type { GarageTarget } from './types';

export type ScenePanelKind = 'chargement' | 'arret' | 'sans';

export function ScenePanel({ world, kind, onOpen, onRetry }: { world: GameState; kind: ScenePanelKind; onOpen(t: GarageTarget): void; onRetry?(): void }) {
  const { labels } = useMemo(() => sceneOf(world), [world]);
  return (
    <section className={`g-scene-panel${kind === 'chargement' ? ' is-loading' : ''}`} aria-label="Scène">
      <div className="g-card">
        {kind === 'chargement' ? (
          <p role="status">Chargement de la 3D…</p>
        ) : (
          <>
            <h2>{kind === 'arret' ? 'La 3D s’est arrêtée' : 'Ton système n’affiche pas la 3D'}</h2>
            <p>
              Ta partie continue normalement.
              {kind === 'arret' && ' Si la 3D s’arrête souvent, active « 3D allégée » dans l’onglet Partie.'}
            </p>
            <button type="button" className="btn btn-primary" onClick={onRetry}>
              Relancer la 3D
            </button>
          </>
        )}
        <div className="g-scene-panel-targets">
          {(['desk', 'bench', 'wall'] as const).map((t) => (
            <button key={t} type="button" className="btn" onClick={() => onOpen(t)}>
              {labels[t]}
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
