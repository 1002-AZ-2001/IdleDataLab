# Lot 17 — UI compacte : plan d'implémentation

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Des jauges Technique/Design fixées en haut de la conception, et un onglet Carrière compact sans défilement.

**Architecture:**
- Deux fonctions pures dans `src/game/engine.ts` : le visé et la prévision de phase.
- Une prop `bar` dans `Modal`, rendue hors du corps défilant.
- Un composant `PointsBar` dans `Dialogs.tsx`.
- `Career` dans `Office.tsx`, réécrit en pastilles.

**Tech Stack:** TypeScript, React 19, Vitest, Playwright (navigateur).

**Spec:** `docs/superpowers/specs/2026-12-12-lot17-ui-compacte-design.md`

## Global Constraints

- Aucun changement de règles, d'équilibrage ni de format de sauvegarde (`GAME_VERSION` reste 11).
- Visé = exactement la formule de `baseScore` :
  - Technique : `expectedTotal(s) × archDef(p.arch).weeksMult × aud.tech` ;
  - Design : même total × `(1 − aud.tech)`.
- Échelle d'une jauge = `max(visé × 1.25, acquis + prévu)`.
- Pas de défilement horizontal à 375 px.
- Carrière à 1280×800 : la section Jalons tient sans défiler pour une partie à 19 jalons sur 27.
- Textes en français. Jamais de données personnelles dans les fichiers du dépôt.
- Version 0.26.0 dans `package.json`, `package-lock.json` (2 lignes), `src-tauri/Cargo.toml`, `src-tauri/Cargo.lock`.

## Review Focus

- **Produit d'avant le lot 8 sans `effort`, ou phase de conception (0)** : la prévision ne plante pas et reste ≥ 0. Test dans la tâche 1.
- **Plusieurs projets actifs (2 produits + contrat)** : la part d'équipe est divisée comme dans `tick`. Test dans la tâche 1.
- **Acquis déjà au-dessus du visé** : la barre ne déborde pas, car l'échelle grandit. Vérifié au navigateur, tâche 2.
- **Lecteur d'écran** : chaque jauge a un `role="meter"` avec `aria-valuenow` et un libellé, et les pastilles exposent la date. Tâches 2 et 3.
- **375 px** : la barre passe sur plusieurs lignes, sans débordement. Tâche 4.

---

### Task 1: Visé et prévision dans le moteur

**Files:**
- Modify: `src/game/engine.ts` (près de `baseScore` et `phasePoints`)
- Test: `tests/game.test.ts`, nouveau `describe('lot 17 : jauges')`

**Interfaces:**
- Produces:
  - `targetPoints(s: GameState, p: Product): { tech: number; design: number }`, arrondi à l'entier ;
  - `phaseForecast(s: GameState, p: Product, phase: number): { tech: number; design: number }`, soit les points que `tick` ajoutera pendant toute la phase `phase` si l'état (équipe, projets actifs, bonus) ne change pas.

- [ ] **Step 1: Write the failing tests**

```ts
it('le visé suit la formule de la note', () => {
  let s = ok(startProduct(newGame(), 'pc', 'joueurs', 'Visé'));
  const p = devProduct(s)!;
  const t = targetPoints(s, p);
  const total = expectedTotal(s) * archDef('pc').weeksMult;
  expect(t.tech + t.design).toBeCloseTo(total, -1);
  expect(t.tech / (t.tech + t.design)).toBeCloseTo(audienceDef('joueurs').tech, 2);
});
it('la prévision égale les points ajoutés par la phase', () => {
  // Embaucher 2 employés (helpers existants du fichier), démarrer un PC,
  // finir la conception, puis chooseHardware.
  const before = devProduct(s)!;
  const f = phaseForecast(s, before, 1);
  const after = ticks(s, phaseWeeks(before, 1));
  const p = after.products.find((x) => x.id === before.id)!;
  expect(Math.abs(p.tech - before.tech - f.tech)).toBeLessThanOrEqual(phaseWeeks(before, 1));
  expect(Math.abs(p.design - before.design - f.design)).toBeLessThanOrEqual(phaseWeeks(before, 1));
});
it('la prévision partage l’équipe entre les projets actifs', () => {
  // Même produit, avec puis sans un second produit actif (usine) :
  // la part d'équipe de la prévision est divisée par 2.
});
it('la prévision tient sans effort (produit d’avant le lot 8) et en conception', () => {
  // effort: undefined, phase 0 et 1 → valeurs finies ≥ 0
});
```

- [ ] **Step 2: Run**

Run: `npx vitest run -t "lot 17"`

Expected: FAIL, `targetPoints is not a function`.

- [ ] **Step 3: Implement**

`phaseForecast` reproduit la boucle de `tick`, semaine par semaine, avec arrondi par semaine :
- `share` (dernière semaine = reste) ;
- `STAFF.focus[phase]` ;
- `projects` = nombre de produits actifs + contrats actifs, en comptant `p` s'il n'est pas déjà actif ;
- `devMult = 1 + bonus(s, 'dev')`.

`bonus` est privé : réutilise-le dans le module. Factorise si possible le calcul hebdomadaire de `tick` dans une fonction privée `weekPoints(...)` partagée, pour éviter deux copies.

