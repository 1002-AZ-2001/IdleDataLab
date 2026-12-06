# Lot 10 « Garage dessiné » Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Prototype de l'établi construit en volumes isométriques selon le produit, et affiches du mur élargies avec le dessin Esthétique du produit.

**Architecture:**
- Recettes de volumes et teintes de finition : fonctions pures dans `src/ui/game/protoVolumes.ts`.
- Projection isométrique (`P`, matrice du mur) : sortie de `Garage.tsx` vers `src/ui/game/iso.ts`.
- Dessin Esthétique : exposé en groupe SVG (`PreviewArt`) par `Preview.tsx`, réutilisé sur les affiches.

**Tech Stack:** TypeScript, React 19, Vite 8, Vitest, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-06-lot10-garage-dessine-design.md`

## Global Constraints

- Aucun changement dans `src/game/` ni `src/content/` : règles, équilibrage et sauvegarde (`GAME_VERSION` 8) inchangés.
- L'OS garde sa boîte sur l'établi : `[w, d, h] = [0.5, 0.12, 30]`.
- Formes cachées (options 0.17) : boîtier générique aux tailles actuelles de `Prototype`.
- Sans esthétique : forme `compact` de l'architecture, couleur `#c9c2b6`, finition `plastique`, étiquette « prototype ».
- Détails non dessinés sur l'établi.
- Affiches : largeur 1,3 case, pas de 1,45 case, 3 emplacements ; hauteur 70 (z), bas à `z0` = 72 (92 avec chaîne de montage).
- Aucune nouvelle dépendance ; aucune donnée personnelle dans le dépôt ; aucune nouvelle animation.

## Review Focus

- Deux prototypes sur l'établi de l'usine : ils ne se chevauchent pas et ne dépassent pas du plateau.
- Produit 0.17 avec forme cachée (ex. `ultrafin` sur calculatrice) : boîtier générique, pas d'erreur.
- Produit sans esthétique : silhouette `compact` grise, étiquette « prototype ».
- Affiche d'un OS : boîte dessinée, pas d'erreur de rendu.
- Affiches à 375 px, dans les 3 lieux : dans le mur, sans chevaucher fenêtre, étagère ou chaîne.

---

### Task 1: Recettes de volumes et teintes

**Files:**
- Create: `src/ui/game/protoVolumes.ts`.
- Test: `tests/garage.test.ts`.

**Interfaces:**
- Produces :
  - `type Tone = 'body' | 'dark' | 'screen' | 'keys'`.
  - `type Vol = { x: number; y: number; z: number; w: number; d: number; h: number; tone: Tone }`. Unités de case ; origine au centre du prototype, z = 0 sur le plateau.
  - `protoVolumes(arch: ArchId, shape: string): Vol[]`. Volumes ordonnés de l'arrière vers l'avant ; les marques (écran, touches, manette) sont de fines boîtes posées sur le corps.
  - `faceColors(hex: string, finish: string, tone: Tone): { top: string; left: string; right: string; opacity: number }`.
  - `const PROTO_LIMIT = { x: 0.34, y: 0.45, h: 60 }`.

- [ ] **Step 1: écrire les tests (ils doivent échouer)**

```ts
const HW: ArchId[] = ['calc', 'pc', 'console', 'server', 'supercalc', 'portable', 'mobile'];
it('chaque forme visible a une recette qui tient sur l’établi', () => {
  for (const a of HW) for (const s of styleOf(a).shapes.filter((o) => !o.hidden)) {
    const v = protoVolumes(a, s.id);
    expect(v.length, `${a}/${s.id}`).toBeGreaterThan(0);
    for (const b of v) {
      expect(Math.abs(b.x) <= PROTO_LIMIT.x && Math.abs(b.x + b.w) <= PROTO_LIMIT.x, `${a}/${s.id} x`).toBe(true);
      expect(Math.abs(b.y) <= PROTO_LIMIT.y && Math.abs(b.y + b.d) <= PROTO_LIMIT.y, `${a}/${s.id} y`).toBe(true);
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
```

