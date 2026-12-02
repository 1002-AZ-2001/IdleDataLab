import { describe, expect, it } from 'vitest';
import { checkGithub, deployedVersion, extractHighlights, isNewer, parseRelease, parseVersion, type KeyValue } from '../src/update/update';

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
