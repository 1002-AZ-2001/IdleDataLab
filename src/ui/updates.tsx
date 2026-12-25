import { useCallback, useEffect, useRef, useState } from 'react';
import {
  APP_VERSION,
  AUTO_RESTART_SECONDS,
  autoCheckEnabled,
  autoInstallEnabled,
  checkGithub,
  DEPLOY_CHECK_INTERVAL_MS,
  deployedVersion,
  installHints,
  isNewer,
  RELEASES_URL,
  setAutoCheck,
  setAutoInstall,
  type CheckResult,
  type KeyValue,
} from '../update/update';
import {
  applyProgress,
  describeInstall,
  desktopSupport,
  installDesktopUpdate,
  restartDesktopApp,
  type DesktopSupport,
  type InstallState,
} from '../update/desktop';
import { isDesktopApp, openExternal } from '../update/platform';

const DISMISS_KEY = 'idledatalab-update-dismissed';

function storage(): KeyValue | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export interface Updates {
  current: string;
  platform: 'desktop' | 'web';
  autoCheck: boolean;
  setAutoCheck(on: boolean): void;
  /** Installer (application) ou recharger (web) seul, après sauvegarde et compte à rebours. */
  autoInstall: boolean;
  setAutoInstall(on: boolean): void;
  checking: boolean;
  result: CheckResult | null;
  /** Version plus récente déjà déployée sur le site (web uniquement). */
  deployed: string | null;
  dismissed: string | null;
  dismiss(version: string): void;
  checkNow(): Promise<void>;
  /** Application de bureau : installation en un clic possible ou non. */
  support: DesktopSupport;
  install: InstallState;
  installNow(): Promise<void>;
  /** Signale un échec survenu après le téléchargement (redémarrage ou installeur Windows). */
  failInstall(message: string): void;
}

const NO_SUPPORT: DesktopSupport = { kind: null, available: false };

