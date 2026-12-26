import { describe, expect, it } from 'vitest';
import { styleOf, type ArchId } from '../src/content/hardware';
import { BELT, TABLE, production, spotAt } from '../src/ui/game/scene/parts/production';
import { parked, workstations } from '../src/ui/game/scene/parts/workstations';
import { FOUNDER, LAYOUT, LIGHTS, lookOf, type SceneDesk } from '../src/ui/game/scene/sceneModel';
import { PROTO_LIMIT, faceColors, protoVolumes } from '../src/ui/game/protoVolumes';

const HW: ArchId[] = ['calc', 'pc', 'console', 'server', 'supercalc', 'portable', 'mobile', 'handheld', 'camera', 'player', 'tablet', 'watch', 'vr'];

describe('lot 10 : prototype en volumes', () => {
  it('chaque forme visible a une recette qui tient sur l’établi', () => {
    for (const a of HW)
      for (const s of styleOf(a).shapes.filter((o) => !o.hidden)) {
        const v = protoVolumes(a, s.id);
        expect(v.length, `${a}/${s.id}`).toBeGreaterThan(0);
        for (const b of v) {
          expect(Math.abs(b.x) <= PROTO_LIMIT.x + 1e-9 && Math.abs(b.x + b.w) <= PROTO_LIMIT.x + 1e-9, `${a}/${s.id} x`).toBe(true);
          expect(Math.abs(b.y) <= PROTO_LIMIT.y + 1e-9 && Math.abs(b.y + b.d) <= PROTO_LIMIT.y + 1e-9, `${a}/${s.id} y`).toBe(true);
          expect(b.z >= 0 && b.z + b.h <= PROTO_LIMIT.h, `${a}/${s.id} z`).toBe(true);
          expect(b.w > 0 && b.d > 0 && b.h > 0).toBe(true);
        }
      }
  });
  it('deux formes d’une même architecture donnent des volumes différents', () => {
    for (const a of HW) {
      const sigs = styleOf(a).shapes.filter((o) => !o.hidden).map((s) => JSON.stringify(protoVolumes(a, s.id)));
      expect(new Set(sigs).size, a).toBe(sigs.length);
    }
  });
  it('forme cachée ou inconnue : boîtier générique, un seul volume', () => {
    expect(protoVolumes('calc', 'ultrafin')).toHaveLength(1);
    expect(protoVolumes('pc', 'inexistante')).toHaveLength(1);
    expect(protoVolumes('os', 'tour')).toEqual([{ x: -0.25, y: -0.06, z: 0, w: 0.5, d: 0.12, h: 30, tone: 'body' }]);
  });
  it('teintes : écran fixe, translucide transparent, métal plus clair que plastique', () => {
    expect(faceColors('#c8443a', 'plastique', 'screen').top).toBe('#1d2430');
    expect(faceColors('#c8443a', 'translucide', 'body').opacity).toBeLessThan(1);
    expect(faceColors('#c8443a', 'plastique', 'body').opacity).toBe(1);
    expect(faceColors('#808080', 'alu', 'body').top).not.toBe(faceColors('#808080', 'plastique', 'body').top);
  });
});

