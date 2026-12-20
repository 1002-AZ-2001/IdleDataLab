# Lot 37 — Saison des fêtes et garantie Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans. Steps use checkbox (`- [ ]`) syntax.

**Goal:** ventes saisonnières neutres sur l'année et garantie choisie à la sortie.
**Spec:** `docs/superpowers/specs/2026-12-20-lot37-fetes-garantie-design.md`

## Global Constraints
- `SEASON.months = { 1: 0.8, 11: 1.3, 12: 1.6 }`, normalisé par la moyenne ; `WARRANTIES` 1/2/3 ans (coût 0/0,02/0,04, ventes 0/0,03/0,06, scandale 1/1/0,5) ; `LEGAL_WARRANTY_YEAR = 2002`.
- `GAME_VERSION = 18`. Version 0.45.0.

## Review Focus
1. Somme des 12 facteurs mensuels = 12 (neutre).
2. Garantie 1 an refusée après 2002 ; défaut correct avant/après.
3. Coût par unité majoré exactement (arrondi) et conservé par les baisses de coût (rescale).
4. Sauvegarde v17 → v18 : produits avec `warranty: 1`.
5. Scandale avec 3 ans : moitié des fans perdus.

### Task 1: Moteur (`src/content/hardware.ts`, `src/game/engine.ts`, `tests/season.test.ts`)
- [ ] Tests RED : `seasonFactor` (neutre, décembre > novembre > 1 > janvier) ; `warrantyOptions(s)` ; `releaseProduct` avec garantie (coût, refus 1 an après 2002, défaut) ; ventes ×(1+sales) ; scandale ×0,5.
- [ ] Implémenter ; commit `feat(lot37): saison des fêtes et garantie`.

### Task 2: Sauvegarde v18 (`src/game/save.ts`)
- [ ] Tests RED : migration, valeur invalide refusée. Implémenter ; commit.

### Task 3: Interface (`src/ui/game/Dialogs.tsx`, `src/ui/game/GameApp.tsx`)
- [ ] Test jsdom RED : la sortie propose 2 et 3 ans en 2005 (pas 1 an), affiche la saison, transmet la garantie choisie. Implémenter ; commit.

### Task 4: Robot, docs, 0.45.0
- [ ] Robot 50 ans : 0 anomalie ; trésorerie 2020 comparée. Docs, versions, vérifs, navigateur ; commit.
