/**
 * Vérification des mises à jour : « vérifier et prévenir ».
 *
 * - Site hébergé : le build publie version.json ; s'il change, une nouvelle version est déployée
 *   et le joueur peut recharger.
 * - Releases GitHub : la dernière release publiée est comparée à la version en cours ; le joueur
 *   reçoit les nouveautés, le lien et les commandes d'installation.
 *
 * Les fonctions de ce module sont pures ou reçoivent leurs dépendances (fetch, stockage, horloge).
 */

declare const __APP_VERSION__: string;

/** Version du jeu, injectée au build depuis package.json. */
export const APP_VERSION: string = typeof __APP_VERSION__ === 'string' ? __APP_VERSION__ : '0.0.0';

export const REPOSITORY = '1002-AZ-2001/IdleDataLab';
export const RELEASES_URL = `https://github.com/${REPOSITORY}/releases`;
const LATEST_API = `https://api.github.com/repos/${REPOSITORY}/releases/latest`;

/** Délai entre deux vérifications GitHub (l'API publique limite à 60 requêtes par heure et par IP). */
export const GITHUB_CHECK_INTERVAL_MS = 6 * 3600 * 1000;
/** Délai entre deux lectures de version.json sur le site hébergé. */
export const DEPLOY_CHECK_INTERVAL_MS = 10 * 60 * 1000;

/** Analyse « v1.2.3 » ou « 1.2.3 ». Renvoie null si le format n'est pas reconnu. */
export function parseVersion(v: string): [number, number, number] | null {
  const m = /^v?(\d+)\.(\d+)\.(\d+)$/.exec(v.trim());
  return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : null;
}

/** Vrai si `candidate` est strictement plus récente que `current`. */
export function isNewer(candidate: string, current: string): boolean {
  const a = parseVersion(candidate);
  const b = parseVersion(current);
  if (!a || !b) return false;
  for (let i = 0; i < 3; i++) if (a[i] !== b[i]) return a[i] > b[i];
  return false;
}

export interface ReleaseInfo {
  version: string;
  url: string;
  /** Nouveautés en texte brut (jamais interprétées comme du HTML). */
  notes: string;
  publishedAt: string | null;
}

/** Extrait les informations utiles de la réponse de l'API GitHub. Renvoie null si elle est inexploitable. */
export function parseRelease(data: unknown): ReleaseInfo | null {
  if (typeof data !== 'object' || data === null) return null;
  const d = data as Record<string, unknown>;
  if (typeof d.tag_name !== 'string' || !parseVersion(d.tag_name)) return null;
  if (d.draft === true || d.prerelease === true) return null;
  const url = typeof d.html_url === 'string' && d.html_url.startsWith('https://github.com/') ? d.html_url : RELEASES_URL;
  return {
    version: d.tag_name.replace(/^v/, ''),
    url,
    notes: typeof d.body === 'string' ? extractHighlights(d.body) : '',
    publishedAt: typeof d.published_at === 'string' ? d.published_at : null,
  };
}

