# Lot 25 — Écran « Nouveau produit » en onglets — plan d'implémentation

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** choisir l'architecture d'un nouveau produit par onglets de catégorie, sans défilement, et retirer la forme « Portable » de la console de salon.

**Architecture:** un module pur `archPicker.ts` regroupe les architectures par catégorie (disponibles / verrouillées avec raison courte) ; `NewProductDialog` l'affiche en onglets. La forme `poche` passe en `hidden`, mécanisme déjà géré par `styleOptions`, `chooseStyle`, `validateSave` et `Preview`.

**Tech Stack:** TypeScript, React 19, Vite, Vitest, Playwright (captures).

**Spec:** `docs/superpowers/specs/2026-12-13-lot25-nouveau-produit-onglets-design.md`

## Global Constraints

- Pas de changement d'équilibrage ni de `GAME_VERSION` (reste 12).
- Catégories et ordre : `CATEGORIES` de `src/content/hardware.ts` (Calcul et pro, Ordinateurs, Jeu, Mobile, Image et son).
- Ligne des verrouillés : « Bientôt : Smartphone (2007), Tablette (2010), Casque de réalité virtuelle (il faut le campus). »
- Textes en français, apostrophe typographique ’ comme le reste du jeu.
- Version publiée : 0.34.0 (`package.json`, `package-lock.json` ×2, `src-tauri/Cargo.toml`, `src-tauri/Cargo.lock`).
- Aucun nom ou e-mail personnel dans les fichiers, commits ou PR.

## Review Focus

- Sauvegarde contenant une console de forme `poche` : se charge, le produit garde son style (test Tâche 1).
- Successeur d'une console `poche` : le préremplissage du style tombe sur une forme proposée, pas sur `poche` (test Tâche 1).
- Catégorie sans aucune architecture disponible (Mobile en 1970) : l'onglet s'affiche avec 0 et la seule ligne « Bientôt » (test Tâche 2).
- Architecture déjà débloquée mais avant son année (débloquée par sauvegarde) : comptée disponible, car `archLock` renvoie `null` (test Tâche 2).
- Fenêtre à 375 px de large : pas de défilement horizontal (capture Tâche 3).

---

### Task 1: Masquer la forme « Portable » de la console

**Files:**
- Modify: `src/content/hardware.ts` (catalogue `HW_STYLES.console.shapes`)
- Test: `tests/game.test.ts` (nouveau `describe('lot 25 : nouveau produit')`)

**Interfaces:**
- Produces: `styleOf('console').shapes` contient toujours `poche` avec `hidden: true`.

- [ ] **Step 1: Write the failing test** `it('forme Portable de la console : cachée, reconnue, refusée, pas préremplie')`

```ts
const poche = styleOf('console').shapes.find((x) => x.id === 'poche');
expect(poche?.hidden).toBe(true);
expect(poche?.label).toBe('Portable');
const late = { ...newGame(), week: 25 * WEEKS_PER_YEAR + 1 };
expect(styleOptions(late, 'console').shapes.map((x) => x.id)).not.toContain('poche');
// Produit console amené à needStyle (setup comme le test « options 0.17 absentes »)
expect(chooseStyle(s, id, { shape: 'poche', finish: 'plastique', color: 'blanc', detail: 'aucun' }).ok).toBe(false);
// État où le produit sorti a style.shape = 'poche' :
expect(validateSave(JSON.parse(JSON.stringify(makeSave(legacy, 1)))).ok).toBe(true);
// Successeur de ce produit : prefillStyle(...).shape !== 'poche'
```

- [ ] **Step 2: Run** `npx vitest run tests/game.test.ts -t "lot 25"` — Expected: FAIL (`hidden` undefined).
- [ ] **Step 3: Implement** : dans `HW_STYLES.console.shapes`, remplacer `o('poche', 'Portable', 24, 4_000, 1979)` par la même option avec `hidden: true`.
- [ ] **Step 4: Run** `npx vitest run` — Expected: tout passe.
- [ ] **Step 5: Commit** `feat(lot25): cacher la forme Portable de la console de salon`

### Task 2: Groupes d'architectures par catégorie

**Files:**
- Create: `src/ui/game/archPicker.ts`
- Test: `tests/game.test.ts`

