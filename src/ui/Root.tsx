import { Recovery } from './game/Recovery';
import { GameApp } from './game/GameApp';
import { useGameSession } from './game/useGameSession';
import { UpdateBanner, useUpdates } from './updates';

/** Le jeu s'ouvre directement sur le garage. */
export function Root() {
  const updates = useUpdates();
  const session = useGameSession();
  if (session.role === 'loading') return <main className="g-root" role="status">Chargement de la partie…</main>;
  if (session.recovery) return <div className="g-root"><Recovery session={session} /></div>;
  return (
    <>
      <UpdateBanner updates={updates} onBeforeReload={session.flush} onExport={session.exportSave} />
      <GameApp session={session} updates={updates} />
    </>
  );
}
