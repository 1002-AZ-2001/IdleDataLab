import { applyProgress, describeInstall, desktopSupport, type InstallState } from '../src/update/desktop';
import { describe, expect, it } from 'vitest';
import { autoInstallEnabled, checkGithub, setAutoInstall, deployedVersion, extractHighlights, installHints, isNewer, parseRelease, parseVersion, type KeyValue } from '../src/update/update';

function memory(): KeyValue & { map: Map<string, string> } {
  const map = new Map<string, string>();
  return { map, getItem: (k) => map.get(k) ?? null, setItem: (k, v) => void map.set(k, v) };
}

const NOTES = `## IdleDataLab v0.5.0

### Nouveautés

- **Énergie** : cycle jour/nuit.
- Correctifs.

### Fichiers

| Fichier | Usage |
| --- | --- |`;

function fakeFetch(status: number, body: unknown, calls: string[] = []): typeof fetch {
  return (async (url: string) => {
    calls.push(String(url));
    return { ok: status >= 200 && status < 300, status, json: async () => body } as Response;
  }) as unknown as typeof fetch;
}

describe('Versions', () => {
  it('compare les versions sémantiques', () => {
    expect(parseVersion('v1.2.3')).toEqual([1, 2, 3]);
    expect(parseVersion('1.2')).toBeNull();
    expect(isNewer('0.10.0', '0.9.9')).toBe(true);
    expect(isNewer('v0.4.0', '0.4.0')).toBe(false);
    expect(isNewer('0.3.9', '0.4.0')).toBe(false);
    expect(isNewer('n/a', '0.4.0')).toBe(false);
  });

  it('extrait les nouveautés sans le tableau des fichiers', () => {
    expect(extractHighlights(NOTES)).toBe('• Énergie : cycle jour/nuit.\n• Correctifs.');
    expect(extractHighlights('pas de section')).toBe('');
  });

  it('ignore les brouillons, préversions et URL étrangères', () => {
    expect(parseRelease({ tag_name: 'v0.5.0', draft: true })).toBeNull();
    expect(parseRelease({ tag_name: 'v0.5.0', prerelease: true })).toBeNull();
    expect(parseRelease({ tag_name: 'nightly' })).toBeNull();
    expect(parseRelease({ tag_name: 'v0.5.0', html_url: 'https://evil.example/x' })?.url).toBe('https://github.com/1002-AZ-2001/IdleDataLab/releases');
  });
});

describe('Vérification GitHub', () => {
  const release = { tag_name: 'v0.5.0', html_url: 'https://github.com/1002-AZ-2001/IdleDataLab/releases/tag/v0.5.0', body: NOTES };

  it('signale une version plus récente avec ses nouveautés', async () => {
    const r = await checkGithub({ fetchImpl: fakeFetch(200, release), store: memory(), now: 1, current: '0.4.0' });
    expect(r.kind).toBe('update');
    if (r.kind === 'update') {
      expect(r.release.version).toBe('0.5.0');
      expect(r.release.notes).toContain('cycle jour/nuit');
    }
  });

  it('à jour si la release est identique ou plus ancienne', async () => {
    const r = await checkGithub({ fetchImpl: fakeFetch(200, release), store: memory(), now: 1, current: '0.5.0' });
    expect(r).toEqual({ kind: 'uptodate', latest: '0.5.0' });
  });

  it('cache de 6 h, contourné par « Vérifier maintenant »', async () => {
    const store = memory();
    const calls: string[] = [];
    const f = fakeFetch(200, release, calls);
    await checkGithub({ fetchImpl: f, store, now: 0, current: '0.4.0' });
    await checkGithub({ fetchImpl: f, store, now: 3600_000, current: '0.4.0' });
    expect(calls).toHaveLength(1);
    await checkGithub({ fetchImpl: f, store, now: 3600_000, current: '0.4.0', force: true });
    expect(calls).toHaveLength(2);
    await checkGithub({ fetchImpl: f, store, now: 3600_000 + 6 * 3600_000 + 1, current: '0.4.0' });
    expect(calls).toHaveLength(3);
  });

  it('erreurs réseau et réponses invalides sans plantage', async () => {
    const failing = (async () => {
      throw new Error('offline');
    }) as unknown as typeof fetch;
    expect((await checkGithub({ fetchImpl: failing, store: memory(), now: 0 })).kind).toBe('error');
    expect((await checkGithub({ fetchImpl: fakeFetch(403, {}), store: memory(), now: 0 })).kind).toBe('error');
    expect(await checkGithub({ fetchImpl: fakeFetch(404, {}), store: memory(), now: 0, current: '0.4.0' })).toEqual({ kind: 'uptodate', latest: null });
    expect(await checkGithub({ fetchImpl: fakeFetch(200, { oops: 1 }), store: memory(), now: 0, current: '0.4.0' })).toEqual({ kind: 'uptodate', latest: null });
  });
});

describe('Version déployée', () => {
  it('lit version.json relatif à la page', async () => {
    const calls: string[] = [];
    expect(await deployedVersion(fakeFetch(200, { version: '0.5.0' }, calls), 'https://jeu.example/sous/')).toBe('0.5.0');
    expect(calls[0]).toBe('https://jeu.example/sous/version.json');
    expect(await deployedVersion(fakeFetch(200, { version: 'x' }), 'https://jeu.example/')).toBeNull();
    expect(await deployedVersion(fakeFetch(404, {}), 'https://jeu.example/')).toBeNull();
  });
});

