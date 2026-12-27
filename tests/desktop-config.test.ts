import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

describe('Configuration de l’application de bureau', () => {
  const conf = JSON.parse(readFileSync(new URL('../src-tauri/tauri.conf.json', import.meta.url), 'utf8'));
  const icons: string[] = conf.bundle.icon;

  it('fournit l’icône exigée par Windows (.ico), et rien pour macOS', () => {
    expect(icons.some((i) => i.endsWith('.ico'))).toBe(true);
    expect(icons.some((i) => i.endsWith('.icns'))).toBe(false);
    expect(conf.bundle.macOS).toBeUndefined();
  });

  it('chaque icône déclarée existe', () => {
    for (const i of icons) expect(existsSync(new URL(`../src-tauri/${i}`, import.meta.url)), i).toBe(true);
  });

  it('le son est livré avec chaque paquet Linux (lot 65)', () => {
    // AppImage : les composants audio ne sont inclus que sur demande. Arch : la sortie audio est dans gst-plugins-good.
    expect(conf.bundle.linux.appimage.bundleMediaFramework).toBe(true);
    const pkgbuild = readFileSync(new URL('../packaging/arch/PKGBUILD', import.meta.url), 'utf8');
    const line = (key: string) => pkgbuild.split('\n').find((l) => l.startsWith(`${key}=`)) ?? '';
    expect(line('depends')).toContain("'gst-plugins-good'");
    expect(line('pkgdesc')).toContain('hardware');
    expect(line('pkgdesc')).not.toContain('datacenter');
  });
});
