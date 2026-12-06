# Lot 11 « Générations » Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Successeur prérempli, soldes −20/−40 %, retrait manuel et cannibalisation dans une gamme.

**Architecture:** Deux champs produit (`discount`, `prev`), sauvegarde v9. Moteur pur dans `src/game/engine.ts` : nouvelles commandes `discountProduct`, `retireProduct`, `startProduct(…, prev?)`, aides `successorName`, `prefillHardware`, `prefillStyle`, `cannibalizedBy`, `salePrice`. L'interface (`Office.tsx` Stats et cartes, `Dialogs.tsx`, `GameApp.tsx`) appelle ces fonctions.

**Tech Stack:** TypeScript, React 19, Vitest, Playwright (vérif navigateur).

**Spec:** `docs/superpowers/specs/2026-12-06-lot11-generations-design.md`

## Global Constraints

- Les textes en jeu sont en français, dans le ton du jeu.
- `DISCOUNTS` va dans `src/content/hardware.ts`, à côté de `PRICES`. Valeurs :
  ```ts
  [{ pct: 0, demand: 1 }, { pct: 20, demand: 1.35 }, { pct: 40, demand: 1.8 }]
  ```
- `CANNIBAL = 0.6` va dans `src/content/rivals.ts`, à côté de `LINE`.
- `GAME_VERSION` passe de 8 à 9. La migration v8 → v9 met `discount: 0` et `prev: null`. Aucun autre chiffre ne change.
- Prix soldé en centimes entiers : `Math.round(unitPrice * (100 − discount) / 100)`. Le coût de fabrication ne change pas.
- Successeur : mêmes validations qu'un produit neuf (emplacements, architecture, nom, argent).
- Aucune donnée personnelle dans les fichiers commités. Avant chaque commit, lancer :
  ```bash
  git ls-files -z | xargs -0 grep -liE "<motif>"
  ```
  Le motif est celui noté dans HANDOFF.md, et la commande ne doit rien afficher.
- Version 0.20.0 dans ces fichiers :
  - `package.json` ;
  - `package-lock.json` (2 lignes) ;
  - `src-tauri/Cargo.toml` ;
  - `src-tauri/Cargo.lock`.

## Review Focus

1. **Produit hérité d'avant le lot 8** (3 pièces alors que l'architecture en a 6) pris comme prédécesseur. On attend que `prefillHardware` reparte des choix par défaut pour l'effort et pour les emplacements sans pièce valable, sans planter.
2. **Option d'esthétique cachée** (options 0.17) ou datée d'une année future sur le prédécesseur. On attend le choix par défaut pour cet axe seulement.
3. **Successeur d'un successeur** (« CALC II » → « CALC III ») et nom déjà pris (« CALC II » existe déjà). On attend une incrémentation jusqu'à un nom libre, sans dépasser 32 caractères.
4. **Produit cannibalisé qui arrive en fin de courbe.** On attend le retrait normal, un seul rapport, et pas de rapport en double avec un retrait manuel.
5. **Solde ou retrait d'un produit pas en vente** (en développement, terminé), ou en lecture seule. On attend un refus explicite côté moteur et des boutons désactivés côté interface.

---

### Task 1: Contenu, état et sauvegarde v9

**Files:**
- Modify: `src/content/hardware.ts` (`GAME_VERSION`, `DISCOUNTS` après `PRICES` ~l.826)
- Modify: `src/content/rivals.ts` (`CANNIBAL` après `LINE` ~l.100)
- Modify: `src/game/engine.ts` (interface `Product` ~l.79, `startProduct` ~l.739)
- Modify: `src/game/save.ts` (`migrate` ~l.97, doc de version ~l.65, validation produit ~l.204, liste des versions ~l.295)
- Test: `tests/game.test.ts` (nouveau `describe('lot 11 : générations')` en fin de fichier ; assertions `toBe(8)` → `toBe(9)` l.564, 767, 913, 935, 1139, 1164)

**Interfaces:**
- Produces:
  - `Product.discount: 0 | 20 | 40` ;
  - `Product.prev: string | null` ;
  - `DISCOUNTS: readonly { pct: 0 | 20 | 40; demand: number }[]` ;
  - `CANNIBAL: number` ;
  - `GAME_VERSION === 9`.

