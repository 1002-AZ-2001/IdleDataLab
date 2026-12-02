import { useEffect, useRef, useState } from 'react';
import type { DatacenterScene, SceneView as View } from '../../scene3d/DatacenterScene';

interface Props {
  view: View;
  lowQuality: boolean;
  onWork(x: number, y: number): void;
  onSpike(x: number, y: number): void;
  onIncident(x: number, y: number): void;
}

function hasWebGL(): boolean {
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch {
    return false;
  }
}

/** Vue 3D isométrique chargée à la demande. Sans WebGL, affiche une vue de repli. */
export function SceneView({ view, lowQuality, onWork, onSpike, onIncident }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const scene = useRef<DatacenterScene | null>(null);
  const handlers = useRef({ onWork, onSpike, onIncident });
  handlers.current = { onWork, onSpike, onIncident };
  const [state, setState] = useState<'loading' | 'ready' | 'fallback'>('loading');

  useEffect(() => {
    if (!host.current) return;
    if (!hasWebGL()) {
      setState('fallback');
      return;
    }
    let cancelled = false;
    let instance: DatacenterScene | null = null;
    import('../../scene3d/DatacenterScene')
      .then(({ DatacenterScene }) => {
        if (cancelled || !host.current) return;
        instance = new DatacenterScene(host.current, {
          lowQuality,
          reducedMotion: window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false,
          onWorkClick: (x, y) => handlers.current.onWork(x, y),
          onSpikeClick: (x, y) => handlers.current.onSpike(x, y),
          onIncidentClick: (x, y) => handlers.current.onIncident(x, y),
        });
        scene.current = instance;
        setState('ready');
      })
      .catch(() => !cancelled && setState('fallback'));
    return () => {
      cancelled = true;
      instance?.dispose();
      scene.current = null;
    };
  }, [lowQuality]);

  useEffect(() => {
    scene.current?.update(view);
  }, [view, state]);

  return (
    <div className="scene-host" ref={host} role="img" aria-label="Vue isométrique de ton datacenter. Clique sur le matériel pour traiter des requêtes.">
      {state === 'loading' && <p className="scene-msg">Chargement de la vue 3D…</p>}
      {state === 'fallback' && (
        <p className="scene-msg">
          Vue 3D indisponible (WebGL désactivé). Le jeu reste entièrement jouable avec le bouton « Traiter une requête ».
        </p>
      )}
      {state === 'ready' && (
        <div className="scene-controls" role="group" aria-label="Caméra">
          <button type="button" className="icon-btn" aria-label="Zoomer" data-tip="Zoomer" onClick={() => scene.current?.zoomBy(1.25)}>
            +
          </button>
          <button type="button" className="icon-btn" aria-label="Dézoomer" data-tip="Dézoomer" onClick={() => scene.current?.zoomBy(0.8)}>
            −
          </button>
          <button type="button" className="icon-btn" aria-label="Tourner à gauche" data-tip="Tourner à gauche" onClick={() => scene.current?.rotate(-1)}>
            ⟲
          </button>
          <button type="button" className="icon-btn" aria-label="Tourner à droite" data-tip="Tourner à droite" onClick={() => scene.current?.rotate(1)}>
            ⟳
          </button>
          <button type="button" className="icon-btn" aria-label="Recentrer la vue" data-tip="Recentrer la vue" onClick={() => scene.current?.resetView()}>
            ⌂
          </button>
        </div>
      )}
    </div>
  );
}
