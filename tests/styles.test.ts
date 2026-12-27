/** Lot 69 : une règle de style ne vise que des classes écrites dans le code. */
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { expect, it } from 'vitest';

const src = join(process.cwd(), 'src');
const files = readdirSync(src, { recursive: true }).map(String);
const read = (ext: RegExp) => files.filter((f) => ext.test(f)).map((f) => readFileSync(join(src, f), 'utf8')).join('\n');

/** Classes composées à l'exécution : `is-${jauge}` (Dialogs) et `g-deal-${jauge}` (Contracts). */
const COMPOSED = ['is-tech', 'is-design', 'g-deal-tech', 'g-deal-design'];

it('aucune règle morte : chaque classe des styles est écrite dans le code', () => {
  const css = read(/\.css$/).replace(/\/\*[\s\S]*?\*\//g, '').replace(/^@import .*$/gm, '').replace(/\{[^{}]*\}/g, '{}');
  const code = new Set(read(/\.tsx?$/).match(/[a-zA-Z][\w-]*/g));
  const used = [...new Set([...css.matchAll(/\.([a-zA-Z][\w-]*)/g)].map((m) => m[1]))];
  expect(used.length).toBeGreaterThan(200);
  expect(used.filter((c) => !code.has(c) && !COMPOSED.includes(c)).sort()).toEqual([]);
});