- [ ] **Step 1: Write the failing tests**

```ts
describe('lot 11 : générations', () => {
  it('nouvelle partie en version 9 ; un produit neuf n’est ni soldé ni successeur', () => {
    const n = ok(startProduct(newGame(), 'pc', 'joueurs', 'Atlas'));
    expect(n.version).toBe(9);
    expect(n.products[0].discount).toBe(0);
    expect(n.products[0].prev).toBeNull();
  });
  it('relit une sauvegarde 0.19 (version 8) : discount 0, prev null, chiffres inchangés', () => {
    const b = buildPc(newGame(), 'Atlas');
    const w = ok(releaseProduct(b, devProduct(b)!.id, 'juste'));
    const old = structuredClone(w) as unknown as Record<string, unknown>;
    old.version = 8;
    old.products = w.products.map(({ discount: _d, prev: _p, ...rest }) => rest);
    const v = validateSave({ ...makeSave(w), version: 8, world: old });
    expect(v.ok).toBe(true);
    if (!v.ok) return;
    expect(v.save.world.version).toBe(9);
    expect(v.save.world.products[0]).toMatchObject({ discount: 0, prev: null, unitPrice: w.products[0].unitPrice });
    expect(v.save.world.cash).toBe(w.cash);
  });
  it('refuse un solde hors paliers ou un prédécesseur inconnu', () => {
    const b = buildPc(newGame(), 'Atlas');
    const w = ok(releaseProduct(b, devProduct(b)!.id, 'juste'));
    const bad = (patch: object) => validateSave(makeSave({ ...w, products: w.products.map((p) => ({ ...p, ...patch })) }));
    expect(bad({ discount: 30 }).ok).toBe(false);
    expect(bad({ prev: 'p999' }).ok).toBe(false);
    expect(bad({ discount: 40 }).ok).toBe(true);
  });
});
```

Also change the six `toBe(8)` version assertions to `toBe(9)`.

- [ ] **Step 2: Run the tests and check they fail**

Run: `npx vitest run tests/game.test.ts -t "lot 11|version|carrière vide|nom d’entreprise"`
Expected: FAIL. The version is still 8 and `discount` is undefined.

- [ ] **Step 3: Implement**

In `startProduct`, add `discount: 0, prev: null`. Then extend `migrate` and `checkWorld`:

```ts
if (w.version === 8) {
  w = {
    ...w,
    version: 9,
    products: Array.isArray(w.products)
      ? w.products.map((p) => (typeof p === 'object' && p ? { discount: 0, prev: null, ...p } : p))
      : w.products,
  };
}
```

```ts
oneOf(p.discount, 'Le solde', [0, 20, 40]);
if (p.prev !== null) str(p.prev, 'Le prédécesseur', 40);
```

After the line check, verify that each `prev` is the id of another product:

```ts
if (p.prev !== null && !ids.has(p.prev)) throw new E('Le prédécesseur d’un produit est inconnu');
```

Then:
- if `oneOf` compares strings only, use an inline check instead ;
- add `8` to the accepted versions ;
- add a doc line « Version 8 (0.19) : ni soldes, ni successeurs. ».

- [ ] **Step 4: Run the whole suite**

Run: `npx vitest run`
Expected: PASS (124 tests). Run `npx tsc --noEmit`: no error.

- [ ] **Step 5: Commit**

Commit message: `feat(lot11): état soldes/successeur et sauvegarde v9`.

---

### Task 2: Successeur (moteur)

**Files:**
- Modify: `src/game/engine.ts` (`startProduct` signature, new exports near `styleOptions`)
- Test: `tests/game.test.ts` (`describe('lot 11 : générations')`)

**Interfaces:**
- Consumes: `Product.prev` (Task 1).
- Produces:
  - `successorName(s: GameState, name: string): string` ;
  - `startProduct(s, arch, audience, rawName, line?, prev?: string): Result` ;
  - `prefillHardware(s: GameState, p: Product): { parts: string[]; effort: number[] }` ;
  - `prefillStyle(s: GameState, p: Product): Style`.

  When `p.prev` is null, `prefillHardware` and `prefillStyle` return exactly today's defaults:
  - parts: `partsAvailable(...).at(-1)`, effort `EFFORT.perSlot` ;
  - style: first shape, finish, colour and detail of `styleOptions`.

