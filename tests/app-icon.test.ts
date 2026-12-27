import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';

const root = new URL('../', import.meta.url);
const file = (path: string) => readFileSync(new URL(path, root));
const text = (path: string) => file(path).toString('utf8');

interface Png { width: number; height: number; at(x: number, y: number): [number, number, number, number] }

/** Lit un PNG RGBA 8 bits non entrelacé, le seul format accepté par Tauri. */
function png(data: Buffer): Png {
  expect(data.subarray(1, 4).toString()).toBe('PNG');
  const width = data.readUInt32BE(16);
  const height = data.readUInt32BE(20);
  expect([...data.subarray(24, 29)], 'RGBA, 8 bits, non entrelacé').toEqual([8, 6, 0, 0, 0]);
  const parts: Buffer[] = [];
  for (let p = 8; p < data.length; ) {
    const size = data.readUInt32BE(p);
    if (data.subarray(p + 4, p + 8).toString() === 'IDAT') parts.push(data.subarray(p + 8, p + 8 + size));
    p += size + 12;
  }
  const raw = inflateSync(Buffer.concat(parts));
  const row = width * 4;
  const px = new Uint8Array(row * height);
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (row + 1)];
    for (let i = 0; i < row; i++) {
      const a = i >= 4 ? px[y * row + i - 4] : 0;
      const b = y ? px[(y - 1) * row + i] : 0;
      const c = y && i >= 4 ? px[(y - 1) * row + i - 4] : 0;
      const [pa, pb, pc] = [Math.abs(b - c), Math.abs(a - c), Math.abs(a + b - 2 * c)];
      const guess = [0, a, b, (a + b) >> 1, pa <= pb && pa <= pc ? a : pb <= pc ? b : c][filter];
      px[y * row + i] = raw[y * (row + 1) + 1 + i] + guess;
    }
  }
  return { width, height, at: (x, y) => [...px.subarray((y * width + x) * 4, (y * width + x) * 4 + 4)] as [number, number, number, number] };
}

/** Les images d'un fichier .ico, dans l'ordre. */
function ico(data: Buffer): Png[] {
  return Array.from({ length: data.readUInt16LE(4) }, (_, i) => {
    const e = 6 + i * 16;
    const start = data.readUInt32LE(e + 12);
    return png(data.subarray(start, start + data.readUInt32LE(e + 8)));
  });
}

const TEAL = [42, 116, 120];
const near = (p: number[], c: number[]) => c.every((v, i) => Math.abs(p[i] - v) <= 3);
const corners = (i: Png) => [i.at(0, 0), i.at(i.width - 1, 0), i.at(0, i.height - 1), i.at(i.width - 1, i.height - 1)].map((p) => p[3]);

/** Le dessin choisi : boîtier beige, écran sombre, fond bleu-vert, trois barres. */
function expectComputer(i: Png, scale = 1) {
  const at = (x: number, y: number) => i.at(...([x, y].map((v) => Math.floor(((v - 32) * scale + 32) / 64 * i.width)) as [number, number]));
  expect(near(at(32, 11.5), [246, 239, 226]), 'boîtier').toBe(true);
  expect(near(at(24, 20), [28, 43, 51]), 'écran').toBe(true);
  expect(near(at(41, 26), [243, 167, 92]), 'barre haute').toBe(true);
}

describe('Icône de l’application (lot 66)', () => {
  it.each([['32x32', 32], ['128x128', 128], ['128x128@2x', 256], ['icon', 512]] as const)('bureau : %s.png a la bonne taille et des coins transparents', (name, size) => {
    const i = png(file(`src-tauri/icons/${name}.png`));
    expect([i.width, i.height]).toEqual([size, size]);
    expect(corners(i)).toEqual([0, 0, 0, 0]);
    expectComputer(i);
  });

  it('Windows : les six tailles demandées', () => {
    const layers = ico(file('src-tauri/icons/icon.ico'));
    expect(layers.map((l) => l.width)).toEqual([16, 24, 32, 48, 64, 256]);
    for (const l of layers) expect(corners(l)).toEqual([0, 0, 0, 0]);
    expectComputer(layers.at(-1)!);
  });

  it('téléphone : fond plein, et tout le dessin dans le cercle que le système ne coupe jamais', () => {
    for (const [name, size] of [['icon-maskable-512', 512], ['apple-touch-icon', 180]] as const) {
      const i = png(file(`public/${name}.png`));
      expect([i.width, i.height]).toEqual([size, size]);
      let outside = 0;
      for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
        const p = i.at(x, y);
        if (p[3] !== 255) outside++;
        // Cercle central de 80 % : https://web.dev/articles/maskable-icon
        else if (Math.hypot(x + 0.5 - size / 2, y + 0.5 - size / 2) > size * 0.4 && !near(p, TEAL)) outside++;
      }
      expect(outside, name).toBe(0);
      expect(near(i.at(size / 2, size / 2), TEAL), 'le dessin est présent').toBe(false);
    }
  });

  it('ne garde aucun reste de l’ancienne icône, et reste léger', () => {
    expect(text('public/favicon.svg')).not.toContain('#0f1318');
    const images = readdirSync(new URL('public/', root)).filter((f) => f.endsWith('.png'));
    expect(images.reduce((s, f) => s + file(`public/${f}`).length, 0)).toBeLessThan(60_000);
  });
});

describe('Raccourci sur téléphone (lot 66)', () => {
  const manifest = () => JSON.parse(text('public/manifest.json'));
  const html = text('index.html');
  const css = text('src/ui/game/css/theme.css');
  const bg = /--bg: (#\w{6});/.exec(css)![1];

  it('chaque image annoncée existe, à la taille annoncée, avec une adresse relative', () => {
    const { icons, start_url } = manifest();
    expect(start_url).toBe('./');
    for (const i of icons) {
      expect(i.src).toMatch(/^[a-z0-9-]+\.png$/);
      expect(`${png(file(`public/${i.src}`)).width}x${png(file(`public/${i.src}`)).height}`).toBe(i.sizes);
    }
    // Une image « maskable » sert seule : ailleurs, ses marges la feraient paraître trop petite.
    expect(icons.map((i: { sizes: string; purpose: string }) => `${i.sizes} ${i.purpose}`)).toEqual(['192x192 any', '512x512 any', '512x512 maskable']);
  });

  it('ouvre le jeu dans le navigateur, pour garder la même partie', () => {
    expect(manifest()).toMatchObject({ name: 'IdleDataLab', short_name: 'IdleDataLab', lang: 'fr', display: 'browser' });
  });

  it('la page et le raccourci ont les couleurs du jeu', () => {
    expect(manifest()).toMatchObject({ theme_color: bg, background_color: bg });
    expect(html).toContain(`<meta name="theme-color" content="${bg}" />`);
    expect(html).toContain('<meta name="color-scheme" content="light" />');
  });

  it('la page cite des fichiers qui existent, par une adresse relative', () => {
    const links = [...html.matchAll(/<link rel="(icon|apple-touch-icon|manifest)" href="\.\/([^"]+)"/g)].map((m) => [m[1], m[2]]);
    expect(links.map((l) => l[0]).sort()).toEqual(['apple-touch-icon', 'icon', 'manifest']);
    for (const [, f] of links) expect(existsSync(new URL(`public/${f}`, root)), f).toBe(true);
  });
});