export function useUpdates(): Updates {
  const platform: 'desktop' | 'web' = isDesktopApp() ? 'desktop' : 'web';
  const [auto, setAuto] = useState(() => autoCheckEnabled(storage()));
  const [autoInst, setAutoInst] = useState(() => autoInstallEnabled(storage()));
  const [checking, setChecking] = useState(false);
  const [result, setResult] = useState<CheckResult | null>(null);
  const [deployed, setDeployed] = useState<string | null>(null);
  const [dismissed, setDismissed] = useState<string | null>(() => {
    try {
      return localStorage.getItem(DISMISS_KEY);
    } catch {
      return null;
    }
  });
  const busy = useRef(false);
  const [support, setSupport] = useState<DesktopSupport>(NO_SUPPORT);
  const [install, setInstall] = useState<InstallState>({ step: 'idle' });
  const installing = useRef(false);

  useEffect(() => {
    if (platform !== 'desktop') return;
    let alive = true;
    void desktopSupport().then((s) => alive && setSupport(s));
    return () => {
      alive = false;
    };
  }, [platform]);

  const installNow = useCallback(async () => {
    if (installing.current) return;
    installing.current = true;
    setInstall({ step: 'download', percent: null });
    try {
      const version = await installDesktopUpdate((p) => setInstall((s) => applyProgress(s, p)));
      setInstall({ step: 'done', version });
    } catch (e) {
      setInstall({ step: 'error', message: e instanceof Error ? e.message : String(e) });
    } finally {
      installing.current = false;
    }
  }, []);

  const run = useCallback(async (force: boolean) => {
    if (busy.current) return;
    busy.current = true;
    setChecking(true);
    try {
      setResult(await checkGithub({ fetchImpl: window.fetch.bind(window), store: storage(), now: Date.now(), force }));
    } finally {
      busy.current = false;
      setChecking(false);
    }
  }, []);

  // Installation automatique : dès qu'une version est trouvée, l'application la télécharge et vérifie sa signature,
  // puis l'installe (sous Windows, l'installation attend le redémarrage).
  useEffect(() => {
    if (platform !== 'desktop' || !autoInst || !support.available || install.step !== 'idle') return;
    if (result?.kind !== 'update' || dismissed === result.release.version) return;
    // oxlint-disable-next-line react/set-state-in-effect -- l'installation réagit à une réponse du réseau, pas à un clic
    void installNow();
  }, [platform, autoInst, support.available, install.step, result, dismissed, installNow]);

  // Vérification GitHub au lancement puis toutes les heures (le cache limite à une requête toutes les 6 h).
  useEffect(() => {
    if (!auto) return;
    const first = window.setTimeout(() => void run(false), 3000);
    const every = window.setInterval(() => void run(false), 3600 * 1000);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(every);
    };
  }, [auto, run]);

  // Site hébergé : détecter un nouveau déploiement (version.json) pour proposer de recharger.
  useEffect(() => {
    if (platform === 'desktop') return;
    const check = async () => {
      const v = await deployedVersion(window.fetch.bind(window), document.baseURI);
      if (v && isNewer(v, APP_VERSION)) setDeployed(v);
    };
    void check();
    const t = window.setInterval(() => void check(), DEPLOY_CHECK_INTERVAL_MS);
    const onVisible = () => document.visibilityState === 'visible' && void check();
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.clearInterval(t);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [platform]);

  return {
    current: APP_VERSION,
    platform,
    autoCheck: auto,
    setAutoCheck: (on) => {
      setAutoCheck(storage(), on);
      setAuto(on);
    },
    autoInstall: autoInst,
    setAutoInstall: (on) => {
      setAutoInstall(storage(), on);
      setAutoInst(on);
    },
    checking,
    result,
    deployed,
    dismissed,
    dismiss: (version) => {
      setDismissed(version);
      try {
        localStorage.setItem(DISMISS_KEY, version);
      } catch {
        /* non conservé */
      }
    },
    checkNow: () => run(true),
    support,
    install,
    installNow,
    failInstall: (message) => setInstall({ step: 'error', message }),
  };
}

/** Compte à rebours avant redémarrage ou rechargement automatique ; « Plus tard » l'annule. */
export function useCountdown(active: boolean, onDone: () => void): { left: number | null; cancel(): void } {
  const [passed, setPassed] = useState(0);
  const [cancelled, setCancelled] = useState(false);
  const running = active && !cancelled;
  const done = useRef(onDone);
  useEffect(() => {
    done.current = onDone;
  }, [onDone]);
  useEffect(() => {
    if (!running) return;
    let seconds = 0;
    const t = window.setInterval(() => {
      seconds += 1;
      setPassed(seconds);
      if (seconds < AUTO_RESTART_SECONDS) return;
      window.clearInterval(t);
      done.current();
    }, 1000);
    return () => {
      window.clearInterval(t);
      setPassed(0);
    };
  }, [running]);
  return { left: running ? AUTO_RESTART_SECONDS - passed : null, cancel: () => setCancelled(true) };
}

