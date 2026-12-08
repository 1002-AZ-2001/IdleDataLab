# Lot 14 — Plus de technologies de recherche : plan d'implémentation

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Donner un usage aux points de recherche de fin de partie : 19 technologies d'entreprise datées et une recherche fondamentale sans fin.

**Architecture:**
- Les technologies sont de nouvelles entrées de `UPGRADES`, avec un champ `year`.
- La recherche fondamentale est un `ResearchItem` d'identifiant `fond:N` (N = niveau suivant). Elle s'enregistre dans `researched` et s'additionne au bonus `dev` dans `bonus()`.
- Aucun changement de format de sauvegarde. Seule la validation s'adapte.

**Tech Stack:** TypeScript, React 19, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-08-lot14-technologies-design.md`

## Global Constraints

- `GAME_VERSION` reste 10 : pas de migration ; une sauvegarde 0.22 se charge telle quelle.
- Effets réutilisés : `dev`, `fab`, `sales`, `fans`, `rp`, `review` (aucun nouveau type).
- Recherche fondamentale :
  - `FUNDAMENTAL = { year: 1980, base: 600, growth: 1.15, step: 0.02 }` dans `src/content/hardware.ts` ;
  - coût du niveau N (N ≥ 1) : `Math.round(600 * 1.15 ** (N - 1) / 10) * 10` ;
  - effet : +0,02 de `dev` par niveau atteint.
- Les 19 technologies et leurs valeurs de départ sont celles du tableau de la spec (année, nom, effet, coût). Pas de nom de marque.
- Textes de verrouillage :
  - « Disponible en YYYY. » ;
  - prérequis : « Après « Nom ». » (texte existant).
- Version 0.23.0.
- Avant chaque commit : lancer le contrôle local de données personnelles décrit dans HANDOFF.md (jamais recopié dans le dépôt).

## Review Focus

1. Sauvegarde trafiquée avec `fond:0`, `fond:2` sans `fond:1`, `fond:1` en double, ou `fond:abc`. Attendu : refusée avec un message clair. → Tâche 2.
2. Partie de 1975 (avant l'année de la recherche fondamentale). Attendu : ligne verrouillée « Disponible en 1980. », achat refusé. → Tâche 1.
3. Achat de la recherche fondamentale avec un id périmé (`fond:1` alors que le niveau 1 est déjà acquis), par exemple si on clique deux fois. Attendu : refus, pas de double débit. → Tâche 1.
4. Sauvegarde 0.22 (sans aucune entrée `fond:`). Attendu : elle se charge, niveau 0, bonus inchangé. → Tâche 2.
5. Onglet Recherche à 375 px avec la ligne fondamentale. Attendu : pas de débordement horizontal, bouton accessible. → Tâche 3.

---

### Task 1: Contenu et moteur (technologies datées, recherche fondamentale)

**Files:**
- Modify: `src/content/hardware.ts` (`UpgradeDef.year?`, 19 entrées `UPGRADES`, `FUNDAMENTAL`)
- Modify: `src/game/engine.ts` (`researchItems`, `bonus`, `RESEARCH_IDS` inchangé)
- Test: `tests/game.test.ts` (nouveau describe `lot 14 : technologies`)

**Interfaces:**
- Produces:
  - `UpgradeDef.year?: number` (année du calendrier) ;
  - `FUNDAMENTAL: { year: number; base: number; growth: number; step: number }` ;
  - `fundamentalLevel(s: GameState): number` : nombre d'entrées `researched` qui commencent par `fond:` ;
  - `fundamentalCost(level: number): number` : coût du niveau `level` (≥ 1) ;
  - dans `researchItems(s)`, un item de plus : `{ id: 'fond:<niveau+1>', kind: 'upgrade', label: 'Recherche fondamentale (niveau <niveau+1>)', blurb: 'Chaque niveau : développement +2 %. Acquis : +<2×niveau> %.', cost: fundamentalCost(niveau+1), state: 'ready' | 'locked', lock: 'Disponible en 1980.' | null }`, placé en dernier ;
  - `bonus(s, 'dev')` inclut `FUNDAMENTAL.step * fundamentalLevel(s)`.

- [ ] **Step 1: Write the failing tests**

Helper local : `inYear = (s, y) => ({ ...s, week: (y - s.startYear) * WEEKS_PER_YEAR + 1, lastEventYear: y })` (`calYear` vaut alors `y`).

```ts
it('19 technologies datées, sans marque, avec des effets connus', () => {
  const dated = UPGRADES.filter((u) => u.year);
  expect(dated).toHaveLength(19);
  expect(dated.map((u) => u.year)).toEqual([...dated.map((u) => u.year)].sort((a, b) => a! - b!));
  expect(new Set(UPGRADES.map((u) => u.id)).size).toBe(UPGRADES.length);
  for (const u of dated) expect(['dev', 'fab', 'sales', 'fans', 'rp', 'review']).toContain(u.effect);
});