- [ ] **Step 2: lancer les tests et vérifier l'échec**

`npx vitest run tests/garage.test.ts` → FAIL (module introuvable).

- [ ] **Step 3: implémenter `protoVolumes` et `faceColors`**
  - Une recette par forme visible de chaque architecture, dans `PROTO_LIMIT`. Repères de silhouette :
    - calculatrice : à plat, avec écran et touches ;
    - console : boîtier et manette ;
    - serveur ou supercalculateur : haut, ou en rangée ;
    - portable : base et écran relevé ;
    - smartphone : debout.
  - Forme cachée ou inconnue : un volume, tailles actuelles de `Prototype` (`Garage.tsx:184-197`) centrées sur l'origine, bornées à `PROTO_LIMIT`.
  - `faceColors` :
    - `screen` = `#1d2430`, `dark` = `#2b2a33`, `keys` = couleur assombrie ;
    - faces gauche et droite assombries ;
    - métal, alu, verre : dessus éclairci ;
    - translucide : opacité 0,6 ;
    - carbone, bois, cuir : mélange vers `#222`, `#8a5a2b`, `#5a3a2a` ;
    - grille, panneaux : face droite plus sombre, face gauche plus claire.

- [ ] **Step 4: relancer les tests et vérifier le succès**

`npx vitest run && npx tsc --noEmit` → PASS.

- [ ] **Step 5: commit**

Message : `feat(lot10): volumes du prototype par produit`.

### Task 2: Prototype sur l'établi

**Files:**
- Create: `src/ui/game/iso.ts` : `TW`, `TH`, `P`, `pts`, déplacés depuis `Garage.tsx:14-19`.
- Modify: `src/ui/game/Garage.tsx` (`Prototype`, établi `:423-433`).

**Interfaces:** Consumes `protoVolumes`, `faceColors` (Task 1).

- [ ] **Step 1: brancher `Prototype` sur les volumes**
  - Chaque `Vol` est dessiné avec `Box`, en `z = 34 + vol.z`, aux couleurs de `faceColors`.
  - Sans esthétique : forme `compact` en `#c9c2b6`, avec l'étiquette « prototype ».
  - Deux prototypes : centres `bx + 0.45` et `bx + 1.15`, la caisse à outils du plateau est masquée. Un prototype : centre `bx + 0.9`.
- [ ] **Step 2: libellé de l'établi**
  - Format : `prototype de « NOM », LIBELLÉ DE FORME` (libellé via `styleOf(arch).shapes`, en minuscules).
  - Sans esthétique : seulement `prototype de « NOM »`.
- [ ] **Step 3: vérifier**

`npx tsc --noEmit && npx vitest run && npm run build` → OK.

- [ ] **Step 4: vérifier dans le navigateur**
  - Playwright, sauvegardes de test : prototype de chaque architecture au garage, et 2 prototypes à l'usine, à 1280 et 375 px.
  - Rien ne dépasse de l'établi ; les formes sont reconnaissables.
- [ ] **Step 5: commit**

Message : `feat(lot10): prototype dessiné sur l'établi`.

### Task 3: Affiches élargies avec le dessin

**Files:**
- Modify: `src/ui/game/Preview.tsx` (export `PreviewArt`).
- Modify: `src/ui/game/iso.ts` (`wallMatrix`).
- Modify: `src/ui/game/Garage.tsx` (affiches `:357-388`).
- Test: `tests/garage.test.ts`, `tests/preview.test.ts`.

**Interfaces:**
- Produces :
  - `PreviewArt({ arch, style }: { arch: ArchId; style: Style }): JSX.Element`, un `<g>` dans le repère 160 × 120, avec ses `<defs>`. `Preview` l'enveloppe sans changer son rendu.
  - `wallMatrix(x0: number, w: number, zTop: number, h: number): string`, qui renvoie `matrix(a b c d e f)`. Elle envoie (0, 0) sur `P(x0, 0, zTop)`, (160, 0) sur `P(x0 + w, 0, zTop)` et (0, 120) sur `P(x0, 0, zTop - h)`.