- [ ] **Step 1: Write the failing tests**

```ts
it('nom du successeur : romain, nombre, sans numéro, déjà pris', () => {
  const s = { ...newGame(), products: [{ name: 'CALC II' }] } as unknown as GameState;
  expect(successorName(s, 'CALC I')).toBe('CALC III'); // CALC II déjà pris
  expect(successorName(s, 'CALC XIX')).toBe('CALC XX');
  expect(successorName(s, 'CALC XX')).toBe('CALC XXI');
  expect(successorName(s, 'Box 2')).toBe('Box 3');
  expect(successorName(s, 'Dream')).toBe('Dream II');
  expect(successorName(s, 'A'.repeat(32)).length).toBeLessThanOrEqual(32);
});
it('successeur : même gamme, lien prev, refusé sur un produit non sorti ou une autre gamme', () => {
  const b = buildPc(newGame(), 'Atlas');
  const w = ok(releaseProduct(b, devProduct(b)!.id, 'juste'));
  const a = w.products[0];
  const n = ok(startProduct(w, 'pc', 'joueurs', 'Atlas II', 'Atlas', a.id));
  expect(n.products.at(-1)).toMatchObject({ prev: a.id, line: 'Atlas', status: 'conception' });
  expect(startProduct(w, 'pc', 'joueurs', 'X', undefined, a.id).ok).toBe(false); // nouvelle gamme
  const dev = ok(startProduct(newGame(), 'pc', 'joueurs', 'Proto'));
  expect(startProduct(dev, 'pc', 'joueurs', 'Proto II', 'Proto', dev.products[0].id).ok).toBe(false);
});
it('préremplissage : choix du prédécesseur gardés, options invalides remplacées', () => {
  // Build Atlas, release it, start Atlas II with prev, tick to needHardware and needStyle.
  // prefillHardware(succ) === { parts: a.parts, effort: a.effort }.
  // With a.parts[0] made unavailable (unknown id) and a.effort of length 3:
  //   slot 0 = default, effort = all EFFORT.perSlot.
  // prefillStyle with a.style.shape set to a hidden 0.17 shape: shape = default, finish and colour kept.
  // Calling chooseHardware/chooseStyle with the prefill succeeds.
});
```

Write the third test with real assertions, following those comments. The hidden-shape id comes from the lot 9 test « options 0.17 absentes » (~l.1348).

- [ ] **Step 2: Run the tests and check they fail**

Run: `npx vitest run tests/game.test.ts -t "lot 11"`
Expected: FAIL. `successorName` is not exported.

- [ ] **Step 3: Implement**

`successorName`:
- Roman numerals I to XXX use a table, so XX becomes XXI.
- A trailing number is incremented.
- Otherwise append `' II'`.
- Loop while the name exists (case-insensitive).
- If the result is longer than 32 characters, cut the base so that the base plus the suffix stays within 32.

`startProduct(…, prev?)`:
- `prev` must be a product with status `market` or `retired`.
- Its arch must equal `arch`.
- `line` must equal its line (case-insensitive), else fail with « Un successeur reste dans la gamme de son prédécesseur. ».
- Store `prev ?? null`.

`prefillHardware` and `prefillStyle` follow the Interfaces block. In `prefillStyle`, keep `detail` only if it is in `styleOptions(...).details`, else use the first detail.

- [ ] **Step 4: Run the whole suite**

Run: `npx vitest run && npx tsc --noEmit`
Expected: PASS.

- [ ] **Step 5: Commit**

Commit message: `feat(lot11): successeur prérempli (moteur)`.

---

### Task 3: Soldes, retrait, cannibalisation (moteur)

**Files:**
- Modify: `src/game/engine.ts`. Extract the end-of-life block of `tick` (~l.1004-1013) into `function retire(n, q)` ; change the sales line (~l.990) ; update `releaseProduct` (~l.818) ; add the new commands after `releaseProduct`.
- Test: `tests/game.test.ts`

**Interfaces:**
- Consumes: `DISCOUNTS`, `CANNIBAL`, `Product.discount` (Task 1).
- Produces:
  - `salePrice(p: Product): number` (centimes) ;
  - `cannibalizedBy(s: GameState, p: Product): Product | null` ;
  - `discountProduct(s: GameState, pid: string): Result` (0→20→40) ;
  - `retireProduct(s: GameState, pid: string): Result`.