describe('postes 3D répétés', () => {
  const team: SceneDesk[] = (['bureau', 'labo', 'soudure', 'dessin'] as const).map((station, seat) => ({
    station, seat, x: seat * 2, y: 1, founder: !seat, name: String(seat), look: seat ? lookOf(String(seat)) : FOUNDER,
  }));
  const rest = { screens: 'vert', working: true, hover: false, phone: 'cadran', folder: false } as const;
  const place = (o: Partial<Parameters<typeof workstations>[1]> = {}, desks = team) => {
    const batches = workstations(desks, { ...rest, ...o });
    expect(new Set(batches.map((b) => b.part)).size).toBe(batches.length); // une partie = un seul appel de dessin
    return (part: string) => batches.find((b) => b.part === part)?.spots ?? [];
  };

  it.each(['vert', 'couleur', 'plat'] as const)('époque %s : bons écrans et bons outils, au bon endroit', (era) => {
    const at = place({ screens: era });
    // Le laboratoire a un microscope à la place de l'écran.
    expect(at(`ecran-${era}`).map((s) => s.seat)).toEqual([0, 2, 3]);
    expect(at(`dalle-${era}`).map((s) => [s.x, s.y])).toEqual(at(`ecran-${era}`).map((s) => [s.x, s.y]));
    for (const other of ['vert', 'couleur', 'plat'].filter((e) => e !== era)) expect(at(`ecran-${other}`)).toEqual([]);
    for (const [part, seat] of [['labo', 1], ['soudure', 2], ['dalle-scope', 2], ['dessin', 3]] as const) expect(at(part).map((s) => s.seat), part).toEqual([seat]);
    // Écran centré au bureau, décalé pour laisser la place à l'outil ailleurs.
    expect(at(`ecran-${era}`).map((s) => +(s.y - 1).toFixed(2))).toEqual([0.8, 0.48, 0.48]);
  });

  it('chaque occupant a son corps, sa tenue et sa coiffure', () => {
    const at = place();
    for (const part of ['plateau', 'pieds', 'caisson', 'assise', 'buste', 'bras', 'mains', 'tete']) expect(at(part).map((s) => [s.seat, s.x, s.y]), part).toEqual([[0, 0, 1], [1, 2, 1], [2, 4, 1], [3, 6, 1]]);
    team.forEach((d, i) => {
      expect(at('buste')[i].color).toBe(d.look.hoodie);
      expect([at('mains')[i].color, at('tete')[i].color]).toEqual([d.look.skin, d.look.skin]);
      expect(at(`coiffure-${d.look.cut}`).find((s) => s.seat === d.seat)?.color).toBe(d.look.hair);
    });
    expect([0, 1, 2].flatMap((c) => at(`coiffure-${c}`))).toHaveLength(4);
  });

  it('la coiffure dépend du nom, et les trois existent', () => {
    expect(lookOf('Ada').cut).toBe(lookOf('Ada').cut);
    expect(new Set(Array.from({ length: 60 }, (_, i) => lookOf(`n${i}`).cut))).toEqual(new Set([0, 1, 2]));
    expect(FOUNDER.cut).toBe(0);
  });

  it('téléphone et dossier : seulement chez le fondateur', () => {
    const at = place({ phone: 'touches', folder: true });
    expect(at('tel-touches').map((s) => s.seat)).toEqual([0]);
    expect(at('tel-cadran')).toEqual([]);
    expect(at('dossier').map((s) => s.seat)).toEqual([0]);
    expect(place({ folder: true }, team.slice(1))('dossier')).toEqual([]);
  });

  it('survol et écrans : l’éclairage suit le bureau visé et le travail en cours', () => {
    const founder = team.slice(0, 1);
    expect(place({ hover: true }, founder)('plateau')[0].color).not.toBe(place({}, founder)('plateau')[0].color);
    expect(place({ working: false })('dalle-vert')[0].color).not.toBe(place()('dalle-vert')[0].color);
    expect(place({ working: false })('dalle-scope')[0].color).not.toBe(place()('dalle-scope')[0].color);
  });
});

describe('voitures garées (lot 55)', () => {
  const cars = [
    { x: 0.5, y: 6.9, w: 0.9, d: 1.5, color: '#c8443a' },
    { x: 1.7, y: 6.9, w: 0.9, d: 1.5, color: '#2b2a33' },
  ];
  it('une carrosserie par place, à sa couleur ; vitres, roues et phares gardent les leurs', () => {
    expect(parked(cars)).toEqual([
      { part: 'voiture-caisse', spots: [{ seat: 0, x: 0.5, y: 6.9, color: '#c8443a' }, { seat: 1, x: 1.7, y: 6.9, color: '#2b2a33' }] },
      { part: 'voiture-details', spots: [{ seat: 0, x: 0.5, y: 6.9, color: '#ffffff' }, { seat: 1, x: 1.7, y: 6.9, color: '#ffffff' }] },
    ]);
  });
});