it('une technologie est verrouillée avant son année', () => {
  const vpc = UPGRADES.find((u) => u.label === 'Vente en ligne')!;
  const before = inYear(newGame(), 1994);
  const item = researchItems(before).find((x) => x.id === `up:${vpc.id}`)!;
  expect(item.state).toBe('locked');
  expect(item.lock).toBe('Disponible en 1995.');
  expect(research({ ...before, rp: 99_999 }, `up:${vpc.id}`).ok).toBe(false);
  const after = ok(research({ ...inYear(newGame(), 1995), rp: 99_999 }, `up:${vpc.id}`));
  expect(bonus(after, 'sales')).toBeCloseTo(0.15);
});

it('recherche fondamentale : coût croissant, bonus cumulé', () => {
  expect(fundamentalCost(1)).toBe(600);
  expect(fundamentalCost(2)).toBe(690);
  expect(fundamentalCost(10)).toBe(Math.round((600 * 1.15 ** 9) / 10) * 10);
  let s = { ...inYear(newGame(), 1980), rp: 10_000 };
  expect(researchItems(s).find((x) => x.id === 'fond:1')!.state).toBe('ready');
  s = ok(research(s, 'fond:1'));
  s = ok(research(s, 'fond:2'));
  expect(fundamentalLevel(s)).toBe(2);
  expect(s.rp).toBe(10_000 - 600 - 690);
  expect(bonus(s, 'dev')).toBeCloseTo(0.04);
  expect(researchItems(s).find((x) => x.id.startsWith('fond:'))!.id).toBe('fond:3');
});

it('recherche fondamentale verrouillée avant 1980 et sans double achat', () => {
  const early = { ...inYear(newGame(), 1975), rp: 10_000 };
  const it0 = researchItems(early).find((x) => x.id === 'fond:1')!;
  expect(it0.state).toBe('locked');
  expect(it0.lock).toBe('Disponible en 1980.');
  expect(research(early, 'fond:1').ok).toBe(false);
  const s = ok(research({ ...inYear(newGame(), 1980), rp: 10_000 }, 'fond:1'));
  const again = research(s, 'fond:1');
  expect(again.ok).toBe(false);
  expect(s.rp).toBe(10_000 - 600);
});
```

- [ ] **Step 2: Run to verify they fail**

Run: `npx vitest run tests/game.test.ts -t "lot 14"`
Expected: FAIL (`fundamentalCost` absent, 6 technologies seulement).

- [ ] **Step 3: Implement**
  - Add the 19 technologies of the spec table to `UPGRADES`, with `year`. The ids are short kebab-free words (e.g. `qualite`, `labo`, `cms`, `tele`, `jat`, `puces`, `distrib`, `web`, `enligne`, `forum`, `tests`, `soustraitance`, `nuage`, `reseaux`, `ota`, `profond`, `impression3d`, `ia`, `autonome`). Each blurb is one sentence with its effect, in the style of existing blurbs.
  - Values from the spec table:
    - `review` 0.25 ;
    - `rp` 0.1 / 0.15 ;
    - `fab` −0.1 / −0.05 ;
    - `sales` 0.1 / 0.15 ;
    - `fans` 0.15 / 0.2 ;
    - `dev` 0.1 / 0.15.
  - `researchItems` :
    - lock of an upgrade : year first (`calYear(s) < u.year`), then prerequisite ;
    - dated upgrades are listed by year, after the 6 existing ones ;
    - the fundamental item is last.

- [ ] **Step 4: Run**

Run: `npm test`
Expected: PASS (all).

- [ ] **Step 5: Commit**

```bash
git add src/content/hardware.ts src/game/engine.ts tests/game.test.ts
git commit -m "feat(recherche): technologies d'entreprise datées et recherche fondamentale"
```

### Task 2: Validation des sauvegardes

**Files:**
- Modify: `src/game/save.ts:129-130`
- Test: `tests/game.test.ts`

**Interfaces:**
- Consumes: `RESEARCH_IDS` (it now contains the 19 new `up:` ids automatically), and the `fond:N` format of Task 1.

- [ ] **Step 1: Write the failing tests**

```ts
it('sauvegarde : niveaux de recherche fondamentale consécutifs', () => {
  const s = newGame();
  const withR = (r: string[]) => { const a = JSON.parse(JSON.stringify(makeSave(s, 1))); a.world.researched = r; return validateSave(a); };
  expect(withR(['fond:1', 'fond:2', 'up:web']).ok).toBe(true);
  expect(withR(['fond:0']).ok).toBe(false);
  expect(withR(['fond:2']).ok).toBe(false);
  expect(withR(['fond:1', 'fond:1']).ok).toBe(false);
  expect(withR(['fond:abc']).ok).toBe(false);
  expect(withR([]).ok).toBe(true);
});
```

(`up:web` must exist after Task 1. Otherwise use the real id chosen for « Site web de l'entreprise ».)

- [ ] **Step 2: Run to verify it fails**

Run: `npx vitest run tests/game.test.ts -t "fondamentale consécutifs"`
Expected: FAIL (`fond:1` refused as an unknown research).

- [ ] **Step 3: Implement.** Accept `x` if it is in `RESEARCH_IDS` or matches `/^fond:[1-9]\d*$/`. After `unique`, check that the `fond:` levels are exactly 1..N. Error message : « Les niveaux de recherche fondamentale doivent se suivre. »

- [ ] **Step 4: Run** `npm test`. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/game/save.ts tests/game.test.ts
git commit -m "feat(sauvegarde): valider les niveaux de recherche fondamentale"
```