/** Garde la section « Nouveautés » des notes de release, sans le tableau des fichiers. */
export function extractHighlights(body: string): string {
  const lines = body.replace(/\r/g, '').split('\n');
  const start = lines.findIndex((l) => /^#{2,3}\s*Nouveautés/i.test(l));
  if (start === -1) return '';
  const out: string[] = [];
  for (const l of lines.slice(start + 1)) {
    if (/^#{1,3}\s/.test(l) || l.startsWith('|')) break;
    out.push(l);
  }
  // Texte simple : on retire l'emphase et le code Markdown, sans jamais interpréter de HTML.
  return out
    .join('\n')
    .replace(/\*\*(.+?)\*\*/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/^- /gm, '• ')
    .trim()
    .slice(0, 1500);
}

export interface KeyValue {
  getItem(k: string): string | null;
  setItem(k: string, v: string): void;
}

const CACHE_KEY = 'idledatalab-update-cache';
const PREF_KEY = 'idledatalab-update-check';

export function autoCheckEnabled(store: KeyValue | null): boolean {
  try {
    return store?.getItem(PREF_KEY) !== 'off';
  } catch {
    return true;
  }
}

export function setAutoCheck(store: KeyValue | null, on: boolean): void {
  try {
    store?.setItem(PREF_KEY, on ? 'on' : 'off');
  } catch {
    /* préférence non conservée */
  }
}

const INSTALL_KEY = 'idledatalab-update-install';

/** Installation automatique (activée par défaut) : télécharger, vérifier, installer puis redémarrer après un compte à rebours. */
export function autoInstallEnabled(store: KeyValue | null): boolean {
  try {
    return store?.getItem(INSTALL_KEY) !== 'off';
  } catch {
    return true;
  }
}

export function setAutoInstall(store: KeyValue | null, on: boolean): void {
  try {
    store?.setItem(INSTALL_KEY, on ? 'on' : 'off');
  } catch {
    /* préférence non conservée */
  }
}

/** Secondes laissées au joueur avant le redémarrage ou le rechargement automatique. */
export const AUTO_RESTART_SECONDS = 10;

interface Cache {
  checkedAt: number;
  release: ReleaseInfo | null;
}

function readCache(store: KeyValue | null): Cache | null {
  try {
    const raw = store?.getItem(CACHE_KEY);
    if (!raw) return null;
    const c = JSON.parse(raw) as Cache;
    return typeof c.checkedAt === 'number' ? c : null;
  } catch {
    return null;
  }
}

export type CheckResult =
  | { kind: 'update'; release: ReleaseInfo }
  | { kind: 'uptodate'; latest: string | null }
  | { kind: 'error'; message: string };

/**
 * Interroge la dernière release GitHub, avec cache. `force` ignore le cache (bouton « Vérifier maintenant »).
 */
export async function checkGithub(opts: {
  fetchImpl: typeof fetch;
  store: KeyValue | null;
  now: number;
  current?: string;
  force?: boolean;
}): Promise<CheckResult> {
  const current = opts.current ?? APP_VERSION;
  const cached = readCache(opts.store);
  let release: ReleaseInfo | null;
  if (!opts.force && cached && opts.now - cached.checkedAt < GITHUB_CHECK_INTERVAL_MS && opts.now >= cached.checkedAt) {
    release = cached.release;
  } else {
    try {
      const res = await opts.fetchImpl(LATEST_API, { headers: { Accept: 'application/vnd.github+json' }, cache: 'no-store' });
      if (res.status === 404) release = null;
      else if (!res.ok) return { kind: 'error', message: 'GitHub refuse la vérification pour l’instant. Réessaie plus tard avec « Vérifier maintenant ».' };
      else release = parseRelease(await res.json());
    } catch {
      return { kind: 'error', message: 'GitHub ne répond pas pour l’instant (connexion absente ?). Réessaie avec « Vérifier maintenant ».' };
    }
    try {
      opts.store?.setItem(CACHE_KEY, JSON.stringify({ checkedAt: opts.now, release } satisfies Cache));
    } catch {
      /* cache non conservé */
    }
  }
  if (release && isNewer(release.version, current)) return { kind: 'update', release };
  return { kind: 'uptodate', latest: release?.version ?? null };
}

/** Lit la version publiée par le site hébergé (version.json). Null si absente ou illisible. */
export async function deployedVersion(fetchImpl: typeof fetch, baseUrl: string): Promise<string | null> {
  try {
    const res = await fetchImpl(new URL('version.json', baseUrl).toString(), { cache: 'no-store' });
    if (!res.ok) return null;
    const data = (await res.json()) as { version?: unknown };
    return typeof data.version === 'string' && parseVersion(data.version) ? data.version : null;
  } catch {
    return null;
  }
}

/** Instructions de mise à jour selon la plateforme. */
export function installHints(
  version: string,
  platform: 'desktop' | 'web',
  kind: 'appimage' | 'deb' | 'arch' | 'windows' | 'macos' | null = null,
): string[] {
  if (platform === 'desktop') {
    const all = {
      deb: `sudo apt install ./IdleDataLab_${version}_amd64.deb`,
      arch: `sudo pacman -U idledatalab-${version}-1-x86_64.pkg.tar.zst`,
      appimage: `chmod +x IdleDataLab_${version}_amd64.AppImage`,
      windows: `IdleDataLab_${version}_x64-setup.exe`,
      macos: `IdleDataLab_${version}_universal.dmg`,
    };
    return kind ? [all[kind]] : [all.deb, all.arch];
  }
  return ['git pull', 'docker compose up -d --build'];
}
