/** Lot 69 : le moteur est rangé par thème dans `src/game/engine/` ; `engine.ts` n'en garde que la liste publique. */
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const game = join(process.cwd(), 'src/game');
const dir = join(game, 'engine');
const files = existsSync(dir) ? readdirSync(dir).map((name) => ({ name, text: readFileSync(join(dir, name), 'utf8') })) : [];

describe('Fichiers du moteur (lot 69)', () => {
  it('engine.ts ne contient que des réexports nommés', () => {
    const code = readFileSync(join(game, 'engine.ts'), 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '');
    expect(code.replace(/export (?:type )?\{[^}*]*\} from '\.\/engine\/[a-z]+';/g, '').trim()).toBe('');
  });

  it('aucun fichier du moteur ne passe par la liste publique', () => {
    expect(files.length).toBeGreaterThan(0);
    expect(files.filter((f) => /from '\.\.\/engine'/.test(f.text)).map((f) => f.name)).toEqual([]);
  });

  it('chaque fichier dit à quoi il sert et reste court', () => {
    expect(files.length).toBeGreaterThan(0);
    expect(files.filter((f) => !f.text.startsWith('/**')).map((f) => f.name)).toEqual([]);
    expect(files.filter((f) => f.text.split('\n').length > 400).map((f) => f.name)).toEqual([]);
  });
});