- [ ] **Step 1: Write the failing tests**

```ts
it('soldes : 0 → 20 → 40 puis refus ; refusé hors vente', () => {
  // released product: discountProduct twice → discount 40 ; third call fails ;
  // product in development → fails ; retired product → fails.
});
it('soldes : prix réduit, coût inchangé, demande ×1,35', () => {
  // Two identical worlds w0 (discount 0) and w20 (discount 20), same week.
  // After tick, compare q.acc + units:
  //   ratio of units+acc ≈ 1.35 (toBeCloseTo, 2) ;
  //   history revenue / units === salePrice(p) === Math.round(unitPrice * 0.8) ;
  //   cost / units === unitCost.
});
it('retrait : statut retired, un rapport, plus de ventes', () => {
  // retireProduct → status 'retired', one inbox 'report' with ref p.id ;
  // ticks(…, 3) → history length unchanged ;
  // retireProduct again → fails.
});
it('cannibalisation : même gamme, note ≥, déjà sorti, effet unique', () => {
  // A (score 7) on market.
  // B same line, score 7, releaseWeek = week → cannibalizedBy(A) === B ; A's demand ×0.6 vs control.
  // B score 6 → null.
  // B other line → null.
  // B releaseWeek in the future → null.
  // Two Bs → still ×0.6.
  // B retired → null.
});
it('sortie d’un successeur : nouvelle pour chaque ancien modèle touché', () => {
  // releaseProduct(B) adds an inbox 'report' whose title names A and B.
});
```

Write each test with real assertions, following its comments. To set scores, patch the products as the lot 6 test does (~l.885).

- [ ] **Step 2: Run the tests and check they fail**

Run: `npx vitest run tests/game.test.ts -t "lot 11"`
Expected: FAIL. `discountProduct` is not exported.

- [ ] **Step 3: Implement**

`cannibalizedBy(s, p)` returns the first product `b` that meets all of these:
- `b.id !== p.id` ;
- `b.status === 'market'` ;
- same line, case-insensitive ;
- `b.releaseWeek > p.releaseWeek` ;
- `b.releaseWeek <= s.week` ;
- `(b.score ?? 0) >= (p.score ?? 0)`.

The sales line multiplies by `DISCOUNTS.find(d => d.pct === q.discount)!.demand * (cannibalizedBy(n, q) ? CANNIBAL : 1)`. Revenue uses `units * salePrice(q)`.

`retire(n, q)` keeps today's log and report text. Both `tick` and `retireProduct` call it.

`discountProduct` logs « « NOM » soldé à −20 %. ». `retireProduct` logs « « NOM » retiré du catalogue. » before calling `retire`.

In `releaseProduct`, for each `a` with `cannibalizedBy(n, a)?.id === p.id`, call:

```ts
inbox(n, 'report', a.id, `${a.name} vend moins`, [`Depuis la sortie de « ${p.name} ».`, 'Tu peux le solder ou le retirer.'])
```

- [ ] **Step 4: Run the whole suite**

Run: `npx vitest run && npx tsc --noEmit`
Expected: PASS.

- [ ] **Step 5: Commit**

Commit message: `feat(lot11): soldes, retrait et cannibalisation (moteur)`.

---

### Task 4: Interface

**Files:**
- Modify: `src/ui/game/Dialogs.tsx`:
  - `NewProductDialog` (~l.194) takes `preset?: { arch: ArchId; audience: AudienceId; name: string; line: string; prev: string }` and `onStart(…, line?, prev?)` ;
  - `HardwareDialog` (~l.362) and `StyleDialog` (~l.488) initialise their state with `prefillHardware` and `prefillStyle`.
- Modify: `src/ui/game/Office.tsx`:
  - `Stats` (~l.188): buttons, struck-through sale price, « Remplacé par » label, `ConfirmDialog` for retirement ;
  - `ProductCards` (~l.123): « −20 % » tag ;
  - `Office` takes the prop `onSuccessor(pid: string): void`.
