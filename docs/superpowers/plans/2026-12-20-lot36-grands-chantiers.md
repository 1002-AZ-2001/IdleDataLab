# Lot 36 — Grands chantiers Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 6 grands chantiers payés chaque semaine, avec effets mixtes, 3 jalons d'héritage et une section dans l'onglet Carrière.

**Architecture:** Contenu `MEGAPROJECTS` dans `src/content/career.ts` ; état `megaprojects` dans `GameState` ; commandes pures `startMegaproject` / `pauseMegaproject` / `resumeMegaproject` ; versements et effets dans `tick` ; vérification v17 dans `save.ts` ; composant `Megaprojects` dans `Office.tsx`.

**Tech Stack:** TypeScript 7, React 19, Vitest 5.

**Spec:** `docs/superpowers/specs/2026-12-20-lot36-grands-chantiers-design.md`

## Global Constraints

- Argent en centimes, échelle `SCALE` : 4 Md€ = `4_000_000_000 * SCALE` ; durées 144/96/96/96/144/144 semaines.
- Au plus 2 chantiers non terminés. Jamais de dette. Pas d'effet `sales`.
- Écriture hebdomadaire `w<n>:chantier-<id>`, genre `investissement` ; archivée par `archiveLedger` en `archive:chantier-<id>`.
- `GAME_VERSION = 17` ; `validateSave` accepte 1 à 16 et 17.
- Version 0.44.0. Textes en français.

## Review Focus

1. Trésorerie trop basse pour un versement → chantier en pause, aucune écriture, trésorerie inchangée, une nouvelle.
2. Archivage d'un chantier en cours depuis plus de 96 semaines → somme (détail + archive) = −paid, sauvegarde valide.
3. Le dernier versement solde l'arrondi : `paid === cost` exactement.
4. Sauvegarde v16 → v17 avec `megaprojects: []`, valide.
5. Effet fonderie : `shortageFactor === 1` pendant une pénurie.

---

### Task 1: Contenu, état, commandes, versements, effets (moteur)

**Files:** Modify `src/content/career.ts` (`MegaprojectDef`, `MEGAPROJECTS`, jalons `chantier-1`, `chantiers-3`, `chantiers-6`, groupe `heritage`) ; `src/content/hardware.ts` (`GAME_VERSION = 17`) ; `src/game/engine.ts` ; Create `tests/megaprojects.test.ts`.

**Interfaces — Produces:**
- `interface MegaprojectDef { id; label; blurb; cost: number; weeks: number; year: number; location: LocationId; effect?: UpgradeEffect; value?: number; fans?: number; yearlyFans?: number; noShortage?: boolean }`
- `GameState.megaprojects: { id: string; paid: number; status: 'building' | 'paused' | 'done' }[]`
- `megaprojectDef(id)`, `megaprojectLock(s, def): string | null`, `megaprojectInstallment(def, paid): number`, `startMegaproject(s, id): Result`, `pauseMegaproject(s, id): Result`, `resumeMegaproject(s, id): Result`, `megaprojectsDone(s): string[]`.

- [ ] Tests (RED) : verrou année/lieu/2 en cours ; versement chaque semaine, ledger `w<n>:chantier-<id>`, `paid` exact à la fin, statut `done` ; pause auto si trésorerie insuffisante (aucune écriture) ; pause/reprise ; effets : `bonus(s,'rp')` +0,3 avec datacenter fini, `fabOf` −10 % et `shortageFactor` = 1 avec fonderie, fans +5 M à la fin des satellites, fondation +1 M au changement d'année ; jalons `chantier-1` atteints ; invariant trésorerie.
- [ ] Implémenter. Versements dans `tick` avant `checkMilestones` ; effets via `bonus()` (somme des chantiers terminés) ; `shortageFactor` retourne 1 si fonderie finie ; archivage : ajouter `chantier-[a-z-]+` au motif hebdomadaire et libellé `Chantier · <nom> (archives)`.
- [ ] `npx vitest run` vert ; commit `feat(lot36): grands chantiers payés chaque semaine`.

### Task 2: Sauvegarde v17

**Files:** `src/game/save.ts`, `tests/megaprojects.test.ts`, `tests/game.test.ts` (attentes `GAME_VERSION`).

- [ ] Tests (RED) : v16 → v17 `megaprojects: []` ; id inconnu refusé ; `paid > cost` refusé ; `done` avec `paid < cost` refusé ; 3 non terminés refusé ; écritures du chantier ≠ −paid refusé ; partie archivée avec chantier valide.
- [ ] Implémenter migration + contrôles. Commit `feat(lot36): sauvegarde v17 des chantiers`.

### Task 3: Interface (onglet Carrière)

**Files:** `src/ui/game/Office.tsx` (composant exporté `Megaprojects`), `src/ui/game/game.css` si besoin ; Test `tests/tabs.test.ts` ou `tests/megaprojects-ui.test.ts` (jsdom).

- [ ] Test (RED) : rendu d'une partie à l'usine en 1995 → carte « Fonderie de puces » avec bouton « Lancer le chantier » ; carte verrouillée pour un chantier futur avec sa raison ; chantier en cours → barre `role="progressbar"` et bouton « Mettre en pause ».
- [ ] Implémenter : coût total, versement par semaine, durée, effet, progression, boutons Lancer / Mettre en pause / Reprendre, lecture seule respectée. Commit `feat(lot36): section Grands chantiers dans Carrière`.

### Task 4: Robot, docs, version 0.44.0

- [ ] Robot 50 ans avec chantiers (lancés quand trésorerie > 2 × coût) : 0 anomalie d'invariant, dates de fin de chaque chantier, trésorerie 2020 ; ajuster prix/durées si un chantier est infaisable avant 2020 (ruling).
- [ ] CHANGELOG `## [0.44.0]`, README (Carrière), feuille de route ; versions (package.json, lock, Cargo.toml, Cargo.lock) ; `node scripts/check-version.mjs`.
- [ ] Vérifs : vitest, tsc, lint, build, navigateur (section visible, lancer un chantier). Commit `docs(lot36): version 0.44.0`.