describe('Mise à jour en un clic (application de bureau)', () => {
  it('suit la progression du téléchargement puis de l’installation', () => {
    let s: InstallState = { step: 'download', percent: null };
    s = applyProgress(s, { event: 'download', data: { downloaded: 512, total: 2048 } });
    expect(s).toEqual({ step: 'download', percent: 25 });
    s = applyProgress(s, { event: 'download', data: { downloaded: 900, total: null } });
    expect(s).toEqual({ step: 'download', percent: null });
    expect(describeInstall(s, 'deb')).toBe('Téléchargement…');
    s = applyProgress(s, { event: 'verified' });
    expect(s).toEqual({ step: 'download', percent: 100 });
    s = applyProgress(s, { event: 'installing' });
    expect(describeInstall(s, 'deb')).toMatch(/mot de passe administrateur/);
    expect(describeInstall(s, 'appimage')).toBe('Installation…');
  });

  it('une installation terminée ou en échec ignore les messages tardifs', () => {
    const done: InstallState = { step: 'done', version: '0.6.0' };
    expect(applyProgress(done, { event: 'installing' })).toBe(done);
    const err: InstallState = { step: 'error', message: 'x' };
    expect(applyProgress(err, { event: 'verified' })).toBe(err);
  });

  it('hors application, l’installation en un clic est indisponible', async () => {
    expect(await desktopSupport()).toEqual({ kind: null, available: false });
  });

  it('Windows : prête au redémarrage, sans mot de passe', () => {
    expect(describeInstall({ step: 'done', version: '0.22.0' }, 'windows')).toBe("Version 0.22.0 prête. Redémarre le jeu pour l'installer.");
    expect(describeInstall({ step: 'installing' }, 'windows')).toBe('Installation…');
    expect(describeInstall({ step: 'installing' }, 'macos')).toBe('Installation…');
    expect(describeInstall({ step: 'done', version: '0.22.0' }, 'macos')).toMatch(/installée/);
  });

  it('fichier proposé pour Windows et macOS', () => {
    expect(installHints('0.22.0', 'desktop', 'windows')).toEqual(['IdleDataLab_0.22.0_x64-setup.exe']);
    expect(installHints('0.22.0', 'desktop', 'macos')).toEqual(['IdleDataLab_0.22.0_universal.dmg']);
  });

  it('la commande proposée correspond au type d’installation', () => {
    expect(installHints('0.6.0', 'desktop', 'arch')).toEqual(['sudo pacman -U idledatalab-0.6.0-1-x86_64.pkg.tar.zst']);
    expect(installHints('0.6.0', 'desktop', 'appimage')).toEqual(['chmod +x IdleDataLab_0.6.0_amd64.AppImage']);
    expect(installHints('0.6.0', 'desktop')).toHaveLength(2);
  });
});

describe('Manifeste latest.json de la release', () => {
  it('donne une adresse et une signature pour Linux, Windows et macOS', async () => {
    // @ts-expect-error script Node sans déclaration de types
    const { buildManifest, packageFiles } = await import('../scripts/update-manifest.mjs');
    const files = packageFiles('0.22.0') as Record<string, string>;
    const signatures = Object.fromEntries(Object.keys(files).map((k) => [k, `sig-${files[k]}`]));
    const m = buildManifest({ version: '0.22.0', notes: 'n', pubDate: '2026-12-08T00:00:00.000Z', repository: 'o/r', signatures });
    expect(Object.keys(m.platforms).sort()).toEqual([
      'darwin-aarch64',
      'darwin-x86_64',
      'linux-x86_64-appimage',
      'linux-x86_64-arch',
      'linux-x86_64-deb',
      'windows-x86_64',
    ]);
    expect(m.platforms['linux-x86_64-deb'].url).toBe('https://github.com/o/r/releases/download/v0.22.0/IdleDataLab_0.22.0_amd64.deb');
    expect(m.platforms['linux-x86_64-arch'].signature).toBe('sig-idledatalab-0.22.0-1-x86_64.pkg.tar.zst');
    expect(m.platforms['windows-x86_64'].url).toBe('https://github.com/o/r/releases/download/v0.22.0/IdleDataLab_0.22.0_x64-setup.exe');
    expect(m.platforms['darwin-aarch64'].url).toBe('https://github.com/o/r/releases/download/v0.22.0/IdleDataLab_0.22.0_universal.app.tar.gz');
    expect(m.platforms['darwin-x86_64']).toEqual(m.platforms['darwin-aarch64']);
    const { 'windows-x86_64': _windows, ...sansWindows } = signatures;
    expect(() => buildManifest({ version: '0.22.0', notes: '', pubDate: '', repository: 'o/r', signatures: sansWindows })).toThrow(
      /Signature manquante pour windows-x86_64/,
    );
  });
});

describe('Installation automatique', () => {
  it('est activée par défaut et se désactive', () => {
    const map = new Map<string, string>();
    const store: KeyValue = { getItem: (k) => map.get(k) ?? null, setItem: (k, v) => void map.set(k, v) };
    expect(autoInstallEnabled(store)).toBe(true);
    expect(autoInstallEnabled(null)).toBe(true);
    setAutoInstall(store, false);
    expect(autoInstallEnabled(store)).toBe(false);
    setAutoInstall(store, true);
    expect(autoInstallEnabled(store)).toBe(true);
  });
});
