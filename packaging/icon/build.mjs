// Produit toutes les icônes à partir de public/favicon.svg, avec le générateur de Tauri.
// Usage, depuis la racine du dépôt : node packaging/icon/build.mjs
import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const SOURCE = 'public/favicon.svg';
const dir = mkdtempSync(join(tmpdir(), 'icone-'));
const tauri = (input, out, sizes = []) =>
  execFileSync('npx', ['tauri', 'icon', input, '-o', join(dir, out), ...sizes.flatMap((s) => ['-p', String(s)])], { stdio: ['ignore', 'ignore', 'inherit'] });

/** Fond sans coins arrondis et dessin réduit : un téléphone découpe les bords à sa façon. */
function fullBleed(svg) {
  const out = svg.replace(' rx="14" fill="#2a7478"', ' fill="#2a7478"').replace('<g>', '<g transform="translate(32 32) scale(.78) translate(-32 -32.5)">');
  if (out.length <= svg.length || out.includes('rx="14"')) throw new Error(`${SOURCE} a changé de forme : adapter fullBleed.`);
  return out;
}

try {
  const full = join(dir, 'plein.svg');
  writeFileSync(full, fullBleed(readFileSync(SOURCE, 'utf8')));
  tauri(SOURCE, 'bureau');
  tauri(SOURCE, 'web', [192, 512]);
  tauri(full, 'plein', [180, 512]);
  for (const f of ['32x32.png', '128x128.png', '128x128@2x.png', 'icon.png', 'icon.ico']) copyFileSync(join(dir, 'bureau', f), `src-tauri/icons/${f}`);
  for (const [from, to] of [['web/192x192', 'icon-192'], ['web/512x512', 'icon-512'], ['plein/180x180', 'apple-touch-icon'], ['plein/512x512', 'icon-maskable-512']]) copyFileSync(join(dir, `${from}.png`), `public/${to}.png`);
} finally {
  rmSync(dir, { recursive: true, force: true });
}