- Modify: `src/ui/game/GameApp.tsx` (~l.460, ~l.570): `successor` state, `preset` for `NewProductDialog`, `onStart` passes `prev`.
- Modify: `src/ui/game/game.css` (`.g-tag`, `.g-actions` if not present ; reuse existing tokens).
- Test: browser check (Playwright script in the scratchpad, not committed).

**Interfaces:**
- Consumes: `successorName`, `prefillHardware`, `prefillStyle`, `discountProduct`, `retireProduct`, `salePrice`, `cannibalizedBy`, `startProduct(…, prev)`.

- [ ] **Step 1: Wire the dialogs**

The preset opens the dialog on the predecessor's arch, audience, line and name (`successorName`), and `onStart` forwards `prev`. Hardware and Style use the prefill functions.

Run: `npx tsc --noEmit && npx vitest run`
Expected: PASS. Without a predecessor, behaviour is the same as before.

- [ ] **Step 2: Add the Stats product-card actions**

| Button | Shown on | Calls | Disabled when |
| --- | --- | --- | --- |
| « Successeur » | market and retired products | `onSuccessor(p.id)` | `readOnly` or project slots full (same rule as « Nouveau produit ») |
| « Solder −20 % », then « Solder −40 % » | market products with `discount < 40` | `discountProduct` | `readOnly` |
| « Retirer » | market products | opens `ConfirmDialog` | `readOnly` |

The `ConfirmDialog` for « Retirer » uses:
- `destructive` ;
- title `Retirer « NOM » ?` ;
- text « Les ventes s’arrêtent tout de suite. Le produit ne revient pas en vente. » ;
- confirm label `Retirer « NOM »`.

The price line shows `<s>{eur(unitPrice)}</s> {eur(salePrice(p))}` when the product is discounted. A `g-tag` « Remplacé par « B » » appears when `cannibalizedBy` returns a product.

In `GameApp`, `onSuccessor` closes Office, sets the preset and opens `'new'`.

- [ ] **Step 3: Add the product-card tag**

`ProductCards` shows `<span className="g-tag">−{p.discount} %</span>` when `p.discount > 0`.

- [ ] **Step 4: Check in the browser**

Run `npm run build && npx vite preview --port 8080`. Then use a Playwright script in the scratchpad, with a generated save that has 1 product on the market and 1 retired product, at 1280 and 375 px:
- open Stats, apply −20 % then −40 %, check the struck-through price and the card tag ;
- click « Retirer », confirm, and check « terminé » ;
- click « Successeur » and check that the dialog is prefilled (name « … II », line selected) ;
- check there is no horizontal page overflow at 375 px.

Expected: screenshots read and checked, no console error.

- [ ] **Step 5: Commit**

Commit message: `feat(lot11): interface successeur, soldes et retrait`.

---

### Task 5: Équilibrage, docs, version 0.20.0

**Files:**
- Modify: `src/content/rivals.ts` (`CANNIBAL`, only if the robot requires it)
- Modify:
  - `README.md` ;
  - `CHANGELOG.md` (`## [0.20.0]` section) ;
  - `docs/feuille-de-route.md` (Lot 11 section) ;
  - spec (`## Résultat` section) ;
  - version files (see Global Constraints).
- Test: robot `zz-bal8.test.ts` from the scratchpad, copied into `tests/` for the run, then removed.

- [ ] **Step 1: Run the robot, before and after**

Run the robot with the same options as for 0.19, on both commits:
- `c379fd2`, through `git worktree` or `git stash` ;
- HEAD.

Note the treasury in 2000 for each run.

Expected: HEAD ≥ 90 % of the reference. Otherwise, raise `CANNIBAL` to 0.75, run again, and record a ruling in the ledger.

- [ ] **Step 2: Write the docs and bump the version**

| File | What to write |
| --- | --- |
| README | « Générations » paragraph: successeur, soldes, retrait, cannibalisation |
| CHANGELOG | user-facing points |
| Spec Résultat | values kept, robot measurement, test count |

Then bump the version to 0.20.0.

Run: `npx vitest run && npx tsc --noEmit && npm run build`
Expected: PASS. Then remove the temporary robot file from `tests/`.

- [ ] **Step 3: Commit and push**

Commit message: `chore(lot11): équilibrage, docs, version 0.20.0`. Before the commit, run the privacy check (it must print nothing). Then run `git push -u origin claude/relaxed-carson-b6ogyz`.
