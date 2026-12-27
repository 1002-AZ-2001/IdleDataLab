import { describe, expect, it } from 'vitest';
import { styleOf, type ArchId } from '../src/content/hardware';
import { BELT, TABLE, production, spotAt, turnAt } from '../src/ui/game/scene/parts/production';
import { parked, workstations } from '../src/ui/game/scene/parts/workstations';
import { EQUIPMENT, PLACE, flowOf, type Equipment } from '../src/ui/game/scene/equipment';
import { FOUNDER, LAYOUT, lookOf, type SceneDesk } from '../src/ui/game/scene/sceneModel';
import { PROTO_LIMIT, faceColors, protoVolumes } from '../src/ui/game/protoVolumes';

const HW: ArchId[] = ['calc', 'pc', 'console', 'server', 'supercalc', 'portable', 'mobile', 'handheld', 'camera', 'player', 'tablet', 'watch', 'vr', 'earbuds', 'printer'];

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

describe('machines de production (lots 56 et 59)', () => {
  const ALL = Object.keys(EQUIPMENT) as Equipment[];
  const at = (owned: Equipment[] = [], o: Partial<{ cartons: 0 | 1 | 2 | 3; shipping: boolean }> = {}, loc: 'usine' | 'campus' = 'usine') => {
    const batches = production({ ...flowOf(LAYOUT[loc].flow!, owned), cartons: 0, shipping: false, owned, ...o });
    expect(new Set(batches.map((b) => b.part)).size).toBe(batches.length); // une partie = un seul appel de dessin
    for (const b of batches) expect(b.spots.length, b.part).toBeGreaterThan(0);
    return (part: string) => batches.find((b) => b.part === part)?.spots ?? [];
  };
  const parts = (owned: Equipment[]) => production({ ...flowOf(LAYOUT.usine.flow!, owned), cartons: 0, shipping: false, owned }).map((b) => b.part);

  it.each(['usine', 'campus'] as const)('%s : chaîne courte au départ, deux fois plus longue une fois optimisée', (loc) => {
    expect(at([], {}, loc)('tapis').map((s) => s.x)).toEqual([8, 9, 10, 11, 12, 13]);
    expect(at(['chaine'], {}, loc)('tapis').map((s) => s.x)).toEqual([2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13]);
    for (const owned of [[], ['chaine']] as Equipment[][]) {
      const f = flowOf(LAYOUT[loc].flow!, owned);
      expect(at(owned, {}, loc)('tapis-bout').map((s) => s.x)).toEqual([...f.line]);
      // La réception reste juste avant la chaîne.
      expect(f.line[0] - f.reception.x - f.reception.w).toBeCloseTo(0.2, 5);
    }
  });

  it('halle de départ : deux postes manuels, un rayonnage, aucun robot', () => {
    expect(at()('poste-manuel')).toHaveLength(2);
    expect(at()('rayonnage')).toHaveLength(1);
    for (const p of ['robot-bras', 'robot-socle', 'machine-pose', 'cabine', 'rayon-bacs', 'petit-train', 'portique-lecture', 'cellule', 'robot-mobile', 'borne']) expect(at()(p), p).toEqual([]);
  });

  it('chaque achat de la halle change ce qu’on y voit ; les conteneurs vont dans la cour', () => {
    const start = JSON.stringify(production({ ...flowOf(LAYOUT.usine.flow!, []), cartons: 0, shipping: false, owned: [] }));
    for (const id of ALL) {
      const now = JSON.stringify(production({ ...flowOf(LAYOUT.usine.flow!, [id]), cartons: 0, shipping: false, owned: [id] }));
      if (id === 'conteneurs') expect(now, id).toBe(start);
      else expect(now, id).not.toBe(start);
    }
    expect(parts(['cms'])).toContain('machine-pose');
    expect(parts(['qualite'])).toContain('cabine');
    expect(parts(['jat'])).toEqual(expect.arrayContaining(['rayon-bacs', 'petit-train']));
    expect(parts(['suivi'])).toContain('portique-lecture');
    expect(parts(['tests'])).toEqual(expect.arrayContaining(['cellule', 'robot-bras']));
    expect(parts(['autonome'])).toEqual(expect.arrayContaining(['robot-mobile', 'borne']));
    expect(at(['entrepots'])('rayonnage')).toHaveLength(8);
  });

  it('usine automatisée : quatre robots sur leur socle, à la place des postes manuels', () => {
    for (const owned of [['usine-auto'], ['usine-auto', 'chaine'], ['usine-auto', 'chaine', 'cms']] as Equipment[][]) {
      const [x0, x1] = flowOf(LAYOUT.usine.flow!, owned).line;
      const arms = at(owned)('robot-bras');
      expect(arms).toHaveLength(4);
      expect(at(owned)('robot-socle').map((s) => [s.x, s.y])).toEqual(arms.map((s) => [s.x, s.y]));
      expect(at(owned)('poste-manuel')).toEqual([]);
      for (const s of arms) {
        expect(s.x > x0 + 0.3 && s.x < x1 - 0.3).toBe(true);
        // Un bras tourne : il lui faut 0,45 case de chaque côté, machine de pose comprise.
        expect(s.x + 0.45 < PLACE.cms.x || s.x - 0.45 > PLACE.cms.x + PLACE.cms.w).toBe(true);
      }
      arms.slice(1).forEach((s, i) => expect(s.x - arms[i].x).toBeGreaterThan(0.85));
    }
  });

  it.each(['usine', 'campus'] as const)('%s : rien ne se touche dans la halle, quels que soient les achats', (loc) => {
    type Box = { x: number; y: number; w: number; d: number };
    const hit = (a: Box, b: Box) => a.x < b.x + b.w - 1e-9 && b.x < a.x + a.w - 1e-9 && a.y < b.y + b.d - 1e-9 && b.y < a.y + a.d - 1e-9;
    for (let k = 0; k < 2 ** ALL.length; k++) {
      const owned = ALL.filter((_, i) => k & (1 << i));
      const f = flowOf(LAYOUT[loc].flow!, owned);
      const list: [string, Box][] = [
        ['chaîne', { x: f.line[0], y: 0.3, w: f.line[1] - f.line[0], d: 0.8 }], ['réception', f.reception], ['test', f.test], ['emballage', f.packing], ['quai', f.dock],
        ['rayonnage', { ...PLACE.rayonnage, x: 0, y: 2.2 }],
      ];
      if (!owned.includes('usine-auto')) for (const x of PLACE.manuel.at) list.push([`poste ${x}`, { x, y: PLACE.manuel.y, w: PLACE.manuel.w, d: PLACE.manuel.d }]);
      for (const id of ['cabine', 'jat', 'cellule', 'portique'] as const) if (owned.includes(({ cabine: 'qualite', jat: 'jat', cellule: 'tests', portique: 'suivi' } as const)[id])) list.push([id, PLACE[id]]);
      if (owned.includes('entrepots')) for (const [x, y] of PLACE.rayonnage.more) list.push([`rayonnage ${x}`, { x, y, w: PLACE.rayonnage.w, d: PLACE.rayonnage.d }]);
      if (owned.includes('autonome')) {
        for (const x of PLACE.borne.at) list.push([`borne ${x}`, { x, y: PLACE.borne.y, w: PLACE.borne.w, d: PLACE.borne.d }]);
        const { x, y, w, d } = PLACE.tour;
        const m = 0.45; // demi-diagonale d'un robot mobile
        for (const [side, b] of Object.entries({ haut: { x: x - m, y: y - m, w: w + 2 * m, d: 2 * m }, bas: { x: x - m, y: y + d - m, w: w + 2 * m, d: 2 * m } })) list.push([side, b]);
        for (const [side, b] of Object.entries({ gauche: { x: x - m, y: y + m, w: 2 * m, d: d - 2 * m }, droite: { x: x + w - m, y: y + m, w: 2 * m, d: d - 2 * m } })) list.push([side, b]);
      }
      list.forEach(([a, box], i) => {
        expect(box.x >= 0 && box.y >= 0 && box.x + box.w <= 20 && box.y + box.d <= 13, `${a} dans la halle`).toBe(true);
        list.slice(i + 1).forEach(([b, other]) => { if (hit(box, other)) expect.fail(`${a} / ${b} avec ${owned.join()}`); });
      });
      // La machine de pose enjambe la chaîne, et rien d'autre.
      if (owned.includes('cms')) for (const [a, box] of list) if (a !== 'chaîne' && hit(PLACE.cms, box)) expect.fail(`machine de pose / ${a} avec ${owned.join()}`);
    }
  });

  it('les robots mobiles font le tour des îlots sans sauter, et se tiennent à distance', () => {
    const robots = at(['autonome'])('robot-mobile');
    expect(robots).toHaveLength(3);
    const { x, y, w, d } = PLACE.tour;
    let before = robots.map((s) => spotAt(s, 0));
    let turn = robots.map((s) => turnAt(s, 0));
    const seen = new Set<string>();
    for (let t = 0.05; t < robots[0].loop!.seconds + 1; t += 0.05) {
      const now = robots.map((s) => spotAt(s, t));
      now.forEach(([a, b], i) => {
        expect(Math.hypot(a - before[i][0], b - before[i][1])).toBeLessThan(0.1);
        const edge = Math.min(Math.abs(a - x), Math.abs(a - x - w), Math.abs(b - y), Math.abs(b - y - d));
        expect(edge).toBeLessThan(1e-6);
        const da = Math.abs(turnAt(robots[i], t) - turn[i]) % (2 * Math.PI);
        expect(Math.min(da, 2 * Math.PI - da)).toBeLessThan(0.3);
        seen.add(`${Math.round(a)},${Math.round(b)}`);
      });
      now.forEach((p, i) => now.slice(i + 1).forEach((q) => expect(Math.hypot(p[0] - q[0], p[1] - q[1])).toBeGreaterThan(3)));
      before = now;
      turn = robots.map((s) => turnAt(s, t));
    }
    expect(seen.size).toBeGreaterThan(25);
    // Tour complet : retour au départ.
    const last = spotAt(robots[0], robots[0].loop!.seconds);
    expect(Math.hypot(last[0] - spotAt(robots[0], 0)[0], last[1] - spotAt(robots[0], 0)[1])).toBeLessThan(1e-6);
    expect(turnAt(at()('tapis')[0], 3)).toBe(0);
  });

  it('cartons : trois sur le tapis, puis ceux de la table selon les ventes', () => {
    for (const cartons of [0, 1, 2, 3] as const) {
      const all = at([], { cartons })('carton');
      expect(all.filter((s) => s.z === BELT)).toHaveLength(3);
      const ready = all.filter((s) => s.z === TABLE);
      expect(ready).toHaveLength(cartons);
      const p = LAYOUT.usine.flow!.packing;
      for (const s of ready) expect(s.x - 0.19 >= p.x && s.x + 0.19 <= p.x + p.w && s.y - 0.19 >= p.y && s.y + 0.19 <= p.y + 0.65).toBe(true);
      ready.slice(1).forEach((s, i) => expect(s.x - ready[i].x).toBeGreaterThan(0.38));
    }
  });

  it('des ventes : camion au quai, voyant vert et un carton qui part ; sinon voyant rouge', () => {
    const idle = at([], {}, 'campus');
    const busy = at([], { shipping: true }, 'campus');
    expect(idle('camion')).toEqual([]);
    expect(busy('camion').map((s) => [s.x, s.y])).toEqual([[20.4, 2.05]]);
    expect([idle('voyant')[0].color, busy('voyant')[0].color]).toEqual(['#c8443a', '#3ddc84']);
    expect(busy('carton')).toHaveLength(idle('carton').length + 1);
  });

  it('les cartons avancent à la même vitesse que sur l’ancienne petite chaîne', () => {
    const { path } = at(['chaine'])('carton')[0];
    expect(path!.dx / path!.seconds).toBeCloseTo(0.6, 1);
  });

  it('les cartons restent sur la chaîne, et celui du quai va de la table au camion par le portique', () => {
    for (const owned of [[], ['chaine', 'suivi']] as Equipment[][]) {
      const f = flowOf(LAYOUT.usine.flow!, owned);
      const all = at(owned, { shipping: true, cartons: 1 })('carton');
      for (let t = 0; t < 30; t += 0.7) {
        const belt = all.filter((c) => c.z === BELT).map((s) => spotAt(s, t));
        for (const [x, y] of belt) expect(x - 0.19 >= f.line[0] && x + 0.19 <= f.line[1] && y === 0.7).toBe(true);
        const ready = all.find((c) => c.z === TABLE)!;
        expect(spotAt(ready, t)).toEqual([ready.x, ready.y]);
      }
      const parcel = all.find((c) => c.z === 0)!;
      expect(spotAt(parcel, 0)).toEqual([parcel.x, parcel.y]);
      expect(spotAt(parcel, 3.999)[0]).toBeGreaterThan(f.truck.x);
      // Entre les montants du portique : 0,25 case de chaque côté au moins.
      for (let t = 0; t < 4; t += 0.02) {
        const [x, y] = spotAt(parcel, t);
        if (x > PLACE.portique.x - 0.2 && x < PLACE.portique.x + PLACE.portique.w + 0.2) expect(y - 0.19 > PLACE.portique.y + 0.25 && y + 0.19 < PLACE.portique.y + PLACE.portique.d - 0.25).toBe(true);
      }
    }
  });
});
