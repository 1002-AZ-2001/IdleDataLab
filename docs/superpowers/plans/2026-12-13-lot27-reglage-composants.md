# Lot 27 — Réglage Éco / Normal / Perf — plan d'implémentation

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** remplacer les crans d'effort par un réglage Éco / Normal / Perf par emplacement, avec 2 emplacements clés par clientèle, et simplifier l'écran des composants.

**Architecture:** contenu (`TUNE`, préférences, `keySlots`) dans `src/content/hardware.ts` ; moteur (`Product.tune`, `chooseHardware`, `phasePoints`, `unitCostOf`, `modulesCost`, `review`) dans `src/game/engine.ts` ; sauvegarde v14 dans `src/game/save.ts` ; écran dans `src/ui/game/Dialogs.tsx` + `game.css`.

**Tech Stack:** TypeScript, React 19, Vitest, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-13-lot27-reglage-composants-design.md`

## Global Constraints

- `TUNE = { eco: { tech: 0.8, cost: 0.7 }, normal: { tech: 1, cost: 1 }, perf: { tech: 1.25, cost: 1.3 }, review: 0.4 }`.
- Tout en Normal = points et coûts identiques à la 0.35.
- `GAME_VERSION` 14 ; migration effort → tune (≥3 Perf, ≤1 Éco, sinon Normal).
- Version publiée 0.36.0. Aucun nom personnel dans le dépôt.

## Review Focus

- Sauvegarde v13 avec un produit en conception (`effort: null`) : `tune: null` (test Tâche 1).
- Sauvegarde v13 avec un effort hérité de 3 emplacements sur un portable à 6 emplacements : migration sans plantage (longueur conservée, validation identique à l'ancienne).
- OS en Perf sans assez d'argent pour les modules : refus avec le montant manquant (test Tâche 2).
- Architecture dont moins de 2 emplacements figurent dans les préférences (OS pour Créateurs) : toujours 2 clés (test Tâche 1).
- Successeur d'un produit d'avant le lot 27 : réglage prérempli valide (test Tâche 2).

---

### Task 1: Contenu, état et sauvegarde v14

**Files:** `src/content/hardware.ts`, `src/game/engine.ts` (type `Product`), `src/game/save.ts`, `tests/game.test.ts`

**Interfaces:**
- Produces: `type Tune = 'eco' | 'normal' | 'perf'` ; `TUNE` ; `keySlots(arch: ArchId, audience: AudienceId): string[]` (2 ids d'emplacement) ; `Product.tune: Tune[] | null`.

- [ ] **Step 1: Tests** `it('emplacements clés : 2 par clientèle')` (pc+joueurs → ['gpu','sound'] ; server+entreprises → ['cpu','io'] ; os+createurs → longueur 2, contient 'ui') ; `it('sauvegarde v13 migrée vers les réglages')` (effort [3,1,2] → ['perf','eco','normal'] ; effort null → tune null ; version 14) ; `it('réglage inconnu refusé')`.
- [ ] **Step 2: Run** `npx vitest run tests/game.test.ts -t "lot 27"` — Expected: FAIL.
- [ ] **Step 3: Implement** ; retirer `EFFORT`/`effortTotal` à la Tâche 2 (encore utilisés).
- [ ] **Step 4: Run** `npx vitest run` — Expected: PASS (assertions de version 13 → 14).
- [ ] **Step 5: Commit** `feat(lot27): réglages des composants et sauvegarde v14`

### Task 2: Moteur

**Files:** `src/game/engine.ts`, `src/content/hardware.ts` (retrait `EFFORT`), `tests/game.test.ts`, `src/ui/game/GameApp.tsx` (appel), `src/ui/game/Dialogs.tsx` (compilation minimale)

**Interfaces:**
- Consumes: Tâche 1.
- Produces: `chooseHardware(s, pid, parts: string[], tune: Tune[]): Result` ; `prefillHardware(s, p): { parts: string[]; tune: Tune[] }` ; `tuneReview(p: Product): number`.

- [ ] **Step 1: Tests** `it('Perf : plus de Technique, coût par unité plus haut ; Éco l’inverse')` (phasePoints et unitCostOf, un emplacement change) ; `it('tout Normal = ancien effort de 2 crans')` (valeurs de référence calculées avec les mult. 1) ; `it('note : Perf sur les clés +0,4 chacune, Éco −0,4')` (`tuneReview`) ; `it('OS : le réglage change le coût des modules')` ; `it('successeur : réglage repris ou tout Normal')` ; réglage invalide refusé par `chooseHardware`.
- [ ] **Step 2: Run** — Expected: FAIL.
- [ ] **Step 3: Implement** ; réécrire les tests d'effort existants en réglages (ruling par test).
- [ ] **Step 4: Run** `npx tsc --noEmit -p .` et `npx vitest run` — Expected: PASS.
- [ ] **Step 5: Commit** `feat(lot27): le réglage change Technique, coût et note`

### Task 3: Écran des composants, robot, docs, version 0.36.0

**Files:** `src/ui/game/Dialogs.tsx`, `src/ui/game/game.css`, docs et fichiers de version.

- [ ] **Step 1: Implement** l'écran : cartes compactes, sélecteur `role="radiogroup"` Éco / Normal / Perf par emplacement, étoile + « les {Clientèle} y tiennent », effet affiché ; retrait des pastilles.
- [ ] **Step 2: Verify** tsc, vitest, build ; captures Playwright 1280 et 375 de la fenêtre Composants ; aucune erreur console, pas de défilement horizontal.
- [ ] **Step 3: Robot** tout Normal (doit égaler la 0.35) puis « Perf clés / Éco ailleurs » ; consigner.
- [ ] **Step 4: Docs + version 0.36.0** puis commit `feat(lot27): écran des composants simplifié, version 0.36.0`.