### Task 3: Onglet Recherche

**Files:**
- Modify: `src/ui/game/Office.tsx` (`Research`, `ResearchRow` if needed)

**Interfaces:**
- Consumes: the items of Task 1 (dated upgrades already sorted, fundamental item last).

- [ ] **Step 1: Display.**
  - The « Améliorations » family stays.
  - A dated upgrade shows its year in its blurb : `<année> · <phrase>`, via the engine (`blurb`) or the row, at the implementer's choice.
  - The fundamental row uses the same `ResearchRow`, so the label shows the level and the button shows the cost.
  - The « À rechercher » count keeps counting the fundamental line when it is `ready`. Ruling expected : it is the intended permanent sink.

- [ ] **Step 2: Check in the browser** (`npm run build && npx vite preview --port 8080`, Playwright script in the scratchpad). Load a save from 1995 with 5 000 points and open Bureau, then Recherche, then Améliorations, at 1280 and 375 px.

Expected :
- « Disponible en 1997. » on « Forum d'entraide en ligne » ;
- « Recherche fondamentale (niveau 1) » with « Rechercher · 600 pts » ;
- after the click, level 2 and the points debited ;
- no horizontal page scroll at 375 px (`document.documentElement.scrollWidth <= 375`).

- [ ] **Step 3: Commit**

```bash
git add src/ui/game/Office.tsx src/game/engine.ts
git commit -m "feat(interface): technologies datées et recherche fondamentale dans l'onglet Recherche"
```

### Task 4: Équilibrage au robot

**Files:**
- Modify (scratchpad only, never committed) : robot `zz-bal14.test.ts`, temporarily copied into `tests/` then deleted
- Modify if needed : the costs and values in `src/content/hardware.ts`

- [ ] **Step 1: Teach the robot.**
  - It already buys all `ready` research. Sort order : parts, then architectures and upgrades by cost, then `fond:` last.
  - Training stays disabled, as in the 0.22 measure.
  - Each row adds `rp`, `fond` level and `bonus dev`.

- [ ] **Step 2: Measure** 50 years against the 0.22 measure (`$SP/bal14.txt`).

Targets (spec) :
- rp stock in 2020 < 3 000 ;
- average notes 2010-2020 : +0.5 to +1.5 compared with 0.22, and ≤ 8 ;
- cash in 2000 and 2010 within ±25 %.

- [ ] **Step 3: Adjust** only `FUNDAMENTAL.growth`, `FUNDAMENTAL.step` or the costs and values of the 19 technologies, until the targets are met. Record each run in the ledger. If one target cannot be met without breaking another, record a ruling and favour the rp stock.

- [ ] **Step 4: Run** `npm test`. Expected : PASS. The temporary robot copy must be removed from `tests/` before the commit.

- [ ] **Step 5: Commit**

```bash
git add src/content/hardware.ts tests/game.test.ts
git commit -m "balance(recherche): coûts des technologies et de la recherche fondamentale"
```

### Task 5: Documentation et version 0.23.0

**Files:**
- Modify : `package.json`, `package-lock.json` (2 lines), `src-tauri/Cargo.toml`, `src-tauri/Cargo.lock` (package `idledatalab`)
- Modify : `CHANGELOG.md` (`## [0.23.0]`), `README.md` (paragraph on research), `docs/feuille-de-route.md` (« Lot 14 — … (fait, 0.23) » with the robot numbers), spec (« Résultat » section)

- [ ] **Step 1:** version 0.23.0 in the 4 files. Then `node scripts/check-version.mjs`. Expected : `0.23.0` once the CHANGELOG is written.
- [ ] **Step 2:** CHANGELOG, README, roadmap, spec « Résultat », with the measured numbers.
- [ ] **Step 3:** `npm test && npm run build && cargo test --manifest-path src-tauri/Cargo.toml`. Expected : all green. Then run the local personal-data check.
- [ ] **Step 4: Commit and push**

```bash
git add CHANGELOG.md README.md docs package.json package-lock.json src-tauri/Cargo.toml src-tauri/Cargo.lock
git commit -m "docs: lot 14 technologies de recherche, version 0.23.0"
git push
```
