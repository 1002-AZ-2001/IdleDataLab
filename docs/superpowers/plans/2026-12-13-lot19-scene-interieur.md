# Lot 19 — Scène intérieure : plan d'implémentation

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ajouter à l'usine et au campus le flux de fabrication, donner à chaque employé un poste selon son métier, et faire suivre l'époque au décor. La 3D dessine ces éléments en détail, la 2D en blocs simples.

**Architecture:** `sceneOf` (pur, testé) gagne `station` par bureau, `screens`, `props` et `flow`. `LAYOUT` gagne les boîtes du flux. La 3D (`Scene3D.tsx` + `parts/`) et la 2D (`Garage.tsx`) lisent ce modèle.

**Tech Stack:** TypeScript, React 19, react-three-fiber, Vitest, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-13-lot19-scene-interieur-design.md`

## Global Constraints

- **Postes** : fondateur → `bureau` ; ingénieur avec `tech >= design` → `soudure` ; ingénieur avec `design > tech` → `dessin` ; chercheur → `labo`.
- **Écrans** :
  - `vert` avant 1984 ;
  - `couleur` de 1984 à 2003 ;
  - `plat` dès 2004.
  - `retro` reste `screens === 'vert'`.
- **Accessoires** :
  - téléphone `cadran` (< 1980), `touches` (1980–2009), `smartphone` (≥ 2010) ;
  - affiche `d70`, `d80`, `d90`, `d00` ou `d10` selon la décennie (1970–1979 → `d70`… ≥ 2010 → `d10`) ;
  - plantes : 0 au garage, 1 à l'atelier, 2 à l'usine, 3 au campus ;
  - distributeur d'eau à l'usine et au campus.
- **Flux** : seulement à l'usine et au campus. Cartons selon les unités vendues la semaine précédente (tous produits) : 0 → 0, 1–99 → 1, 100–999 → 2, ≥ 1000 → 3. Camion si unités > 0.
- Aucune règle de jeu, sauvegarde ou version de sauvegarde ne change (`GAME_VERSION` 11).
- La 3D reste en rendu à la demande quand rien ne bouge (`shouldAnimate` inchangé). Le carton qui glisse n'anime que pendant le rendu continu.
- Les 3 cibles cliquables restent visibles et accessibles.
- Pas de données personnelles dans le dépôt.

## Review Focus

- **Employé avec Technique = Design** : `soudure`. Test dans la tâche 1.
- **Plus d'employés que de places** (sauvegarde trafiquée) : pas de poste fantôme, comportement actuel conservé (`slice`). Test dans la tâche 1.
- **Produits retirés ou sans historique la semaine précédente** : 0 carton, pas de camion, pas d'erreur. Test dans la tâche 1.
- **Préférence « réduire les animations »** : le carton ne glisse pas. Vérifié au navigateur, tâche 4 (`reducedMotion: 'reduce'`).
- **Écran de 375 px** : la scène reste lisible et sans débordement. Tâche 4.

---

### Task 1: Modèle de scène

**Files:**
- Modify: `src/ui/game/scene/sceneModel.ts`
- Test: `tests/game.test.ts`, `describe('lot 19 : scène intérieure')`

**Interfaces — Produces :**

```ts
export type Station = 'bureau' | 'soudure' | 'dessin' | 'labo';
export type ScreenEra = 'vert' | 'couleur' | 'plat';
export interface SceneProps { phone: 'cadran' | 'touches' | 'smartphone'; poster: 'd70' | 'd80' | 'd90' | 'd00' | 'd10'; plants: number; water: boolean }
export interface FlowBox { x: number; y: number; w: number; d: number }
export interface SceneFlow { line: [number, number]; reception: FlowBox; test: FlowBox; packing: FlowBox; dock: FlowBox; truck: FlowBox; cartons: 0 | 1 | 2 | 3; shipping: boolean }
// SceneDesk gagne `station: Station` ; SceneModel gagne `screens: ScreenEra`, `props: SceneProps`, `flow: SceneFlow | null`.
// Layout gagne `flow?: Omit<SceneFlow, 'cartons' | 'shipping'>` (usine et campus).
export function screenEra(year: number): ScreenEra;
export function cartonsFor(units: number): 0 | 1 | 2 | 3;
```

- [ ] **Step 1: Tests (RED).**
  - `it('poste selon le métier')` : fondateur `bureau` ; ingénieur tech 5 / design 3 → `soudure` ; 4/4 → `soudure` ; 2/6 → `dessin` ; chercheur → `labo`. Le nom lu au lecteur d'écran contient le poste : « poste électronique », « table à dessin » ou « labo ».
  - `it('époque des écrans')` : `screenEra` à 1983 `vert`, 1984 `couleur`, 2003 `couleur`, 2004 `plat` ; `sceneOf(...).retro === (screens === 'vert')`.
  - `it('accessoires par décennie et par lieu')` :
    - 1975 `cadran`/`d70`, 1985 `touches`/`d80`, 2015 `smartphone`/`d10` ;
    - plantes 0/1/2/3 selon le lieu ;
    - eau seulement à l'usine et au campus.
  - `it('flux seulement à l’usine et au campus')` : `flow` vaut `null` au garage et à l'atelier, et existe à l'usine et au campus.
  - `it('cartons et camion selon les ventes')` :
    - `cartonsFor` à 0, 1, 99, 100, 999 et 1000 donne 0, 1, 1, 2, 2, 3 ;
    - avec un produit en vente et 150 unités la semaine précédente : `cartons` 2, `shipping` vrai ;
    - sans historique : 0 et faux.
  - `it('les postes du flux tiennent dans la pièce sans chevaucher')` :
    - pour l'usine et le campus, chaque boîte (`reception`, `test`, `packing`, `dock`) est dans `[0, w] × [0, d]` ;
    - aucune ne chevauche un bureau (boîte `x, y, 0.95, 1.6`), l'établi (boîte `bench, 1.8, 1.1`) ou une autre station ;
    - le camion est hors de la pièce (`x >= w` ou `y >= d`), contre le quai.
- [ ] **Step 2: Run** `npx vitest run -t "lot 19"`. Expected: FAIL.
- [ ] **Step 3: Implémenter** dans `sceneOf` et `LAYOUT`.
  - Raccourcir la chaîne pour libérer un coin aux stations de test et d'emballage, et placer le quai sur le bord ouvert de la pièce. Les positions exactes sont au choix du constructeur ; les tests les gardent valides.
  - Les unités de la semaine précédente se lisent dans `p.history.find(h => h.week === week - 1)`.
- [ ] **Step 4: Run** `npx tsc -b && npx vitest run`. Expected: vert.
- [ ] **Step 5: Commit** `feat(scène): modèle des postes, de l'époque et du flux de l'usine`

### Task 2: Scène 3D

**Files:**
- Modify: `src/ui/game/scene/Scene3D.tsx`
- Modify: `src/ui/game/scene/parts/Desk.tsx` (mobilier par poste, écran selon l'époque, téléphone)
- Modify: `src/ui/game/scene/parts/AssemblyLine.tsx` (bornes de `flow.line`)
- Create: `src/ui/game/scene/parts/Flow.tsx` (réception, test, emballage, quai, camion, carton qui glisse)
- Create: `src/ui/game/scene/parts/Props.tsx` (plantes, distributeur d'eau, affiche)

**Interfaces — Consumes :** le modèle de la tâche 1.

- [ ] **Step 1: Implémenter**
  - **Postes** :
    - `soudure` : plateau sombre, oscilloscope (boîte avec écran vert), fer sur support ;
    - `dessin` : plan incliné clair et écran ;
    - `labo` : paillasse blanche, microscope, flacons.
  - **Écrans** :
    - `vert` : cathodique profond, phosphore vert ;
    - `couleur` : cathodique profond, bleu ;
    - `plat` : dalle fine sur pied.
  - **Téléphone** sur le bureau du fondateur, selon `props.phone`.
  - **Flux** :
    - palettes avec caisses ;
    - banc de test, avec un voyant vert si `shipping` ;
    - table d'emballage avec `cartons` cartons ;
    - porte de quai ;
    - camion simple (cabine et caisse) si `shipping`.
  - **Carton qui glisse** : de l'emballage vers le quai, en `useFrame`, seulement si `shipping` et l'animation permise (`calm` faux). Sinon il reste posé.
  - **Plantes** dans les angles libres, **distributeur d'eau** près du mur, **affiche** sur le mur gauche, dans une couleur par décennie.
- [ ] **Step 2: Run** `npx tsc -b && npx vitest run && npm run build`. Expected: vert.
- [ ] **Step 3: Commit** `feat(scène 3D): postes par métier, décor d'époque et flux de l'usine`

### Task 3: Scène 2D

**Files:**
- Modify: `src/ui/game/Garage.tsx` (et la CSS associée si une animation est ajoutée)

- [ ] **Step 1: Implémenter** les mêmes éléments en blocs `Box` simples, en lisant le modèle de la tâche 1.
  - **Postes** : couleur et un accessoire par poste.
  - **Écrans** : la couleur suit l'époque ; un écran plat est plus mince.
  - **Flux** : stations, cartons, camion.
  - **Plantes, distributeur d'eau, affiche.**
  - Le carton qui glisse utilise la même technique CSS que `.g-belt`, désactivée par `prefers-reduced-motion`.
- [ ] **Step 2: Run** `npx tsc -b && npx vitest run && npm run build`. Expected: vert.
- [ ] **Step 3: Commit** `feat(scène 2D): postes, décor d'époque et flux de l'usine en blocs simples`

### Task 4: Vérifs navigateur, docs, version 0.28.0

- [ ] **Step 1: Sauvegardes de test** (scratchpad), au même point de départ de 2 ans : garage 1978, atelier 1995, usine 1995 avec ventes, campus 2015 avec ventes. Employés de chaque métier.
- [ ] **Step 2: Playwright**, à 1280 px en 3D et en 2D (option Partie), puis à 375 px en 3D :
  - captures de chaque lieu ;
  - 0 erreur console ;
  - pas de débordement ;
  - les 3 cibles sont présentes ;
  - avec `reducedMotion: 'reduce'`, la position du carton ne change pas entre deux captures.

  Expected: tout vrai. Les captures sont pour l'utilisateur.
- [ ] **Step 3: Docs**
  - CHANGELOG `## [0.28.0]` ;
  - README, paragraphe sur la scène ;
  - feuille de route « Lot 19 … (fait, 0.28) », puis « Lot 20 — Campus et extérieur (à faire) » ;
  - spec, section « Résultat ».
- [ ] **Step 4: Version 0.28.0**
  - `package.json` ;
  - `package-lock.json` (2 lignes) ;
  - `src-tauri/Cargo.toml` ;
  - `src-tauri/Cargo.lock`.
- [ ] **Step 5: Run** `node scripts/check-version.mjs && npm test && npx tsc -b && npm run build && cargo test --manifest-path src-tauri/Cargo.toml`, puis le contrôle des données personnelles. Expected: vert, et rien de trouvé.
- [ ] **Step 6: Commit + push** `docs: lot 19 scène intérieure, version 0.28.0`
