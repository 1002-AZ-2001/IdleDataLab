# Lot 16 — Campus et filiales : plan d'implémentation

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Un 4ᵉ lieu (Campus : 16 postes, 3 projets) et le rachat de concurrents qui deviennent des filiales rapportant chaque semaine.

**Architecture:**
- Le Campus est une 4ᵉ entrée de `LOCATIONS`, avec sa disposition dans `sceneModel.LAYOUT`. Elle sert à la 2D comme à la 3D.
- Les filiales sont une liste `subsidiaries` dans `GameState` (sauvegarde v11).
  - Revenu hebdomadaire : ventes des sorties de l'entreprise (`rivalUnits`) × marge × 30 %.
  - Leurs sorties ne pèsent plus dans `rivalPressure`, et leurs parts comptent pour le joueur dans `companyShares`.

**Tech Stack:** TypeScript, React 19, Vitest, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-08-lot16-campus-filiales-design.md` (avec sa section « Correction avant le plan »).

## Global Constraints

- Montants en centimes, comme tout le moteur : 1 € = 100.
- Campus, valeurs de départ réglées au robot (Tâche 4) :
  - `{ id: 'campus', label: 'Campus', price: 3_000_000_000, fans: 200_000, rent: 2_000_000, seats: 16, parallel: 3, fab: 0.7 }` ;
  - les postes, les projets et la fabrication sont fixes.
- Filiales, `SUB` dans `src/content/rivals.ts` :
  - fixes : `{ share: 0.3, min: 2_000_000_000 }` ;
  - à régler au robot : `margin` (centimes par unité), `payback` (années, environ 6), `fans` (fans par unité vendue sur 48 semaines).
- Rachat possible à partir de l'usine, pour une entreprise active (`from ≤ année ≤ to`), pas déjà rachetée, avec la trésorerie suffisante.
- Écritures du grand livre :
  - `acq:<entreprise>` (charges, « Rachat · Nom ») ;
  - `filiales:<semaine>` (vente, « Filiales »), une par semaine, seulement si le montant est supérieur à 0.
- `GAME_VERSION` 11. Migration 10 → 11 : `subsidiaries: []`.
- Cibles du robot :
  - Campus atteint entre 1995 et 2010 ;
  - au moins 2 filiales avant 2020 ;
  - remboursement de 5 à 10 ans ;
  - trésorerie de 2020 au plus 50 % au-dessus de celle de 0.24 ;
  - aucune faillite.
- Version 0.25.0.
- Avant chaque commit : lancer le contrôle local de données personnelles décrit dans HANDOFF.md (jamais recopié dans le dépôt).

## Review Focus

1. Une entreprise ferme (`to`) après son rachat. Attendu : revenu 0 dès l'année suivante, filiale marquée « Fermée en AAAA ». → Tâche 2.
2. Rachat à la limite de la trésorerie, ou deux clics. Attendu : refusé si l'argent manque, et jamais deux fois la même entreprise. → Tâche 2.
3. Sauvegarde trafiquée : filiale inconnue, en double, semaine future, prix négatif. Attendu : refusée. → Tâche 2.
4. Plus de 8 employés au Campus. Attendu : 16 bureaux dessinés en 2D et en 3D, sans débordement à 375 px. → Tâches 1 et 3.
5. Comparaisons de lieux codées en dur (`['garage', 'atelier', 'usine']`). Attendu : le Campus est « au moins l'usine » partout (investissements, grands projets, jalon « usine »). → Tâche 1.

---

### Task 1: Le Campus (contenu, ordre des lieux, disposition)

**Files:**
- Modify : `src/content/hardware.ts` (`LocationId` + `'campus'`, entrée `LOCATIONS`)
- Modify : `src/game/engine.ts` (`LOC_ORDER` et les tableaux codés en dur → un seul `locIndex(id)` dérivé de `LOCATIONS`)
- Modify : `src/ui/game/scene/sceneModel.ts` (`LAYOUT.campus`)
- Test : `tests/game.test.ts` (describe `lot 16 : campus`)

**Interfaces:**
- Produces :
  - `locIndex(id: LocationId): number` (ordre de `LOCATIONS`) ;
  - `LAYOUT.campus` : `w: 14, d: 11, h: 185`, 16 places `seats`, `line: true`, `bench` à l'avant droit. Couleurs : sol clair, murs bleu-gris.

- [ ] **Step 1: Failing tests**

```ts
it('le Campus suit l’usine et demande ses conditions', () => {
  const s = usineRich(); // usine, trésorerie et fans au-dessus des conditions (via écriture de grand livre)
  expect(nextLocation(s)!.id).toBe('campus');
  const m = ok(moveTo(s, 'campus'));
  expect(m.location).toBe('campus');
  expect(locationDef('campus')).toMatchObject({ seats: 16, parallel: 3, fab: 0.7 });
  expect(moveTo({ ...s, fans: 0 }, 'campus').ok).toBe(false);
});
it('le Campus compte comme « au moins l’usine »', () => {
  const c = ok(moveTo(usineRich(), 'campus'));
  // grands projets, investissements d'usine et jalon « usine » restent accessibles
  expect(investmentLock(c, INVESTMENTS.find((i) => i.location === 'usine')!)).not.toMatch(/Il faut l’usine/);
  expect(locIndex('campus')).toBeGreaterThan(locIndex('usine'));
});
it('16 bureaux au Campus', () => {
  const c = withStaff(ok(moveTo(usineRich(), 'campus')), 16);
  expect(sceneOf(c).desks).toHaveLength(17);
});
```

- [ ] **Step 2: Run** `npx vitest run tests/game.test.ts -t "lot 16 : campus"`. Expected : FAIL.
- [ ] **Step 3: Implement.** Replace every hard-coded `['garage', 'atelier', 'usine']` and `LOC_ORDER` with `locIndex`. Seats of `LAYOUT.campus` : 4 rows of 4 desks, spaced like the factory (2.35 apart in x, 2.7 in y), within the room.
- [ ] **Step 4: Run** `npm test && npx tsc -b`. Expected : PASS.
- [ ] **Step 5: Commit** `feat(lieux): Campus, 16 postes et 3 projets`.

### Task 2: Filiales (moteur et sauvegarde)

**Files:**
- Modify : `src/content/rivals.ts` (`SUB`), `src/content/hardware.ts` (`GAME_VERSION = 11`)
- Modify : `src/game/engine.ts` (`GameState.subsidiaries`, `createGame`, fonctions ci-dessous, `tick`, `rivalPressure`, `companyShares`)
- Modify : `src/game/save.ts` (migration 10→11, validation)
- Test : `tests/game.test.ts` (describe `lot 16 : filiales`) ; mettre à jour les assertions `toBe(10)` de version → 11

**Interfaces:**
- Produces :
  - `interface Subsidiary { company: string; week: number; price: number }`, et `GameState.subsidiaries: Subsidiary[]` ;
  - `subsidiaryIncome(s: GameState, company: string, week: number): number` : `round(Σ rivalUnits(r, week) × SUB.margin × SUB.share)` sur les sorties de `company`. Vaut 0 si l'entreprise est fermée l'année de `week` ;
  - `acquirePrice(s: GameState, company: string): number` : `max(SUB.min, round(Σ des 48 semaines passées de subsidiaryIncome × SUB.payback))` ;
  - `acquireLock(s: GameState, company: string): string | null` : « Il faut l’usine. », « Déjà ta filiale. », « Cette entreprise n’existe plus. », « Il manque X. » ;
  - `acquire(s: GameState, company: string): Result` : écriture `acq:<id>`, fans + `round(SUB.fans × unités sur 48 semaines)`, ajout à `subsidiaries`, entrée du journal ;
  - `isSubsidiary(s: GameState, company: string, week: number): boolean` : rachetée à cette semaine ou avant ;
  - dans `tick` : une écriture `filiales:<semaine>` = Σ `subsidiaryIncome`, si elle est supérieure à 0 ;
  - `rivalPressure` ignore les sorties `r` d'une filiale parues après son rachat ;
  - `companyShares` additionne les unités des filiales (sorties d'après le rachat) à `toi`.

- [ ] **Step 1: Failing tests**, with exact values from the constants :

```ts
it('prix de rachat : au moins 20 M€, sinon 6 ans de revenu', () => { expect(acquirePrice(s, 'ibn')).toBeGreaterThanOrEqual(2_000_000_000); });
it('rachat : débit, filiale, fans ; pas deux fois ; pas sans argent ; pas avant l’usine', () => { … });
it('une filiale rapporte chaque semaine et ne fait plus concurrence', () => { /* écriture filiales:<w> > 0 ; rivalPressure sans ses sorties */ });
it('une filiale fermée ne rapporte plus', () => { /* atarix rachetée en 1990, en 1997 : subsidiaryIncome = 0 */ });
it('parts de marché : les filiales comptent pour toi', () => { … });
it('sauvegarde v10 → v11 : subsidiaries vide', () => { … });
it('sauvegarde : filiale inconnue, en double, semaine future ou prix négatif refusés', () => { … });
```

- [ ] **Step 2: Run** `npx vitest run tests/game.test.ts -t "lot 16 : filiales"`. Expected : FAIL.
- [ ] **Step 3: Implement.** Starting `SUB.margin` : 2 000 (20 € per unit). `payback` : 6. `fans` : 0.02.
- [ ] **Step 4: Run** `npm test && npx tsc -b`. Expected : PASS, version assertions now 11.
- [ ] **Step 5: Commit** `feat(filiales): rachat de concurrents, revenu hebdomadaire, sauvegarde v11`.

### Task 3: Interface (Marché, Statistiques, scène)

**Files:**
- Modify : `src/ui/game/Office.tsx`
  - Marché tab : « Concurrents » section with a buy button per active company, and a confirmation ;
  - Statistiques tab : « Filiales » list ;
  - Entreprise tab : Campus, if not automatic.
- Modify : `src/ui/game/Dialogs.tsx` only if the existing confirmation dialog is used.

**Interfaces:**
- Consumes : `acquirePrice`, `acquireLock`, `acquire`, `subsidiaryIncome`, `isSubsidiary` (Task 2).

- [ ] **Step 1: Marché.**
  - Under « Parts du marché », add a « Concurrents » section, one row per active company : name, share, `« Racheter · X € »`.
  - The button is disabled when `acquireLock` is not null, with the lock text next to it.
  - Confirmation : « Racheter Nom pour X € ? Elle te reversera environ Y € par semaine. ». Y = average `subsidiaryIncome` over the last 12 weeks.
  - An acquired company shows « Ta filiale depuis AAAA ».
- [ ] **Step 2: Statistiques.** « Filiales » section : name, purchase date, income over the last 12 weeks, or « Fermée en AAAA ».
- [ ] **Step 3: Browser check** (Playwright, at 1280 and 375 px).
  - Saves generated by Node : `$SP/l16/usine-riche.json`, factory with enough cash ; and `$SP/l16/campus16.json`, campus with 16 employees.
  - Expected :
    - buying from the Marché tab with confirmation, then « Ta filiale » ;
    - the « Filiales » line after one week ;
    - Campus in 2D and 3D with 17 desks ;
    - no overflow, 0 console errors.
- [ ] **Step 4: Commit** `feat(interface): rachat depuis le Marché, filiales dans les statistiques`.

### Task 4: Équilibrage au robot

**Files:**
- Modify : `src/content/hardware.ts` (Campus price, fans, rent), `src/content/rivals.ts` (`SUB.margin`, `payback`, `fans`)
- Scratchpad : robot `zz-bal16.test.ts`, copied temporarily into `tests/` then deleted.

- [ ] **Step 1: Teach the robot.**
  - Move to the Campus as soon as possible, keeping cash ≥ 20 weeks of costs.
  - Hire up to the number of seats.
  - Buy the cheapest company whose price ≤ cash / 2.
  - Log per row : location, subsidiaries, `filiales` income over 48 weeks, cash.
- [ ] **Step 2: Measure** 50 years, compared with 0.24 (`$SP/bal14-s1.txt`, same economy as 0.24).
- [ ] **Step 3: Adjust** only the Campus price, fans and rent, and `SUB.margin`, `payback` and `fans`, until the Global Constraints targets are met. Ledger each run.
- [ ] **Step 4: Run** `npm test`. Remove the temporary robot copy from `tests/` before the commit.
- [ ] **Step 5: Commit** `balance(campus, filiales): réglage au robot`.

### Task 5: Documentation et version 0.25.0

- [ ] Version 0.25.0 in `package.json`, `package-lock.json` (2 lines), `src-tauri/Cargo.toml`, `src-tauri/Cargo.lock`.
- [ ] `CHANGELOG.md` `## [0.25.0]`, README (places table, Marché paragraph), roadmap (« Lot 16 … (fait, 0.25) » with the robot table), spec « Résultat ».
- [ ] Run `node scripts/check-version.mjs && npm test && npx tsc -b && npm run build && cargo test --manifest-path src-tauri/Cargo.toml`, then the personal data check. Commit `docs: lot 16 campus et filiales, version 0.25.0` and push.
