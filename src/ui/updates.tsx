import { useCallback, useEffect, useRef, useState } from 'react';
import {
  APP_VERSION,
  autoCheckEnabled,
  checkGithub,
  DEPLOY_CHECK_INTERVAL_MS,
  deployedVersion,
  installHints,
  isNewer,
  RELEASES_URL,
  setAutoCheck,
  type CheckResult,
  type KeyValue,
} from '../update/update';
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
  checking: boolean;
  result: CheckResult | null;
  /** Version plus récente déjà déployée sur le site (web uniquement). */
  deployed: string | null;
  dismissed: string | null;
  dismiss(version: string): void;
  checkNow(): Promise<void>;
}

export function useUpdates(): Updates {
  const platform: 'desktop' | 'web' = isDesktopApp() ? 'desktop' : 'web';
  const [auto, setAuto] = useState(() => autoCheckEnabled(storage()));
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
  };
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
            Une nouvelle version du jeu (<strong>{updates.deployed}</strong>) est en ligne. Ta partie est sauvegardée avant le rechargement.
          </span>
        )}
        <div className="actions">
          {saveFailed && (
            <button type="button" className="btn btn-primary" onClick={onExport}>
              Exporter la partie
            </button>
          )}
          <button
            type="button"
            className={saveFailed ? 'btn btn-danger' : 'btn btn-primary'}
            onClick={async () => {
              // Après un échec, le joueur peut recharger en connaissance de cause.
              if (!saveFailed && !(await onBeforeReload())) {
                setSaveFailed(true);
                return;
              }
              window.location.reload();
            }}
          >
            {saveFailed ? 'Recharger quand même' : 'Recharger'}
          </button>
        </div>
      </div>
    );
  }
  const r = updates.result;
  if (!r || r.kind !== 'update' || updates.dismissed === r.release.version) return null;
  const hints = installHints(r.release.version, updates.platform);
  return (
    <div className="update-banner" role="status">
      <span>
        <strong>IdleDataLab {r.release.version}</strong> est disponible (tu as la {updates.current}).
      </span>
      <div className="actions">
        <button type="button" className="btn" aria-expanded={open} onClick={() => setOpen(!open)}>
          {open ? 'Masquer' : 'Voir les nouveautés'}
        </button>
        <button type="button" className="btn btn-primary" onClick={() => void openExternal(r.release.url)}>
          Télécharger
        </button>
        <button type="button" className="btn btn-ghost" onClick={() => updates.dismiss(r.release.version)}>
          Ignorer cette version
        </button>
      </div>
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

/** Section de l'onglet Système. */
export function UpdateSettings({ updates }: { updates: Updates }) {
  const r = updates.result;
  return (
    <div>
      <p className="small">
        Version installée : <strong>{updates.current}</strong> ({updates.platform === 'desktop' ? 'application Linux' : 'version web'}).
      </p>
      <label className="check">
        <input type="checkbox" checked={updates.autoCheck} onChange={(e) => updates.setAutoCheck(e.target.checked)} /> Vérifier automatiquement les mises à jour
      </label>
      <p className="muted small">La vérification interroge api.github.com au plus une fois toutes les 6 h. Aucune donnée de partie n'est envoyée.</p>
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