**Interfaces:**
- Consumes: `archLock(s, def)` (`src/game/engine.ts`), `ARCHS`, `CATEGORIES`, `ArchDef`, `CategoryId`.
- Produces:
  - `type ArchGroup = { id: CategoryId; label: string; open: ArchDef[]; locked: { def: ArchDef; why: string }[] }`
  - `archGroups(s: GameState): ArchGroup[]` — une entrée par catégorie, ordre de `CATEGORIES`, ordre interne de `ARCHS`.
  - `lockReason(lock: string): string` — « Apparaît en 2016. » → « 2016 » ; sinon minuscule initiale, sans point final.
  - `soonLine(g: ArchGroup): string` — « Bientôt : A (x), B (y). », chaîne vide si rien n'est verrouillé.

- [ ] **Step 1: Write the failing tests** `it('groupes par catégorie et ligne Bientôt')`

```ts
const g = archGroups(newGame());
expect(g.map((x) => x.id)).toEqual(['calcul', 'ordinateurs', 'jeu', 'mobile', 'image']);
const mobile = g.find((x) => x.id === 'mobile')!;
expect(mobile.open).toEqual([]);
expect(soonLine(mobile)).toBe('Bientôt : Smartphone (2007), Tablette (2010), Montre connectée (2013).');
expect(g.flatMap((x) => [...x.open.map((d) => d.id), ...x.locked.map((l) => l.def.id)]).sort()).toEqual(ARCHS.map((a) => a.id).sort());
expect(lockReason('Apparaît en 2016.')).toBe('2016');
expect(lockReason('Il faut le campus.')).toBe('il faut le campus');
expect(lockReason('Il faut 50 000 fans.')).toBe('il faut 50 000 fans');
// Arch déjà dans s.archs : disponible même avant son année
const s = { ...newGame(), archs: [...newGame().archs, 'vr' as const] };
expect(archGroups(s).find((x) => x.id === 'jeu')!.open.map((d) => d.id)).toContain('vr');
```

(Les libellés exacts « Smartphone », « Tablette », « Montre connectée » sont ceux de `ARCHS` ; si un libellé diffère, la valeur de `ARCHS` fait foi — ruling.)

- [ ] **Step 2: Run** `npx vitest run tests/game.test.ts -t "lot 25"` — Expected: FAIL (module absent).
- [ ] **Step 3: Implement** `archPicker.ts` (fonctions pures ci-dessus).
- [ ] **Step 4: Run** `npx vitest run` — Expected: PASS.
- [ ] **Step 5: Commit** `feat(lot25): grouper les architectures par catégorie`

### Task 3: Onglets dans « Nouveau produit », docs et version 0.34.0

**Files:**
- Modify: `src/ui/game/Dialogs.tsx` (`NewProductDialog`, bloc « 1. Architecture »)
- Modify: `src/ui/game/game.css` (règles `.g-archs`, `.g-arch`, `.g-cat*` ; nouvelles `.g-tabs`, `.g-tab`, `.g-soon`)
- Modify: `CHANGELOG.md`, `README.md` (si la fenêtre y est décrite), `docs/feuille-de-route.md`, fichiers de version.

**Interfaces:**
- Consumes: `archGroups`, `soonLine` (Tâche 2).

- [ ] **Step 1: Implement** : état `tab` initialisé à `archDef(first).category` ; `role="tablist"` avec un `button role="tab" aria-selected` par groupe, libellé + compteur `open.length` ; sous l'onglet, grille de cartes compactes (icône 20 px, nom, ligne « 3 000 € · 26 % → » avec le `title` de tendance existant) pour `open` uniquement ; puis `<p className="g-soon">{soonLine(g)}</p>` si non vide. Les cartes gardent `aria-pressed` et le comportement de sélection actuel.
- [ ] **Step 2: Verify** `npx tsc --noEmit -p .` puis `npx vitest run` puis `npm run build` — Expected: 0 erreur, tout passe.
- [ ] **Step 3: Verify visuel** : captures Playwright de la fenêtre à 1280×800 (usine, 1995) et 375×800 ; Expected : étape 1 visible sans défilement à 1280, pas de défilement horizontal à 375.
- [ ] **Step 4: Docs** : CHANGELOG 0.34.0, feuille de route (Lot 25 fait ; Lots 26 et 27 à faire, avec leur design validé), version 0.34.0 dans les 4 fichiers.
- [ ] **Step 5: Commit** `feat(lot25): onglets par catégorie dans Nouveau produit, version 0.34.0`
