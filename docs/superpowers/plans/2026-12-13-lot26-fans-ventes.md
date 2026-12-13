# Lot 26 — Fans et ventes — plan d'implémentation

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** les fans achètent au lancement, leur bonus n'est plus plafonné et ils ne gonflent plus plus vite que les ventes.

**Architecture:** réglages `FAN` dans `src/content/hardware.ts` ; la boucle des ventes de `tick` (`src/game/engine.ts`) ajoute les unités fans (âges 0 à 3), remplace le bonus plafonné par une courbe logarithmique et calcule les fans gagnés sur les seules unités hors fans ; `Product.fanUnits` (sauvegarde v13) alimente le bilan et la fiche du Bureau.

**Tech Stack:** TypeScript, Vitest, robot d'équilibrage (scratch, jamais commité).

**Spec:** `docs/superpowers/specs/2026-12-13-lot26-fans-ventes-design.md`

## Global Constraints

- `FAN = { buy: 0.005, boost: 1, perUnit: 0.125, weeks: [0.4, 0.3, 0.2, 0.1] }` au départ ; valeurs finales fixées au robot.
- Unités fans de la semaine = `round(fans × FAN.buy × (note/10)² × audienceSize × demande × remise × FAN.weeks[âge])`.
- Bonus des fans = `(1 + FAN.boost × log10(1 + fans/1000)) × (1 + bonus(sales))`.
- Fans gagnés par semaine = `round(unités hors fans × max(0, note − 5) × FAN.perUnit)`.
- `GAME_VERSION` 13 ; migration 12 → 13 : `fanUnits: 0` sur chaque produit.
- Robot : trésorerie 2020 à ±15 % de 301,6 M€ (grands projets) et 307,6 M€ (petits produits), sans faillite, campus avant 2015.
- Version publiée 0.35.0. Aucun nom personnel dans le dépôt.

## Review Focus

- Produit sorti avec 0 fan : aucune unité fan, aucune division par zéro (test Tâche 2).
- Produit soldé (remise) ou au prix premium : la demande et la remise s'appliquent aussi aux unités fans (test Tâche 2).
- Sauvegarde v12 avec produits sur le marché : se charge, `fanUnits` = 0, les ventes reprennent (test Tâche 1).
- Produit retiré avant 4 semaines (courbe de ventes courte) : pas d'unité fan après le retrait (couvert par la boucle : seuls les produits `market`).
- Logiciel (OS, coût unitaire nul) : unités fans sans coût de fabrication (même règle que les autres unités).

---

### Task 1: Réglages FAN, `fanUnits` et sauvegarde v13

**Files:**
- Modify: `src/content/hardware.ts` (`FAN`, `GAME_VERSION = 13`)
- Modify: `src/game/engine.ts` (`Product.fanUnits`, création de produit à 0)
- Modify: `src/game/save.ts` (migration 12 → 13, validation `int(p.fanUnits, …, 0)`, version 12 acceptée)
- Test: `tests/game.test.ts` (`describe('lot 26 : fans et ventes')`) ; assertions de version 12 → 13

**Interfaces:**
- Produces: `FAN: { buy: number; boost: number; perUnit: number; weeks: number[] }` ; `Product.fanUnits: number`.

- [ ] **Step 1: Tests** `it('nouvelle partie en version 13, produit neuf à 0 unité fan')`, `it('sauvegarde v12 migrée : fanUnits à 0')`, `it('fanUnits négatif refusé')` — build a v12 save by taking `makeSave` of a game with a released product, setting `version: 12` and deleting `fanUnits` from products; `validateSave` ok and `fanUnits === 0`; with `fanUnits: -1` → `ok === false`.
- [ ] **Step 2: Run** `npx vitest run tests/game.test.ts -t "lot 26"` — Expected: FAIL.
- [ ] **Step 3: Implement** ; changer les assertions existantes de version 12 en 13.
- [ ] **Step 4: Run** `npx vitest run` — Expected: PASS.
- [ ] **Step 5: Commit** `feat(lot26): réglages des fans et sauvegarde v13`

### Task 2: Ventes aux fans, bonus sans plafond, fans par unité

**Files:**
- Modify: `src/game/engine.ts` (boucle « Ventes » de `tick`)
- Test: `tests/game.test.ts`

**Interfaces:**
- Consumes: `FAN`, `Product.fanUnits` (Tâche 1).
- Produces: `fanBuyers(s: GameState, q: Product, age: number): number` exporté (unités fans de la semaine, entier ≥ 0) ; `fanBoost(fans: number): number` exporté (sans le bonus d'investissement).

- [ ] **Step 1: Tests**
  - `it('acheteurs fidèles : 4 premières semaines, proportionnels aux fans')` : `fanBuyers` = 0 pour `fans = 0` ; = 0 pour âge 4 ; à 200 000 fans ≥ 2 × la valeur à 100 000 fans − 1 ; valeur pour un produit soldé plus grande que non soldé (remise > 1 de demande) — utiliser le multiplicateur `DISCOUNTS`.
  - `it('bonus des fans sans plafond')` : `fanBoost(0) === 1` ; `fanBoost(100_000) > fanBoost(10_000) > fanBoost(6_000)` ; `fanBoost(1_000_000) > 3`.
  - `it('doubler les fans augmente les ventes du lancement d’au moins 20 %')` : même produit note 8 sorti dans deux états identiques sauf `fans` (50 000 vs 100 000) ; somme des `history.units` des 4 premières semaines ≥ 1,2 ×.
  - `it('les acheteurs fans ne créent pas de fans')` : après 4 semaines, `fansGained` du produit = somme des gains de sortie + `round(unités hors fans × (note−5) × perUnit)` par semaine — vérifier simplement que `fansGained` < `history units × (note−5) × 0,5` (ancienne règle) et `fanUnits` > 0.
- [ ] **Step 2: Run** `npx vitest run tests/game.test.ts -t "lot 26"` — Expected: FAIL.
- [ ] **Step 3: Implement** dans la boucle : `units = floor(acc) + fanBuyers(...)` ; `q.fanUnits += fan` ; gain de fans sur `units − fan`.
- [ ] **Step 4: Run** `npx vitest run` — Expected: PASS (corriger les tests existants dont les chiffres de ventes dépendaient de l'ancien bonus, avec un ruling par test touché).
- [ ] **Step 5: Commit** `feat(lot26): les fans achètent au lancement, bonus sans plafond`

### Task 3: Équilibrage, affichage, docs et version 0.35.0

**Files:**
- Modify: `src/content/hardware.ts` (valeurs `FAN`, éventuellement `fans` du campus)
- Modify: `src/game/engine.ts` (ligne « dont X achetés par tes fans » du bilan `inbox(... 'report' ...)`)
- Modify: `src/ui/game/Office.tsx` (fiche produit : « Achetés par tes fans »)
- Modify: `CHANGELOG.md`, `README.md`, `docs/feuille-de-route.md`, fichiers de version.

- [ ] **Step 1: Robot** grands projets et petits produits (AFTER=1 ROUTES=1, ±SMALLFIRST) ; ajuster `FAN` jusqu'à l'objectif ; consigner les chiffres dans le ledger et la feuille de route.
- [ ] **Step 2: Test** `it('bilan : dont X achetés par tes fans')` sur le message de fin de vie ; FAIL puis PASS.
- [ ] **Step 3: Verify** `npx tsc --noEmit -p .`, `npx vitest run`, `npm run build` ; capture Playwright de la fiche produit au Bureau (1280).
- [ ] **Step 4: Docs + version 0.35.0** puis commit `feat(lot26): équilibrage des fans, bilan, version 0.35.0`.