/** Bannière en haut de l'écran : nouveau déploiement (recharger) ou nouvelle release (installer). */
export function UpdateBanner({
  updates,
  onBeforeReload,
  onExport,
}: {
  updates: Updates;
  /** Sauvegarde avant rechargement ; false si elle a échoué. */
  onBeforeReload(): Promise<boolean>;
  onExport(): void;
}) {
  const [open, setOpen] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);
  const inst = updates.install;
  const restart = async () => {
    if (!saveFailed && !(await onBeforeReload())) {
      setSaveFailed(true);
      return;
    }
    try {
      await restartDesktopApp();
    } catch (e) {
      updates.failInstall(e instanceof Error ? e.message : String(e));
    }
  };
  const reload = async () => {
    // Après un échec, le joueur peut recharger en connaissance de cause.
    if (!saveFailed && !(await onBeforeReload())) {
      setSaveFailed(true);
      return;
    }
    window.location.reload();
  };
  const pending = inst.step === 'done' ? 'restart' : updates.deployed ? 'reload' : null;
  const countdown = useCountdown(updates.autoInstall && pending !== null && !saveFailed, () => (pending === 'restart' ? restart() : reload()));
  const later =
    countdown.left !== null ? (
      <button type="button" className="btn btn-ghost" onClick={countdown.cancel}>
        Plus tard
      </button>
    ) : null;
  const inSec = countdown.left !== null ? ` dans ${countdown.left} s` : '';
  if (inst.step === 'done') {
    return (
      <div className="update-banner" role={saveFailed ? 'alert' : 'status'}>
        {saveFailed ? (
          <span>
            <strong>La sauvegarde a échoué.</strong> Exporte ta partie avant de redémarrer, sinon la progression depuis la dernière sauvegarde sera perdue.
          </span>
        ) : (
          <span>
            {describeInstall(inst, updates.support.kind)} Ta partie est sauvegardée avant le redémarrage{inSec ? <strong>{inSec}</strong> : null}.
          </span>
        )}
        <div className="actions">
          {saveFailed && (
            <button type="button" className="btn btn-primary" onClick={onExport}>
              Exporter la partie
            </button>
          )}
          <button type="button" className={saveFailed ? 'btn btn-danger' : 'btn btn-primary'} onClick={() => void restart()}>
            {saveFailed ? 'Redémarrer quand même' : 'Redémarrer maintenant'}
          </button>
          {later}
        </div>
      </div>
    );
  }
  if (updates.deployed) {
    return (
      <div className="update-banner" role={saveFailed ? 'alert' : 'status'}>
        {saveFailed ? (
          <span>
            <strong>La sauvegarde a échoué</strong> (stockage du navigateur indisponible ou plein). Exporte ta partie avant de recharger, sinon la
            progression depuis la dernière sauvegarde sera perdue.
          </span>
        ) : (
          <span>
            Une nouvelle version du jeu (<strong>{updates.deployed}</strong>) est en ligne. Ta partie est sauvegardée avant le rechargement
            {inSec ? <strong>{inSec}</strong> : null}.
          </span>
        )}
        <div className="actions">
          {saveFailed && (
            <button type="button" className="btn btn-primary" onClick={onExport}>
              Exporter la partie
            </button>
          )}
          <button type="button" className={saveFailed ? 'btn btn-danger' : 'btn btn-primary'} onClick={() => void reload()}>
            {saveFailed ? 'Recharger quand même' : 'Recharger maintenant'}
          </button>
          {later}
        </div>
      </div>
    );
  }
  const r = updates.result;
  if (!r || r.kind !== 'update' || updates.dismissed === r.release.version) return null;
  const hints = installHints(r.release.version, updates.platform, updates.support.kind);
  const oneClick = updates.support.available;
  const busy = inst.step === 'download' || inst.step === 'installing';
  return (
    <div className="update-banner" role="status">
      <span>
        <strong>IdleDataLab {r.release.version}</strong> est disponible (tu as la {updates.current}).
      </span>
      <div className="actions">
        <button type="button" className="btn" aria-expanded={open} onClick={() => setOpen(!open)}>
          {open ? 'Masquer' : 'Voir les nouveautés'}
        </button>
        {oneClick && (
          <button type="button" className="btn btn-primary" disabled={busy} onClick={() => void updates.installNow()}>
            {busy ? 'Installation en cours…' : inst.step === 'error' ? 'Réessayer l’installation' : 'Installer la mise à jour'}
          </button>
        )}
        <button type="button" className={oneClick ? 'btn' : 'btn btn-primary'} onClick={() => void openExternal(r.release.url)}>
          Télécharger
        </button>
        {!busy && (
          <button type="button" className="btn btn-ghost" onClick={() => updates.dismiss(r.release.version)}>
            Ignorer cette version
          </button>
        )}
      </div>
      {busy && (
        <div className="update-progress" role="status" aria-live="polite">
          <progress max={100} value={inst.step === 'download' && inst.percent !== null ? inst.percent : undefined} />
          <span className="small">{describeInstall(inst, updates.support.kind)}</span>
        </div>
      )}
      {inst.step === 'error' && (
        <p className="update-progress error small" role="alert">
          {inst.message}
        </p>
      )}
      {open && (
        <div className="update-details">
          {r.release.notes ? <pre className="update-notes">{r.release.notes}</pre> : <p className="muted">Pas de détail fourni pour cette version.</p>}
          <p className="small">{updates.platform === 'desktop' ? 'Après le téléchargement, installe le paquet de ton système :' : 'Sur ton serveur (installation Docker depuis le dépôt) :'}</p>
          {hints.map((h) => (
            <code key={h} className="cmd">
              {h}
            </code>
          ))}
          <p className="muted small">Tes parties sont conservées : elles restent dans le navigateur ou le profil de l'application.</p>
        </div>
      )}
    </div>
  );
}