- [ ] **Step 4: Run**

Run: `npx vitest run`

Expected: PASS, et tous les anciens tests verts.

- [ ] **Step 5: Commit**

`feat(moteur): visé des testeurs et prévision de phase`

### Task 2: Barre fixe de la conception

**Files:**
- Modify: `src/ui/game/Dialogs.tsx` (`Modal`, `HardwareDialog`, `StyleDialog`, nouveau `PointsBar`)
- Modify: la feuille CSS qui contient `.g-dialog-body` (à trouver avec grep)

**Interfaces:**
- Consumes: `targetPoints`, `phaseForecast` (tâche 1).
- Produces:
  - `Modal` accepte `bar?: ReactNode`, rendu entre `header.g-dialog-head` et `div.g-dialog-body`, dans `div.g-dialog-bar` ;
  - `PointsBar({ world, product, phase, extra })`.

- [ ] **Step 1: Write `PointsBar`.** Deux jauges, chacune avec :
  - libellé, partie pleine (`acquis`), partie claire (`prévu`) et trait (`visé`) ;
  - texte `"{acquis + prévu} / {visé} visés"` ;
  - `role="meter"`, `aria-valuenow={acquis + prévu}`, `aria-valuemax={échelle}`, `aria-label="Technique : X sur Y visés"`.

  `extra` est un ReactNode affiché sous les jauges.
- [ ] **Step 2: HardwareDialog.** Passer `bar={<PointsBar … phase={1} extra={compteur d'effort + coût} />}`. Retirer du corps le `p.g-points` et le `dl.g-mini`, déplacés dans la barre. L'alerte « Il manque … » reste dans le corps.
- [ ] **Step 3: StyleDialog.** Passer `bar={<PointsBar … phase={2} extra={coût unitaire si matériel} />}`. Retirer le paragraphe « Design +N · coût » sous l'aperçu.
- [ ] **Step 4: CSS.**
  - `.g-dialog-bar` : bordure basse, padding aligné sur l'en-tête, pas de défilement ; le corps garde son `overflow`.
  - Jauges : couleurs existantes `g-tech` et `g-design`.
  - À ≤ 480 px, les jauges passent sur des lignes séparées.
- [ ] **Step 5: Run**

Run: `npx tsc -b && npx vitest run`

Expected: 0 erreur, tests verts.

- [ ] **Step 6: Commit**

`feat(interface): jauges Technique et Design fixées en haut de la conception`

### Task 3: Carrière compacte

**Files:**
- Modify: `src/ui/game/Office.tsx` (`Career`), CSS associée.

- [ ] **Step 1: Jalons.** Par groupe `MILESTONE_GROUPS` :
  - jalons atteints dans `ul.g-chips`, chaque `li` = `✓ {label}` avec `title={date}` et un texte masqué « atteint le {date} » (`.sr-only` ou équivalent existant) ;
  - jalons non atteints dans `ul.g-list` en ligne compacte, une seule ligne : nom, `GoalBar`, `x / y`, récompense en `title`.

  Le blurb n'est plus affiché, sauf dans « Prochain jalon ».
- [ ] **Step 2: Investissements.** Une ligne par investissement : nom, effet (`blurb`) en `g-sub` sur la même ligne si la place le permet, « prix · entretien/sem », bouton ou verrou.
- [ ] **Step 3: CSS.**
  - `.g-chips` en flex-wrap avec un `gap` de 4/8 px ;
  - pastilles avec bordure discrète et taille de police du `g-sub` ;
  - colonnes de groupes en `grid` `repeat(auto-fit, minmax(240px, 1fr))`.
- [ ] **Step 4: Run**

Run: `npx tsc -b && npx vitest run`

Expected: verts.

- [ ] **Step 5: Commit**

`feat(interface): Carrière compacte en pastilles`

### Task 4: Vérifs navigateur, docs, version 0.26.0

- [ ] **Step 1: Script Playwright (scratchpad)** à 1280×800 et 375×800, sur une sauvegarde de test usine en 1994 avec 19 jalons :
  - ouvrir Composants/Modules, défiler le corps : `.g-dialog-bar` reste dans la fenêtre visible (boundingBox) ;
  - Carrière : la section Jalons tient dans le corps sans défilement à 1280×800 ;
  - `scrollWidth <= clientWidth` à 375 px ;
  - 0 erreur console ;
  - captures pour l'utilisateur.

  Expected: toutes ces vérifications vraies.
- [ ] **Step 2: Docs.**
  - CHANGELOG `## [0.26.0]` ;
  - README : paragraphe conception et Carrière ;
  - feuille de route « Lot 17 — UI compacte (fait, 0.26) » ;
  - spec : section « Résultat ».
- [ ] **Step 3: Version 0.26.0** (4 fichiers, voir Global Constraints).
- [ ] **Step 4: Run**

Run: `node scripts/check-version.mjs && npm test && npx tsc -b && npm run build && cargo test --manifest-path src-tauri/Cargo.toml`

Expected: tout vert.

Puis le contrôle des données personnelles : `git ls-files` + grep, résultat vide.
- [ ] **Step 5: Commit + push**

`docs: lot 17 UI compacte, version 0.26.0`
