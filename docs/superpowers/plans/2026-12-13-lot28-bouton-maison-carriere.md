# Lot 28 — Bouton Maison retiré, Carrière lisible — plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans. Steps use checkbox (`- [ ]`) syntax.

**Goal:** retirer le bouton Recentrer et rendre les jalons de l'onglet Carrière lisibles.

**Spec:** `docs/superpowers/specs/2026-12-13-lot28-bouton-maison-carriere-design.md`

## Global Constraints

- Version 0.37.0 ; aucune donnée personnelle dans le dépôt ; pas de changement de sauvegarde.

## Review Focus

- Montant exactement 1 000 000 € ou 999 999 € : bascule correcte vers « 1 M€ » (test Tâche 1).
- Valeurs négatives (trésorerie négative) : « −1,5 M€ » (test Tâche 1).
- Onglet Carrière à 375 px : pas de défilement horizontal (capture Tâche 2).

---

### Task 1: Formateurs courts

**Files:** `src/game/engine.ts`, `tests/game.test.ts`

- [ ] **Test** `it('chiffres courts')` : `shortNum(143_529) === '143 529'` (espace fine de `num`), `shortNum(1_000_000) === '1 M'`, `shortNum(1_850_000) === '1,85 M'`, `shortNum(2_500_000_000) === '2,5 Md'`, `shortEur(185_402_140) === '1,85 M€'`, `shortEur(1_000_000_00) === '1 M€'`, `shortEur(99_999_900) === '999 999 €'`, `shortEur(-150_000_000) === '−1,5 M€'`. FAIL puis PASS.
- [ ] **Commit** `feat(lot28): chiffres courts pour les jalons`

### Task 2: Interface, docs, version

**Files:** `src/ui/game/scene/Scene3D.tsx`, `src/ui/game/game.css`, `src/ui/game/Office.tsx`, docs, versions.

- [ ] Retirer le bouton et son CSS ; `goalValue` avec `shortEur`/`shortNum` ; grille du jalon : `'title title' / 'bar num'`.
- [ ] tsc, vitest, build ; captures Playwright de l'onglet Carrière 1280 et 375.
- [ ] Docs (CHANGELOG 0.37.0, README si le bouton y figure, feuille de route) et version 0.37.0 ; commit.
