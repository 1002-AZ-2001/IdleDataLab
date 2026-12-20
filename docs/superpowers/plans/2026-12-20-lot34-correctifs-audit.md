# Lot 34 — Correctifs de l'audit Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Corriger les défauts de l'audit : grand livre archivé, onglets au clavier, trésorerie lisible, Marché vide expliqué, 3D différée, linter.

**Architecture:** Moteur pur (`src/game/engine.ts`) : regroupement annuel du grand livre derrière `ledgerCut`, vérifié par `src/game/save.ts` (v16). Interface React : aide `tabKeys`, formateur `hudEur`, montage 3D à l'inactivité. Outillage : oxlint.

**Tech Stack:** TypeScript 7, React 19, Vite 8, Vitest 5 (jsdom pour l'UI), oxlint 1.96.0.

**Spec:** `docs/superpowers/specs/2026-12-20-lot34-correctifs-audit-design.md`

## Global Constraints

- Argent en centimes ; invariant `cash === START_CASH + Σ ledger.amount` après chaque commande.
- `KEEP_WEEKS = 2 * WEEKS_PER_YEAR` (96) semaines détaillées.
- `GAME_VERSION = 16` ; `validateSave` accepte 1 à 15 et 16.
- Textes en français, sans nom de personne. Version 0.42.0 dans `package.json`, `package-lock.json`, `src-tauri/Cargo.toml`, `src-tauri/Cargo.lock`, section `## [0.42.0]` du CHANGELOG.
- oxlint épinglé à `1.96.0` exactement.
- Test complet : `npx vitest run` ; types : `npx tsc --noEmit -p .`.

## Review Focus

1. Sauvegarde dont une archive de ventes est modifiée d'un centime → doit être refusée (« Les ventes ne correspondent pas au grand livre »).
2. Sauvegarde v15 de fin de partie (26 000 lignes) → chargée, `ledgerCut = 1`, puis archivée au prochain changement d'année, trésorerie identique.
3. Produit retiré dont toutes les ventes sont archivées → ses archives restent valides et `productReport` inchangé.
4. Statistiques (32 semaines, recettes par origine, résultat de la semaine, compteurs `:paie`/`:stand`) identiques avant/après archivage.
5. Flèches dans le bureau quand un onglet est verrouillé/absent → le focus suit toujours un onglet existant, jamais perdu.

---

### Task 1: Archivage du grand livre (moteur + sauvegarde v16)

**Files:**
- Modify: `src/content/hardware.ts` (`GAME_VERSION = 16`)
- Modify: `src/game/engine.ts` (`GameState.ledgerCut`, `createGame`, `archiveLedger`, appel dans `tick` au changement d'année)
- Modify: `src/game/save.ts` (migration 15 → 16, contrôle des archives, liste des versions)
- Create: `tests/ledger.test.ts`
- Modify: `tests/game.test.ts` (attentes `version` 15 → `GAME_VERSION`)

**Interfaces:**
- Produces: `export const KEEP_WEEKS: number` ; `export function archiveLedger(n: GameState): void` (mutation sur un état déjà cloné, appelée par `tick`) ; `GameState.ledgerCut: number`.

- [ ] **Step 1: Tests en échec** dans `tests/ledger.test.ts` (aide `career(years)` : partie qui lance en boucle une calculatrice avec `prefillHardware`/`prefillStyle`, sortie au prix `juste`, accuse les messages, et avance semaine par semaine) :
  - `garde 2 ans de détail et archive le reste` : après 5 ans, aucune écriture `:w\d+:` ou `^w\d+:` ou `^(filiales|brevets):\d+$` de semaine `< s.week - KEEP_WEEKS - WEEKS_PER_YEAR` ; `s.ledgerCut > 1` ; somme == `s.cash`.
  - `archiver ne change aucune statistique` : sur l'état d'avant un changement d'année, comparer `weekLedger(s, 32)`, `incomeSources(s)`, `lastWeekNet(s)`, `productExpenses(s)`, `milestoneProgress` de chaque jalon, avant et après `archiveLedger` sur un clone.
  - `la sauvegarde archivée reste valide` : `validateSave(JSON round-trip)` ok.
  - `refuse une archive de ventes trafiquée` : +1 sur `*:archive:vente` → `ok: false`, erreur « Les ventes ne correspondent pas au grand livre ».
  - `relit une sauvegarde v15` : `version 15`, sans `ledgerCut` → ok, `ledgerCut === 1`, version 16.
  - `réduit le grand livre` : après 10 ans, `ledger.length < 2_000`.
- [ ] **Step 2:** `npx vitest run tests/ledger.test.ts` → FAIL (`archiveLedger`/`KEEP_WEEKS` non exportés).
- [ ] **Step 3: Implémenter.** `archiveLedger` : `cut = n.week - KEEP_WEEKS` ; rien si `cut <= n.ledgerCut`. Parcourt le grand livre ; les écritures hebdomadaires (motifs de la spec) de semaine `< cut` s'ajoutent à des totaux par identifiant d'archive (anciennes archives incluses) ; les autres restent dans l'ordre. Nouvelles archives (montant ≠ 0) en tête, semaine `cut - 1`, libellés `Ventes · <nom> (archives)`, `Fabrication · <nom> (archives)`, `Loyers (archives)`, etc. `n.ledgerCut = cut`. `tick` l'appelle dans le bloc « nouvelle année ». `save.ts` : les ventes `week < ledgerCut` vont dans des totaux par produit comparés à `${pid}:archive:vente|fab` (même `kind`, semaine `ledgerCut - 1`) ; une écriture `:w\d+:(vente|fab)` de semaine `< ledgerCut` est refusée ; `ledgerCut` entier entre 1 et `week`.
- [ ] **Step 4:** remplacer `toBe(15)` / `version: 15` par `GAME_VERSION` dans `tests/game.test.ts` ; `npx vitest run` → tout PASS ; `npx tsc --noEmit -p .` → OK.
- [ ] **Step 5: Commit** `feat(lot34): archiver le grand livre au-delà de 2 ans (sauvegarde v16)`.

### Task 2: Trésorerie sans centimes

**Files:** Modify `src/game/engine.ts` (`hudEur`), `src/ui/game/GameApp.tsx` (en-tête) ; Test `tests/ledger.test.ts` (ou `game.test.ts`).

**Interfaces:** Produces `export function hudEur(cents: number): string`.

- [ ] **Step 1: Test** `hudEur` : `hudEur(105_000_000)` → `eur(105_000_000)` (1 050 000 €) ; `hudEur(123_456)` → « 1 235 € » (arrondi, sans virgule) ; `hudEur(1_680_257_891_746)` → `shortEur(…)` (« 16,8 Md€ ») ; `hudEur(-150)` → « −2 € » ou forme négative cohérente avec `eur` arrondi.
- [ ] **Step 2:** FAIL. **Step 3:** `|cents| >= 10 M€ (1_000_000_000)` → `shortEur`, sinon `eur(Math.round(cents / 100) * 100)`. En-tête : `g-exact` affiche `hudEur(s.cash)`, `title` garde `eur(s.cash)`.
- [ ] **Step 4:** PASS. **Step 5: Commit** `fix(lot34): trésorerie sans centimes et abrégée au-delà de 10 M€`.

### Task 3: Onglets au clavier

**Files:** Create `src/ui/game/tabs.ts` ; Modify `src/ui/game/Office.tsx` (tablist du bureau), `src/ui/game/Dialogs.tsx` (catégories) ; Test `tests/tabs.test.ts` (jsdom).

**Interfaces:** Produces `export function tabKeys<T extends string>(e: React.KeyboardEvent, ids: readonly T[], current: T, select: (id: T) => void, domId: (id: T) => string): void` — gère ArrowLeft/ArrowRight (boucle), Home, End ; appelle `select`, `preventDefault`, puis focus `document.getElementById(domId(next))`.

- [ ] **Step 1: Test** jsdom : `NewProductDialog` (comme `product-dialog.test.ts`) ; focus sur l'onglet actif, `keydown ArrowRight` → l'onglet suivant a `aria-selected="true"` et le focus ; `End` → dernier ; `ArrowRight` sur le dernier → premier ; onglets inactifs `tabIndex = -1`, actif `0`.
- [ ] **Step 2:** FAIL. **Step 3:** `onKeyDown` sur chaque tablist, `tabIndex={selected ? 0 : -1}`.
- [ ] **Step 4:** PASS. **Step 5: Commit** `fix(lot34): flèches, Début et Fin dans les onglets`.

### Task 4: Marché vide expliqué

**Files:** Modify `src/ui/game/Office.tsx` (section « Parts du marché ») ; Test dans `tests/tabs.test.ts` ou nouveau rendu jsdom du composant si exporté, sinon test moteur `companyShares(createGame())` + rendu.

- [ ] **Step 1: Test** : rendu de la fiche Marché d'une partie neuve → contient « Aucune vente connue sur les 12 dernières semaines. » et aucun `li.g-share`.
- [ ] **Step 2:** FAIL. **Step 3:** si `shares.every((x) => x.share === 0)`, paragraphe `g-sub` à la place de la liste.
- [ ] **Step 4:** PASS. **Step 5: Commit** `fix(lot34): message quand le marché est vide`.

### Task 5: 3D différée et three.js à part

**Files:** Modify `src/ui/game/GameApp.tsx` (montage différé), `vite.config.ts` (`build.rolldownOptions.output.codeSplitting` ou équivalent Vite 8 pour `three`) ; Test `tests/garage.test.ts` ou nouveau test du hook `useIdleReady`.

**Interfaces:** Produces `export function useIdleReady(timeout = 1500): boolean` (dans `src/ui/game/scene/useIdleReady.ts`) : `false` au premier rendu, `true` après `requestIdleCallback` (repli `setTimeout(…, 200)`).

- [ ] **Step 1: Test** jsdom du hook : faux à la première passe, vrai après les minuteries (`vi.useFakeTimers`, sans `requestIdleCallback`).
- [ ] **Step 2:** FAIL. **Step 3:** `GameApp` rend `Garage` tant que `!ready`, puis `Scene3D`. Fichier `three` séparé dans le build.
- [ ] **Step 4:** PASS ; `npx vite build` → fichier three distinct ; mesure Playwright (tâches longues avant le premier rendu 2D) consignée au ledger.
- [ ] **Step 5: Commit** `perf(lot34): monter la 3D à l'inactivité et séparer three.js`.

### Task 6: oxlint

**Files:** Modify `package.json` (devDependency `oxlint` 1.96.0 exact, script `lint`), `package-lock.json` ; Create `.oxlintrc.json` (plugins `react`, `typescript`, `vitest` ; `react/rules-of-hooks` et `react/exhaustive-deps` en erreur ; ignore `dist`, `src-tauri`) ; Modify `.github/workflows/*` (étape `npm run lint` après `npm ci` du job web) ; corrections signalées.

- [ ] **Step 1:** `npm i -D -E oxlint@1.96.0` ; `npm run lint` → liste des problèmes (consignée).
- [ ] **Step 2:** Corriger chaque erreur ; une règle bruyante sans vrai bug est désactivée avec un ruling.
- [ ] **Step 3:** `npm run lint` → 0 erreur ; `npx vitest run` PASS ; `npx tsc --noEmit -p .` OK.
- [ ] **Step 4: Commit** `chore(lot34): vérifier le code avec oxlint`.

### Task 7: Docs et version 0.42.0

**Files:** `CHANGELOG.md` (`## [0.42.0]`, mentionne aussi le lot 33), `README.md`, `docs/feuille-de-route.md`, `package.json`, `package-lock.json`, `src-tauri/Cargo.toml`, `src-tauri/Cargo.lock`.

- [ ] **Step 1:** Mettre à jour ; `node scripts/check-version.mjs` → `0.42.0`.
- [ ] **Step 2:** `npx vitest run`, `npx tsc --noEmit -p .`, `npm run lint`, `npm run build` → OK ; robot d'audit 50 ans (`$SP/zz-audit2.test.ts`) : 0 anomalie, taille de sauvegarde 2020 consignée.
- [ ] **Step 3: Commit** `docs(lot34): version 0.42.0`.
