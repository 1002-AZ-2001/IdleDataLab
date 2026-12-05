import { GameApp } from './game/GameApp';
import { useGameSession } from './game/useGameSession';
import { UpdateBanner, useUpdates } from './updates';

/** Le jeu s'ouvre directement sur le garage. */
export function Root() {
  const updates = useUpdates();
  const session = useGameSession();
  return (
    <>
      <UpdateBanner updates={updates} onBeforeReload={session.flush} onExport={session.exportSave} />
      <GameApp session={session} updates={updates} />
    </>
  );
}
