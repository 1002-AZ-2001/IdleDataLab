# Lot 9 « Vitrine » Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Esthétique propre à chaque architecture matérielle (formes, finitions, détails datés, dessin d'aperçu) et corrections d'interface.

**Architecture:** Catalogues par architecture dans `src/content/hardware.ts` (`styleOf(arch)`), options 0.17 absentes gardées en `hidden` ; filtrage dans `styleOptions` (`src/game/engine.ts`) ; dessins dans `src/ui/game/Preview.tsx` (sorti de `Dialogs.tsx`) ; CSS dans `src/ui/game/game.css`.

**Tech Stack:** TypeScript, React 19, Vite 8, Vitest, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-06-lot9-vitrine-design.md`

## Global Constraints

- Ids de base sur chaque architecture matérielle, sans `year` : formes `tour`, `compact`, `rack` ; finitions `plastique`, `metal`, `alu` ; détails `aucun`, `bandes`, `logo`.
- Valeurs des ids de base identiques à la 0.17 : tour 15 / 3 000, compact 22 / 4 500, rack 18 / 6 000 ; plastique 10 / 0, metal 20 / 4 000, alu 32 / 11 000 ; aucun 0 / 0, bandes 6 / 500, logo 10 / 1 500.
- Options propres : Design 12 à 34.
- Toute option de `styleOf` en 0.17 reste dans `styleOf(arch)` (cachée si absente du catalogue) ; `styleOptions` et `chooseStyle` ignorent les cachées.
- `GAME_VERSION` reste 8 ; OS inchangé ; couleurs inchangées.
- Libellés et dates exactement comme dans le tableau « Catalogues » de la spec.
- Aucune nouvelle dépendance ; aucune donnée personnelle dans le dépôt.

## Review Focus

- Produit 0.17 sur calculatrice avec forme `ultrafin` : la sauvegarde se charge, Design et coût inchangés.
- Option cachée envoyée à `chooseStyle` : « Style inconnu. ».
- Clientèle Entreprises sur une calculatrice en 1970 : sa forme préférée (`rack`) est proposée.
- Aperçu de chaque forme de chaque architecture : dessin distinct, dans le cadre, à 375 px.
- Onglets du Bureau à 780 px de large : aucun onglet coupé, pas de barre de défilement.

---

### Task 1: Catalogues par architecture

**Files:** Modify `src/content/hardware.ts`, `src/game/engine.ts` (`styleOptions`, `chooseStyle`) ; Test `tests/game.test.ts`.

**Interfaces:** Produces `StyleOption.hidden?: boolean` ; `styleOf(arch): StyleDef` (catalogue complet, cachées incluses).

- [ ] Step 1: tests qui échouent : pour chaque architecture matérielle, ids de base présents, sans année, valeurs 0.17 ; `styleOf('calc').shapes` libellé `compact` = « De poche » ; `styleOptions(newGame(), 'calc')` ne contient pas `ultrafin` mais `styleOf('calc')` le contient avec `hidden` ; `chooseStyle` refuse `ultrafin` sur calculatrice même en 2010 ; sauvegarde avec produit calculatrice de forme `ultrafin` validée ; options propres Design 12 à 34 ; années connues (Scientifique 1972, Graphique 1985, Pliable 2018…).
- [ ] Step 2: `npx vitest run` → FAIL.
- [ ] Step 3: implémenter les catalogues de la spec et le filtre `hidden`.
- [ ] Step 4: `npx vitest run && npx tsc --noEmit` → PASS (adapter le test lot 8 qui attendait `ultrafin` sur PC : la spec le retire du PC).
- [ ] Step 5: commit `feat(lot9): esthétique propre à chaque produit`.

### Task 2: Dessins d'aperçu

**Files:** Create `src/ui/game/Preview.tsx` ; Modify `src/ui/game/Dialogs.tsx`, `src/ui/game/game.css`.

- [ ] Step 1: un dessin par forme et par architecture (viewBox 160 × 120), finitions (dégradés, bois, carbone, translucide, cuir, grille, panneaux) et détails (bandes, logo, LED, cellule solaire, vibrations, voyants, banquette, rétroéclairage, empreinte) par-dessus ; `aria-label` décrivant l'aperçu.
- [ ] Step 2: `npx tsc --noEmit && npm run build` → OK.
- [ ] Step 3: Playwright : capture de chaque forme de chaque architecture (planche), vérifier visuellement.
- [ ] Step 4: commit `feat(lot9): aperçu dessiné pour chaque produit`.

### Task 3: Corrections d'interface

**Files:** Modify `src/ui/game/game.css` (et composants si besoin).

- [ ] Step 1: onglets du Bureau : passage à la ligne, plus de barre de défilement.
- [ ] Step 2: Playwright à 1425 × 940, 1280 × 800, 375 × 812 : chaque fenêtre et onglet ; relever et corriger débordements, textes coupés, chevauchements.
- [ ] Step 3: commit `fix(ui): onglets du Bureau et passe d'interface`.

### Task 4: Équilibrage, docs, version

- [ ] Step 1: robot 40 ans : 2000 sans investissement dans ±5 % de la 0.17 (55,3 M€).
- [ ] Step 2: README, CHANGELOG, feuille de route, version 0.18.0 (package.json, package-lock.json, Cargo.toml, Cargo.lock).
- [ ] Step 3: contrôle données personnelles ; commit ; push.
