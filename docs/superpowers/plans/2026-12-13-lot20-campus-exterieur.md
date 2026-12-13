# Lot 20 — Campus et extérieur : plan d'implémentation

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Montrer l'extérieur de l'entreprise : terrain, parking qui se remplit, drapeaux des filiales, investissements en bâtiments et annexes du campus.

**Architecture:** `sceneOf` gagne `outside` (pur, testé) et `view` (bornes de cadrage). La 3D ajoute `parts/Outside.tsx`, et `Rig` cadre sur `view`. La 2D dessine les mêmes éléments en blocs, et son `viewBox` suit `view`.

**Tech Stack:** TypeScript, React 19, react-three-fiber, Vitest, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-13-lot20-campus-exterieur-design.md`

## Global Constraints

- **Voitures** : `min(1 + staff.length, places)`. Places le long du bord avant, à `y = d + 0.9`, à partir de `x = 0.5`, tous les 1,2 case.
- **Drapeaux** : un par filiale, dans l'ordre de rachat.
- **Bâtiments** : uniquement pour les investissements actifs, plus `bureaux` et `cafeteria` au campus. Tous derrière les murs : `x + w <= -0.5` ou `y + d <= -0.5`.
- **Kiosque** (`boutiques`) : sur la bande de droite, hors de la pièce et sans toucher le camion.
- **`usine-auto`** : `outside.robots` vrai, et 2 bras de plus sur la chaîne.
- **Hors périmètre** : aucune règle, sauvegarde ni nouvelle cible cliquable. Le rendu reste à la demande.
- **Livraison** : version 0.29.0. Pas de push du lot avant le merge de la PR #44, pour ne pas mélanger deux versions dans une même PR.

## Review Focus

- Partie sans filiale, sans investissement et sans employé : une seule voiture, rien d'autre. Tâche 1.
- Seize employés au campus : les voitures restent dans le terrain (plafond de places). Tâche 1.
- Filiale d'une entreprise fermée : le drapeau reste affiché. Tâche 1.
- Cadrage : à 1280 px, la pièce reste lisible (zoom de base). Vérifié au navigateur, tâche 4.
- À 375 px : pas de débordement. Tâche 4.

---

### Task 1: Modèle de l'extérieur

**Files:**
- Modify: `src/ui/game/scene/sceneModel.ts`
- Test: `tests/game.test.ts`, describe `lot 20 : extérieur`

**Interfaces (produit) :**

```ts
export type BuildingKind = 'bureau-etudes' | 'labo-rd' | 'centre-design' | 'siege' | 'musee' | 'bureaux' | 'cafeteria';
export interface SceneBuilding extends FlowBox { kind: BuildingKind; h: number; label: string }
export interface SceneCar extends FlowBox { color: string }
export interface SceneFlag { company: string; label: string; color: string; x: number; y: number }
export interface SceneOutside {
  ground: FlowBox; cars: SceneCar[]; flags: SceneFlag[]; buildings: SceneBuilding[];
  kiosk: FlowBox | null; robots: boolean;
}
// SceneModel gagne `outside: SceneOutside` et `view: { x0: number; y0: number; x1: number; y1: number; h: number }`.
```

- [ ] **Step 1: Tests (RED).** Un `it` par point de la vérification de la spec, plus les cas de la Review Focus.
- [ ] **Step 2: Run** `npx vitest run -t "lot 20"`. Expected: FAIL.
- [ ] **Step 3: Implémenter.**
  - **Emplacements des bâtiments** :
    - derrière le mur gauche : `x = -3.1`, `w = 2.5`, `y` en 0.5, 3.4, 6.3 ;
    - derrière le mur droit : `y = -3.1`, `d = 2.5`, `x` en 0.5, 3.4, 6.3, 9.2.
  - **Hauteurs** : annexes 200, musée 170, siège 340, bureaux 220, cafétéria 130.
  - **Couleurs** des drapeaux et des voitures : palette fixe, choisie par `seeded`.
  - **`view`** :
    - `x0 = -3.4`, `y0 = -3.4` ;
    - `x1 = max(w + 3, truck.x + truck.w + 0.3)` ;
    - `y1 = d + 2.8` ;
    - `h` = le plus haut entre les murs et les bâtiments.
- [ ] **Step 4: Run** `npx tsc -b && npx vitest run`. Expected: vert.
- [ ] **Step 5: Commit** `feat(scène): modèle de l'extérieur (terrain, parking, drapeaux, bâtiments)`.

### Task 2: 3D

**Files:**
- Create: `src/ui/game/scene/parts/Outside.tsx`
- Modify: `Scene3D.tsx` (`Rig` sur `view`), `parts/AssemblyLine.tsx` (prop `robots`)

- [ ] **Step 1: Dessiner chaque élément.**
  - Terrain : herbe, plus le goudron devant et à droite, avec les lignes du parking.
  - Voitures : caisse et vitres.
  - Mâts avec drapeau.
  - Bâtiments :
    - annexes : fenêtres en rangées ;
    - siège : verre bleu ;
    - musée : colonnes et fronton ;
    - bureaux et cafétéria : auvent.
  - Kiosque : auvent rayé.
- [ ] **Step 2: Cadrage.** `Rig` cadre sur `view` (centre et zoom). Le zoom de base garde la pièce lisible ; la vérification se fait à l'image.
- [ ] **Step 3: Run** `npx tsc -b && npx vitest run && npm run build`. Expected: vert.
- [ ] **Step 4: Commit** `feat(scène 3D): extérieur, parking, drapeaux et bâtiments`.

### Task 3: 2D

**Files:**
- Modify: `src/ui/game/Garage.tsx`

- [ ] **Step 1: Dessiner les mêmes éléments en blocs**, dans l'ordre :
  1. terrain et bâtiments arrière, avant les murs ;
  2. voitures, drapeaux et kiosque, après la pièce.

  Le `viewBox` suit `view`.
- [ ] **Step 2: Run** `npx tsc -b && npx vitest run && npm run build`. Expected: vert.
- [ ] **Step 3: Commit** `feat(scène 2D): extérieur en blocs simples`.

### Task 4: Navigateur, docs, 0.29.0

- [ ] **Step 1: Sauvegardes et captures.** Préparer les sauvegardes de test :
  - usine avec 2 filiales et 3 investissements ;
  - campus avec tous les investissements.

  Prendre des captures 3D et 2D à 1280 px, et 3D à 375 px. Expected : 0 erreur, 3 cibles, aucun débordement.
- [ ] **Step 2: Docs.**
  - CHANGELOG `## [0.29.0]` ;
  - README ;
  - feuille de route « Lot 20 … (fait, 0.29) » ;
  - section « Résultat » de la spec.

  Monter la version à 0.29.0 dans les 4 fichiers.
- [ ] **Step 3: Vérifications.** Lancer `node scripts/check-version.mjs && npm test && npx tsc -b && npm run build && cargo test --manifest-path src-tauri/Cargo.toml`, puis contrôler l'absence de données personnelles. Expected : tout vert, aucune donnée personnelle trouvée.
- [ ] **Step 4: Commit** `docs: lot 20 campus et extérieur, version 0.29.0`. Push seulement après le merge de la PR #44.
