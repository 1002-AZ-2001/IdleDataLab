import { useState } from 'react';
import { CareerApp } from './career/CareerApp';
import { useCareerSession } from './career/useCareerSession';
import { Home, type Mode } from './Home';
import { TycoonApp } from './tycoon/TycoonApp';
import { useTycoonSession } from './tycoon/useTycoonSession';
import { UpdateBanner, useUpdates, type Updates } from './updates';

const MODE_KEY = 'idledatalab-mode';

function readMode(): Mode {
  try {
    const m = window.localStorage.getItem(MODE_KEY);
    return m === 'tycoon' || m === 'career' ? m : 'home';
  } catch {
    return 'home';
  }
}

function writeMode(m: Mode): void {
  try {
    window.localStorage.setItem(MODE_KEY, m);
  } catch {
    /* préférence non enregistrée : l'accueil s'affichera au prochain lancement */
  }
}

/** Seule la session du mode ouvert est montée : chaque mode a sa clé, son verrou et son canal. */
function CareerMode({ updates, onHome }: { updates: Updates; onHome(): void }) {
  const session = useCareerSession();
  return (
    <>
      <UpdateBanner updates={updates} onBeforeReload={session.flush} onExport={session.exportSave} />
      <CareerApp session={session} updates={updates} onHome={() => void session.flush().then(onHome)} />
    </>
  );
}

function TycoonMode({ updates, onHome }: { updates: Updates; onHome(): void }) {
  const session = useTycoonSession();
  return (
    <>
      <UpdateBanner updates={updates} onBeforeReload={session.flush} onExport={session.exportSave} />
      <TycoonApp session={session} updates={updates} onHome={() => void session.flush().then(onHome)} />
    </>
  );
}

export function Root() {
  const updates = useUpdates();
  const [mode, setMode] = useState<Mode>(readMode);
  const go = (m: Mode) => {
    writeMode(m);
    setMode(m);
  };
  if (mode === 'career') return <CareerMode updates={updates} onHome={() => go('home')} />;
  if (mode === 'tycoon') return <TycoonMode updates={updates} onHome={() => go('home')} />;
  return (
    <>
      <UpdateBanner updates={updates} onBeforeReload={async () => true} onExport={() => undefined} />
      <Home onOpen={go} />
    </>
  );
}
