import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CONTRACTS, SCENARIO, type DayIndex } from '../content/scenario';
import { applyDraft, buyDevice, canStartClock, installDevice, startClock, type Draft } from '../game/commands';
import { computeRates, objectives } from '../game/engine';
import { formatEur } from '../game/format';
import { forecast, nextEvent, summarize } from '../game/forecast';
import { dayIndexOf, formatGameTime, formatGameTimeCap } from '../game/time';
import { Contracts } from './Contracts';
import { currentHint } from './hint';
import { AbsenceDialog, Bilan, ConfirmDialog, DraftCompare, draftLabel, Journal } from './Panels';
import { Planning } from './Planning';
import { DeviceDetail, Rack, type InstallMode } from './Rack';
import { Shop } from './Shop';
import { useGameSession } from './useGameSession';

export interface MissionProps {
  /** Retour à la carrière. */
  onExit?(): void;
  /** Appelé quand la mission est terminée, avec le nombre d'objectifs atteints. */
  onFinished?(objectivesMet: number): void;
}

export function App({ onExit, onFinished }: MissionProps = {}) {
  const session = useGameSession();
  const { world, role } = session;
  const readOnly = role !== 'writer';

  useEffect(() => {
    if (world.finished && role === 'writer') onFinished?.(objectives(world).filter((o) => o.met).length);
  }, [world.finished, role]); // eslint-disable-line react-hooks/exhaustive-deps

  const [install, setInstall] = useState<InstallMode | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [day, setDay] = useState<DayIndex | null>(null);
  const [confirmReplay, setConfirmReplay] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);

  // Prévision : recalculée à chaque changement d'état, sur une copie.
  const predicted = useMemo(() => forecast(world), [world]);
  const rates = useMemo(() => computeRates(world), [world]);

  const draftResult = useMemo(() => (draft ? applyDraft(world, draft) : null), [draft, world]);
  const draftForecast = useMemo(() => (draftResult?.ok ? forecast(draftResult.state) : null), [draftResult]);

  const effectiveInstall: InstallMode | null =
    install ?? (world.inventory[0] && !readOnly && !world.finished ? { uid: world.inventory[0].uid, model: world.inventory[0].model } : null);

  const shownDay: DayIndex = day ?? dayIndexOf(world.started ? world.time : 0);

  const tryDraft = useCallback(
    (d: Draft) => {
      setDraft(d);
      if (d.kind === 'backup' || d.kind === 'backupSlot') setDay(dayIndexOf(d.slot));
      else if (d.kind === 'link' || d.kind === 'gaming') setDay(1);
      else if (d.kind === 'render') setDay(dayIndexOf(world.started ? world.time : 0));
    },
    [world.started, world.time],
  );

  const confirm = useCallback(
    (d: Draft) => {
      if (session.dispatch(applyDraft(world, d))) setDraft(null);
    },
    [session, world],
  );

  const onInstall = (startU: number) => {
    if (!effectiveInstall) return;
    if (session.dispatch(installDevice(world, effectiveInstall.uid, startU))) {
      setInstall(null);
      setSelected(effectiveInstall.uid);
    }
  };

  const clockOk = canStartClock(world);
  const ev = world.started && !world.finished ? nextEvent(world, predicted) : null;
  const objs = objectives(world);
  const hint = currentHint(world, predicted);
  const status = world.finished ? 'Terminé' : world.started ? (session.speed > 1 ? `En cours · ×${session.speed}` : 'En cours · 1 s = 1 min') : 'Horloge arrêtée';

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">
          {onExit && (
            <button type="button" className="btn btn-ghost" onClick={onExit}>
              ← Carrière
            </button>
          )}
          <span className="logo" aria-hidden="true">
            ▦
          </span>
          <div>
            <h1>IdleDataLab</h1>
            <p className="muted">Mission · {SCENARIO.title}</p>
          </div>
        </div>
        <div className="clock" aria-live="off">
          <span className="time">{formatGameTimeCap(world.time)}</span>
          <span className={`state state-${world.finished ? 'done' : world.started ? 'run' : 'stop'}`}>{status}</span>
        </div>
        <div className="money">
          <span className="label">Solde</span>
          <span className="value">{formatEur(world.money)}</span>
        </div>
        <div className="goal">
          <span className="label">Objectif en cours</span>
          <span>{hint}</span>
        </div>
        <div className="controls">
          {!world.started && (
            <button
              type="button"
              className="btn btn-primary"
              disabled={readOnly || !clockOk.ok}
              title={clockOk.ok ? undefined : clockOk.reason}
              onClick={() => session.startClock(startClock(world))}
            >
              Démarrer l'horloge
            </button>
          )}
          {ev && (
            <button type="button" className="btn" disabled={readOnly} onClick={session.skipToNextEvent}>
              Avancer jusqu'au prochain événement
              <small>
                {ev.label} · {formatGameTime(ev.t)}
              </small>
            </button>
          )}
          <details className="menu">
            <summary className="btn btn-ghost">Partie</summary>
            <div className="menu-body">
              <button type="button" className="btn" onClick={session.exportSave}>
                Exporter la sauvegarde (JSON)
              </button>
              <button type="button" className="btn" disabled={readOnly} onClick={() => fileInput.current?.click()}>
                Importer une sauvegarde…
              </button>
              <input
                ref={fileInput}
                type="file"
                accept="application/json,.json"
                hidden
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void session.importSave(f);
                  e.target.value = '';
                }}
              />
              <button type="button" className="btn btn-danger" disabled={readOnly} onClick={() => setConfirmReplay(true)}>
                Nouvelle partie…
              </button>
            </div>
          </details>
        </div>
        <ul className="objective-strip" aria-label="Objectifs du lundi">
          {objs.map((o) => {
            const done = world.finished;
            const state = o.met ? 'met' : done ? 'missed' : o.id === 'tournament' && world.contracts.gaming.tournament.status === 'lost' ? 'missed' : o.id === 'backup' && (world.contracts.backup.status === 'failed' || world.contracts.backup.status === 'expired') ? 'missed' : 'pending';
            return (
              <li key={o.id} className={state}>
                <span aria-hidden="true">{state === 'met' ? '✔' : state === 'missed' ? '✘' : '○'}</span> {o.label}
                <span className="sr-only">{state === 'met' ? ' : atteint' : state === 'missed' ? ' : manqué' : ' : en attente'}</span>
              </li>
            );
          })}
        </ul>
      </header>

      {role === 'reader' && (
        <p className="banner" role="status">
          Cette partie est ouverte dans un autre onglet. Cet onglet est en lecture seule et prendra le relais quand l'autre sera fermé.
        </p>
      )}
      {session.persistence === 'unavailable' && (
        <p className="banner" role="status">
          Sauvegarde du navigateur indisponible : la partie ne sera pas conservée. Utilise l'export JSON.
        </p>
      )}
      {session.notice && (
        <div className={`notice notice-${session.notice.kind}`} role={session.notice.kind === 'error' ? 'alert' : 'status'}>
          <span>{session.notice.text}</span>
          <button type="button" className="btn btn-ghost" onClick={session.dismissNotice} aria-label="Fermer le message">
            ✕
          </button>
        </div>
      )}

      <main className="layout">
        <div className="col-rack">
          <section className="panel" aria-labelledby="rack-title">
            <h2 id="rack-title">La baie du garage</h2>
            <Rack
              world={world}
              rates={rates}
              install={effectiveInstall}
              selected={selected}
              onSelect={setSelected}
              onInstall={onInstall}
              onCancelInstall={() => setInstall(null)}
            />
            {selected && <DeviceDetail world={world} uid={selected} rates={rates} />}
            {!selected && world.rack.length > 0 && <p className="muted small">Clique sur un appareil pour voir son rôle, sa consommation et ses clients.</p>}
          </section>
          <Shop
            world={world}
            install={install}
            draft={draft}
            readOnly={readOnly}
            onInstallMode={setInstall}
            onBuyNas={() => session.dispatch(buyDevice(world, 'nas'))}
            onTry={tryDraft}
            onConfirm={confirm}
            onCancel={() => setDraft(null)}
          />
        </div>

        <div className="col-main">
          {world.finished && <Bilan world={world} readOnly={readOnly} onReplay={() => setConfirmReplay(true)} />}
          {draft && (
            <DraftCompare
              draft={draft}
              before={summarize(predicted)}
              after={draftForecast ? summarize(draftForecast) : null}
              error={draftResult && !draftResult.ok ? draftResult.error : null}
              immediateCost={draft.kind === 'link' ? SCENARIO.linkUpgrade.cost : 0}
              onConfirm={() => confirm(draft)}
              onCancel={() => setDraft(null)}
            />
          )}
          <Planning
            segments={(draftForecast ?? predicted).history}
            journal={(draftForecast ?? predicted).journal}
            baseline={draftForecast ? predicted.history : null}
            now={world.time}
            started={world.started}
            day={shownDay}
            onDay={setDay}
            draftLabel={draft ? draftLabel(draft) : null}
          />
          <Contracts
            world={world}
            predicted={predicted}
            rates={rates}
            draft={draft}
            readOnly={readOnly}
            onTry={tryDraft}
            onConfirm={confirm}
            onCancel={() => setDraft(null)}
          />
          <Journal world={world} />
        </div>
      </main>

      <footer className="footer muted small">
        IdleDataLab · partie conservée dans ce navigateur (IndexedDB) · {CONTRACTS.gaming.client}, {CONTRACTS.backup.client.toLowerCase()} et{' '}
        {CONTRACTS.render.client.toLowerCase()} comptent sur toi.
      </footer>

      <AbsenceDialog report={session.absence} onClose={session.dismissAbsence} />
      <ConfirmDialog
        open={confirmReplay}
        title="Rejouer le week-end ?"
        text="La partie actuelle sera remplacée par une partie neuve. Exporte-la d'abord si tu veux la garder."
        confirmLabel="Nouvelle partie"
        onConfirm={() => {
          setDraft(null);
          setSelected(null);
          setDay(null);
          session.newGame();
        }}
        onClose={() => setConfirmReplay(false)}
      />
    </div>
  );
}
