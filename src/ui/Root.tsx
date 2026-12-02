import { useCallback, useEffect, useRef, useState } from 'react';
import { recordMission } from '../career/commands';
import { objectives } from '../game/engine';
import { formatGameTime } from '../game/time';
import { loadSave, openDb } from '../storage/idb';
import { resumeSave } from '../storage/resume';
import { App as MissionApp } from './App';
import { CareerApp, type MissionInfo } from './career/CareerApp';
import { useCareerSession } from './career/useCareerSession';
import { UpdateBanner, useUpdates } from './updates';

const MISSION_POLL_MS = 15_000;

/** Lit la sauvegarde de la mission sans la modifier, pour afficher son état dans la carrière. */
async function readMission(): Promise<{ info: MissionInfo; met: number | null }> {
  try {
    const db = await openDb();
    const res = await loadSave(db);
    db.close();
    if (res.kind !== 'ok' || !res.save.world.started) return { info: { status: 'none', label: '' }, met: null };
    const w = resumeSave(res.save, Date.now()).world;
    if (w.finished) {
      const met = objectives(w).filter((o) => o.met).length;
      return { info: { status: 'finished', label: `terminée, ${met} / 3` }, met };
    }
    return { info: { status: 'running', label: formatGameTime(w.time) }, met: null };
  } catch {
    return { info: { status: 'none', label: '' }, met: null };
  }
}

export function Root() {
  const session = useCareerSession();
  const updates = useUpdates();
  const [mode, setMode] = useState<'career' | 'mission'>('career');
  const [mission, setMission] = useState<MissionInfo>({ status: 'none', label: '' });
  const runRef = useRef(session.run);
  runRef.current = session.run;
  const roleRef = useRef(session.role);
  roleRef.current = session.role;

  const report = useCallback((met: number) => {
    if (roleRef.current === 'writer') runRef.current((s) => recordMission(s, 'weekend', met));
  }, []);

  const refreshMission = useCallback(async () => {
    const r = await readMission();
    setMission(r.info);
    if (r.met !== null) report(r.met);
  }, [report]);

  useEffect(() => {
    if (mode !== 'career' || session.role !== 'writer') return;
    void refreshMission();
    const t = window.setInterval(() => void refreshMission(), MISSION_POLL_MS);
    return () => window.clearInterval(t);
  }, [mode, refreshMission, session.role]);

  const banner = <UpdateBanner updates={updates} onBeforeReload={session.flush} onExport={session.exportSave} />;
  if (mode === 'mission') {
    return (
      <>
        {banner}
        <MissionApp onExit={() => setMode('career')} onFinished={report} />
      </>
    );
  }
  return (
    <>
      {banner}
      <CareerApp session={session} mission={mission} updates={updates} onOpenMission={() => setMode('mission')} />
    </>
  );
}
