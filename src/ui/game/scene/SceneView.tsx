/** Scène du bureau (lot 52) : charge la 3D à part, la relance si elle s'arrête, sinon affiche le panneau de secours. */
import { Suspense, lazy, useEffect, useState, useSyncExternalStore } from 'react';
import { createRecovery } from './recovery';
import { SceneBoundary } from './SceneBoundary';
import type { Scene3DProps } from './Scene3D';
import { ScenePanel } from './ScenePanel';
import { sceneOf } from './sceneModel';
import { forgetOldChoice } from './scenePrefs';
import { waitVisible } from './waitVisible';
import { checkWebgl, webglAvailable } from './webgl';

function createSceneRecovery() {
  const listeners = new Set<() => void>();
  const recovery = createRecovery({ now: () => Date.now(), wait: waitVisible, onChange: () => listeners.forEach((l) => l()) });
  const subscribe = (l: () => void) => {
    listeners.add(l);
    return () => void listeners.delete(l);
  };
  return { ...recovery, subscribe };
}

type Props = Omit<Scene3DProps, 'onLost' | 'onRestored'>;

/** Une scène : si son code n'a pas pu se charger, la suivante le redemande au lieu de garder l'échec. */
function OneScene({ onError, ...props }: Scene3DProps & { onError(): void }) {
  const [Scene3D] = useState(() =>
    lazy(async () => {
      const [scene, { prepareScene }] = await Promise.all([import('./Scene3D'), import('./parts/models')]);
      const { tower, galleries, vehicles } = sceneOf(props.world).outside;
      await prepareScene(props.world.location, { annexes: !!tower || galleries.length > 0, transports: vehicles.length > 0 });
      return scene;
    }),
  );
  const loading = <ScenePanel world={props.world} kind="chargement" onOpen={props.onOpen} />;
  return (
    <SceneBoundary onError={onError}>
      <Suspense fallback={loading}>
        <Scene3D {...props} />
      </Suspense>
    </SceneBoundary>
  );
}

export function SceneView(props: Props) {
  const [recovery] = useState(createSceneRecovery);
  const [webgl, setWebgl] = useState(webglAvailable);
  const { status, scene } = useSyncExternalStore(recovery.subscribe, recovery.state);
  useEffect(() => {
    forgetOldChoice();
    return recovery.close;
  }, [recovery]);
  const retry = () => {
    setWebgl(checkWebgl());
    recovery.retry();
  };
  if (!webgl || status === 'arret') return <ScenePanel world={props.world} kind={webgl ? 'arret' : 'sans'} onOpen={props.onOpen} onRetry={retry} />;
  return (
    <>
      <OneScene key={scene} {...props} onLost={recovery.lost} onRestored={recovery.restored} onError={recovery.failed} />
      {status === 'attente' && (
        <p className="g-scene-wait" role="status">
          La 3D reprend…
        </p>
      )}
    </>
  );
}