describe('machines de production (lot 56)', () => {
  const at = (loc: 'usine' | 'campus', o: Partial<Parameters<typeof production>[1]> = {}) => {
    const batches = production(LAYOUT[loc].flow!, { cartons: 0, shipping: false, robots: false, ...o });
    expect(new Set(batches.map((b) => b.part)).size).toBe(batches.length); // une partie = un seul appel de dessin
    for (const b of batches) expect(b.spots.length, b.part).toBeGreaterThan(0);
    return (part: string) => batches.find((b) => b.part === part)?.spots ?? [];
  };

  it.each([['usine', [2, 3, 4, 5]], ['campus', [2, 3, 4, 5, 6]]] as const)('%s : le tapis couvre toute la chaîne, un rouleau à chaque bout', (loc, cells) => {
    expect(at(loc)('tapis').map((s) => s.x)).toEqual(cells);
    expect(at(loc)('tapis-bout').map((s) => s.x)).toEqual([...LAYOUT[loc].flow!.line]);
  });

  it('deux robots, quatre avec l’usine automatisée, chacun sur son socle', () => {
    for (const [robots, n] of [[false, 2], [true, 4]] as const) {
      const arms = at('usine', { robots })('robot-bras');
      expect(arms).toHaveLength(n);
      expect(at('usine', { robots })('robot-socle').map((s) => [s.x, s.y])).toEqual(arms.map((s) => [s.x, s.y]));
      for (const s of arms) expect(s.x > 2.3 && s.x < 5.7).toBe(true);
    }
  });

  it('cartons : trois sur le tapis, puis ceux de la table selon les ventes', () => {
    for (const cartons of [0, 1, 2, 3] as const) {
      const all = at('usine', { cartons })('carton');
      expect(all.filter((s) => s.z === BELT)).toHaveLength(3);
      const ready = all.filter((s) => s.z === TABLE);
      expect(ready).toHaveLength(cartons);
      const p = LAYOUT.usine.flow!.packing;
      for (const s of ready) expect(s.x - 0.19 >= p.x && s.x + 0.19 <= p.x + p.w && s.y - 0.19 >= p.y && s.y + 0.19 <= p.y + 0.65).toBe(true);
      ready.slice(1).forEach((s, i) => expect(s.x - ready[i].x).toBeGreaterThan(0.38));
    }
  });

  it('des ventes : camion au quai, voyant vert et un carton qui part ; sinon voyant rouge', () => {
    const idle = at('campus');
    const busy = at('campus', { shipping: true });
    expect(idle('camion')).toEqual([]);
    expect(busy('camion').map((s) => [s.x, s.y])).toEqual([[9.3, 2.6]]);
    expect([idle('voyant')[0].color, busy('voyant')[0].color]).toEqual(['#c8443a', '#3ddc84']);
    expect(busy('carton')).toHaveLength(idle('carton').length + 1);
  });

  it('les cartons restent sur la chaîne, et celui du quai va de la table au camion', () => {
    const f = LAYOUT.usine.flow!;
    const all = at('usine', { shipping: true, cartons: 1 })('carton');
    for (let t = 0; t < 30; t += 0.7) {
      for (const s of all.filter((c) => c.z === BELT)) {
        const [x, y] = spotAt(s, t);
        expect(x - 0.19 >= f.line[0] && x + 0.19 <= f.line[1] && y === 0.7).toBe(true);
      }
      const ready = all.find((c) => c.z === TABLE)!;
      expect(spotAt(ready, t)).toEqual([ready.x, ready.y]);
    }
    const parcel = all.find((c) => c.z === 0)!;
    expect(spotAt(parcel, 0)).toEqual([parcel.x, parcel.y]);
    expect(spotAt(parcel, 3.999)[0]).toBeGreaterThan(f.truck.x);
  });
});

describe('pièces modelées', () => {
  it('garage, atelier et usine ont leur pièce et leur lumière ; le campus garde les siennes', () => {
    expect((['garage', 'atelier', 'usine', 'campus'] as const).map((l) => LAYOUT[l].modeled)).toEqual(['garage', 'atelier', 'usine', undefined]);
    const old = { sky: 0.45, sun: 1.15, sunColor: '#ffffff', span: 24, map: 1024, bias: 0 };
    expect(LIGHTS.campus).toEqual(old);
    const tone = ({ sky, sun, sunColor }: typeof old) => ({ sky, sun, sunColor });
    expect(tone(LIGHTS.garage)).toEqual(tone(LIGHTS.atelier));
    expect(tone(LIGHTS.usine)).toEqual(tone(LIGHTS.atelier));
    expect(LIGHTS.garage.sun).toBeGreaterThan(old.sun);
  });

  it('la lumière est recréée au déménagement : chaque lieu modelé a son propre cadre d’ombres', () => {
    // three.js ne relit ce cadre qu'à la création de la lumière, dont il est la clé.
    expect(new Set(Object.values(LIGHTS).map((l) => l.span)).size).toBe(4);
  });
});
