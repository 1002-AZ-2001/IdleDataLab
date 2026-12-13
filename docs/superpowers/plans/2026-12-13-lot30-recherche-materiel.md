# Lot 30 — Plus de recherche matériel — plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans. Steps use checkbox (`- [ ]`) syntax.

**Goal:** 12 composants intermédiaires et 10 technologies matériel à bonus.

**Spec:** `docs/superpowers/specs/2026-12-13-lot30-recherche-materiel-design.md`

## Global Constraints

- Dates et effets de la spec. Version 0.39.0. Pas de changement de sauvegarde. Aucune donnée personnelle.

## Review Focus

- Partie qui a déjà recherché le 386 sans le nouveau 286 : le 386 reste disponible (test Tâche 1).
- Chaque emplacement reste trié par année et par Technique croissante (test Tâche 1).
- Bonus de Technique d'un emplacement : ne touche pas les autres emplacements (test Tâche 2).
- Baisse de coût : le prix de vente ne change pas (test Tâche 2).
- Prévision des jauges = points réellement ajoutés avec un bonus actif (test Tâche 2).

---

### Task 1: Composants intermédiaires

**Files:** `src/content/hardware.ts`, `tests/game.test.ts`

- [ ] **Test** `it('12 composants intermédiaires datés, chaîne de recherche respectée')` : ids `cpu6b, cpu7b, cpu9b, cpu11b, cpu11c, ram7b, ram9b, ram11b, st6b, io4b, io6b, sc6b` avec leurs années ; chaque emplacement trié par année et Technique ; en 1985 avec `part:cpu6` recherché, `part:cpu7` est verrouillé « Il faut d’abord : Intol 80286 » ; avec `part:cpu7` déjà recherché, `partsAvailable` contient `cpu7`. FAIL puis PASS.
- [ ] **Commit** `feat(lot30): composants intermédiaires`

### Task 2: Technologies matériel

**Files:** `src/content/hardware.ts`, `src/game/engine.ts`, `src/ui/game/Office.tsx`, `src/ui/styles.css`, `src/ui/game/Dialogs.tsx`, `tests/game.test.ts`

- [ ] **Test** `it('10 technologies matériel datées')`, `it('bonus de Technique d’un emplacement')` (phasePoints : seul l'emplacement visé augmente ; phaseForecast cohérent), `it('baisse de coût d’un emplacement, prix inchangé')`. FAIL puis PASS.
- [ ] **Implement** effets `slotTech`/`slotCost`, paramètres de `phasePoints`/`unitCostOf`, appels du moteur, famille « Matériel » au Bureau, affichage du coût dans la fenêtre Composants.
- [ ] **Commit** `feat(lot30): technologies matériel à bonus`

### Task 3: Docs, version, vérifs

- [ ] tsc, vitest, build ; capture de l'onglet Recherche (famille Matériel) ; README (technologies et composants), CHANGELOG 0.39.0, feuille de route ; version ; commit.