const KIND_LABEL: Record<string, string> = {
  appimage: 'application Linux, AppImage',
  deb: 'application Linux, paquet Debian',
  arch: 'application Linux, paquet Arch',
  windows: 'application Windows',
  none: 'application de bureau',
};

/** Section de l'onglet Système. */
export function UpdateSettings({ updates }: { updates: Updates }) {
  const r = updates.result;
  return (
    <div>
      <p className="small">
        Version installée : <strong>{updates.current}</strong> ({updates.platform === 'desktop' ? KIND_LABEL[updates.support.kind ?? 'none'] : 'version web'}).
      </p>
      <label className="check">
        <input type="checkbox" checked={updates.autoCheck} onChange={(e) => updates.setAutoCheck(e.target.checked)} /> Vérifier automatiquement les mises à jour
      </label>
      <p className="muted small">La vérification interroge api.github.com au plus une fois toutes les 6 h. Aucune donnée de partie n'est envoyée.</p>
      <label className="check">
        <input type="checkbox" checked={updates.autoInstall} onChange={(e) => updates.setAutoInstall(e.target.checked)} />{' '}
        {updates.platform === 'desktop' ? 'Installer automatiquement les mises à jour' : 'Recharger automatiquement la nouvelle version'}
      </label>
      <p className="muted small">
        {updates.platform === 'desktop'
          ? updates.support.available
            ? `Coché : une nouvelle version est téléchargée, sa signature vérifiée, puis installée ; le jeu sauvegarde et redémarre après ${AUTO_RESTART_SECONDS} s (bouton « Plus tard » pour attendre). Décoché : rien n’est installé sans ton clic.`
            : 'Installation automatique indisponible pour cette installation : télécharge la nouvelle version depuis GitHub.'
          : `Coché : quand le site est mis à jour, la partie est sauvegardée et la page se recharge après ${AUTO_RESTART_SECONDS} s (bouton « Plus tard » pour attendre). Décoché : le rechargement attend ton clic.`}
      </p>
      <div className="actions">
        <button type="button" className="btn" disabled={updates.checking} onClick={() => void updates.checkNow()}>
          {updates.checking ? 'Vérification…' : 'Vérifier maintenant'}
        </button>
        <button type="button" className="btn btn-ghost" onClick={() => void openExternal(RELEASES_URL)}>
          Voir toutes les versions
        </button>
      </div>
      {r && (
        <p className="small" role="status">
          {r.kind === 'update'
            ? `Nouvelle version disponible : ${r.release.version}.`
            : r.kind === 'uptodate'
              ? `Tu as la dernière version${r.latest ? ` (${r.latest})` : ''}.`
              : r.message}
        </p>
      )}
    </div>
  );
}