- [ ] **Step 1: écrire les tests (ils doivent échouer)**

```ts
it('wallMatrix projette le dessin sur le mur droit', () => {
  const m = wallMatrix(0.7, 1.1, 136, 27).match(/matrix\(([^)]+)\)/)![1].split(/[ ,]+/).map(Number);
  const at = (u: number, v: number) => [m[0] * u + m[2] * v + m[4], m[1] * u + m[3] * v + m[5]];
  for (const [u, v, x, z] of [[0, 0, 0.7, 136], [160, 0, 1.8, 136], [0, 120, 0.7, 109]] as const)
    at(u, v).forEach((n, i) => expect(n).toBeCloseTo(P(x, 0, z)[i], 6));
});
it('PreviewArt rend un groupe pour chaque architecture, OS compris', () => {
  for (const arch of ['calc', 'os', 'mobile'] as const) {
    const svg = renderToStaticMarkup(createElement(PreviewArt, { arch, style: { shape: 'compact', finish: 'plastique', color: 'gris', detail: 'aucun' } as never }));
    expect(svg.startsWith('<g'), arch).toBe(true);
    expect(svg).toContain('<rect');
  }
});
```

- [ ] **Step 2: lancer les tests et vérifier l'échec**

`npx vitest run` → FAIL (`wallMatrix`, `PreviewArt` absents).

- [ ] **Step 3: implémenter `PreviewArt` (et `OsPreview` en groupe) et `wallMatrix`**

Le test `tests/preview.test.ts` du lot 9 doit rester vert.

- [ ] **Step 4: refaire les affiches dans `Garage.tsx`**
  - Cadre : `x0 = (line ? 2.6 : 0.6) + i * 1.45`, largeur 1,3, `z0` à `z0 + 70`.
  - Fond crème : de `x0 + 0.08` à `x0 + 1.22`, de `z0 + 6` à `z0 + 66`.
  - Dessin : `PreviewArt`, transformé par `wallMatrix(x0 + 0.1, 1.1, z0 + 64, 27)`.
  - Note : à `z0 + 18`.
  - Confettis, pièce « € » et emplacements vides recentrés sur `x0 + 0.65`.
  - Libellé du mur : `Mur des produits : « A », « B ». Ouvrir les statistiques.`, ou `aucun produit` si le mur est vide.
- [ ] **Step 5: vérifier**

`npx vitest run && npx tsc --noEmit && npm run build` → PASS.

- [ ] **Step 6: vérifier dans le navigateur**
  - Playwright au garage, à l'atelier et à l'usine, à 1280 et 375 px, avec 3 affiches de produits différents (dont un OS).
  - Pas de chevauchement avec la fenêtre, l'étagère ou la chaîne de montage ; aucun débordement de page.
  - Ajuster les nombres si un lieu l'exige, et le noter dans le ledger.
- [ ] **Step 7: commit**

Message : `feat(lot10): affiches du mur avec le dessin du produit`.

### Task 4: Docs, version, contrôle final

- [ ] **Step 1:** `git diff --stat origin/main -- src/game src/content` → vide (règles inchangées).
- [ ] **Step 2: docs et version**
  - README : lieux et affiches.
  - CHANGELOG : `[0.19.0]`.
  - Feuille de route : section Lot 10.
  - Résultat ajouté à la spec.
  - Version 0.19.0 dans `package.json`, `package-lock.json` (2 lignes), `src-tauri/Cargo.toml`, `src-tauri/Cargo.lock`.
- [ ] **Step 3: contrôles finaux**
  - `npx vitest run && npx tsc --noEmit && npm run build` → PASS.
  - Contrôle des données personnelles : la commande `git ls-files -z | xargs -0 grep -liE "<motif>"` ne renvoie rien.
- [ ] **Step 4: commit et push**

Message : `chore: version 0.19.0 (lot 10 « Garage dessiné »)`.
