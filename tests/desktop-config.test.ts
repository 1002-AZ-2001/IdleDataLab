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
});
