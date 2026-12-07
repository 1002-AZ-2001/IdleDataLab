# Lot 12 « Événements du marché » Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Événements historiques et petits aléas (pénuries, krachs, booms), défauts de produits avec choix « Rappeler » ou « Ignorer ».

**Architecture:** Contenu dans `src/content/events.ts` (calendrier historique, tirage, limites, défauts). État : `GameState.events` (événements actifs) et `GameState.lastEventYear` ; `Product.flaw` et `Product.flawWeek` ; sauvegarde v10. Moteur pur dans `src/game/engine.ts` : `drawEvents(year)`, mise à jour des événements au début de `tick`, multiplicateur de marché et surcoût de pénurie dans la ligne de ventes, défauts à la sortie, commandes `recallProduct` et `ignoreFlaw`. L'interface (`GameApp.tsx`, `Dialogs.tsx`, `Office.tsx`) lit ces fonctions.

**Tech Stack:** TypeScript, React 19, Vitest, Playwright (vérif navigateur).

**Spec:** `docs/superpowers/specs/2026-12-06-lot12-evenements-design.md`

## Global Constraints

- Les textes en jeu sont en français, dans le ton du jeu, sans nom de marque.
- Valeurs historiques (spec, tableau « Calendrier historique ») :

  | id | année | kind | target | value | weeks |
  | --- | --- | --- | --- | --- | --- |
  | `h1977` | 1977 | `market` | `pc` | 1.25 | 48 |
  | `h1983` | 1983 | `market` | `console` | 0.5 | 96 |
  | `h1988` | 1988 | `shortage` | `ram` | 1 | 48 |
  | `h1994` | 1994 | `news` | `all` | 0 | 0 |
  | `h2001` | 2001 | `market` | `all` | 0.9 | 48 |
  | `h2009` | 2009 | `market` | `all` | 0.9 | 48 |
  | `h2011` | 2011 | `shortage` | `storage` | 1 | 24 |

- Pénurie : `value` est le surcoût (1 = +100 %). Krach ou boom : `value` multiplie `a.market`.
- Tirage annuel : `EVENT_DRAW = { chance: 0.6, boom: { share: 0.4, value: 1.2, weeks: 24 }, slump: { share: 0.3, value: 0.85, weeks: 24 }, shortage: { share: 0.3, value: 0.4, minWeeks: 12, maxWeeks: 24 } }`.
- Limites : `EVENT_LIMITS = { marketFloor: 0.4, shortageCap: 1.5 }`.
- Défauts : `FLAW = { chance: [{ below: 5, p: 0.1 }, { below: 8, p: 0.05 }, { below: Infinity, p: 0.02 }], found: [4, 10], recallShare: 0.5, scandalChance: 0.5, scandalDelay: [4, 8], scandalFans: 0.15, scandalSales: 0.5 }`.
- Tous les tirages passent par `seeded(texte)`, avec ces textes exacts :
  - `event:<année>` ;
  - `event:<année>:type`, `event:<année>:target`, `event:<année>:weeks`, `event:<année>:name` ;
  - `flaw:<id>`, `flaw:<id>:w` ;
  - `scandal:<id>`, `scandal:<id>:w`.
- `GAME_VERSION` passe de 9 à 10. La migration v9 → v10 :
  - `events: []` ;
  - `lastEventYear` = année du calendrier de la partie (`startYear + floor(week / 48)`) ;
  - `flaw: 'none'`, `flawWeek: null` sur chaque produit.
  - Aucun autre chiffre ne change.
- Aucune donnée personnelle dans les fichiers commités. Avant chaque commit, lancer :
  ```bash
  git ls-files -z | xargs -0 grep -liE "<motif>"
  ```
  Le motif est celui noté dans HANDOFF.md, et la commande ne doit rien afficher.
- Version 0.21.0 dans ces fichiers :
  - `package.json` ;
  - `package-lock.json` (2 lignes) ;
  - `src-tauri/Cargo.toml` ;
  - `src-tauri/Cargo.lock`.

## Choix du constructeur pris dans ce plan

- **Année déjà tirée** : `lastEventYear` (dernière année tirée) remplace la liste des événements historiques joués. C'est équivalent et plus simple. La migration le met à l'année en cours, donc rien ne démarre au chargement.
- **Première année** : pas de petit événement l'année de départ de la partie (`startYear`), pour que le joueur apprenne le jeu au calme. Les événements historiques restent à leur date.
- **Notes décimales** : la note va de 1 à 10 avec une décimale. Les seuils de la spec (≤ 4, 5 à 7, ≥ 8) deviennent : note < 5, note < 8, sinon.
- **Scandale** : nouveau type de boîte de réception `scandal`, en fenêtre.

## Review Focus

1. **Partie v9 chargée en pleine année 1988.** On attend aucune pénurie active et des coûts inchangés : `lastEventYear` = 1988, donc rien ne démarre avant 1989.
2. **Produit retiré avant la découverte de son défaut.** On attend aucune fenêtre (`flaw` reste `hidden`, `flawWeek` = `null`). Pour un scandale après retrait : les fans baissent, sans erreur sur les ventes.
3. **Trésorerie insuffisante pour rappeler.** On attend un refus du moteur (« Pas assez d’argent pour rappeler. »), un bouton désactivé avec la raison écrite en clair, et « Ignorer » toujours possible.
4. **Cumul d'effets au plancher ou au plafond** : deux krachs sur la même architecture, deux pénuries sur la même famille. On attend un marché jamais sous ×0,4 et un surcoût jamais au-dessus de +150 %.
5. **Fenêtre de rappel fermée sans choix, ou ouverte en lecture seule.** On attend que `ack` refuse (« Choisis : rappeler ou ignorer. »), que la fenêtre revienne, et que les boutons soient désactivés en lecture seule.

---

### Task 1: Contenu, état et sauvegarde v10

**Files:**
- Create: `src/content/events.ts`
- Modify: `src/content/hardware.ts` (`GAME_VERSION`)
- Modify: `src/game/engine.ts` (`Product` ~l.81, `InboxItem` ~l.173, `GameState` ~l.191, `newGame` ~l.340, `startProduct`)
- Modify: `src/game/save.ts` (`migrate` après le bloc v8 ~l.101, validation produit et boîte de réception ~l.150, nouvelle validation `events` et `lastEventYear`, liste des versions ~l.305)
- Test: `tests/game.test.ts` (nouveau `describe('lot 12 : événements du marché')` en fin de fichier ; les 8 assertions `toBe(9)` deviennent `toBe(10)` : l.571, 774, 920, 942, 1146, 1171, 1385, 1398)

**Interfaces:**
- Produces, dans `src/content/events.ts` :
  ```ts
  export type EventKind = 'market' | 'shortage' | 'news';
  export type EventTarget = ArchId | SlotId | 'all';
  export interface HistoricEvent { id: string; year: number; kind: EventKind; target: EventTarget; value: number; weeks: number; title: string; fact: string }
  export const HISTORIC_EVENTS: HistoricEvent[];
  export const EVENT_DRAW, EVENT_LIMITS, FLAW; // valeurs : Global Constraints
  export const EVENT_NAMES: { boom: string[]; slump: string[]; shortage: string[] }; // 3 à 5 noms chacun
  ```
- Produces, dans `src/game/engine.ts` :
  ```ts
  export type FlawState = 'none' | 'hidden' | 'found' | 'recalled' | 'ignored' | 'scandal';
  export interface MarketEvent { id: string; kind: 'market' | 'shortage'; target: EventTarget; value: number; start: number; end: number; title: string }
  Product.flaw: FlawState; Product.flawWeek: number | null;
  GameState.events: MarketEvent[]; GameState.lastEventYear: number;
  InboxItem.kind: … | 'event' | 'recall' | 'scandal';
  ```
- `newGame()` : `events: []`, `lastEventYear: startYear - 1`. `startProduct` : `flaw: 'none'`, `flawWeek: null`.

- [ ] **Step 1: Write the failing tests**

```ts
describe('lot 12 : événements du marché', () => {
  it('nouvelle partie en version 10, sans événement ; un produit neuf n’a pas de défaut', () => {
    const n = ok(startProduct(newGame(), 'pc', 'joueurs', 'Atlas'));
    expect(n.version).toBe(10);
    expect(n.events).toEqual([]);
    expect(n.lastEventYear).toBe(n.startYear - 1);
    expect(n.products[0]).toMatchObject({ flaw: 'none', flawWeek: null });
  });

  it('relit une sauvegarde 0.20 (version 9) : aucun événement, année marquée tirée, chiffres inchangés', () => {
    const w = released();                 // même aide que le lot 11 : un PC sorti
    const at = { ...w, week: (1988 - 1970) * 48 + 10 };
    const old = JSON.parse(JSON.stringify(at)) as Record<string, unknown>;
    old.version = 9;
    delete old.events; delete old.lastEventYear;
    old.products = (old.products as Record<string, unknown>[]).map(({ flaw: _f, flawWeek: _w, ...rest }) => rest);
    const v = validateSave({ ...makeSave(at, 1), version: 9, world: old });
    expect(v.ok).toBe(true);
    if (!v.ok) return;
    expect(v.save.world).toMatchObject({ version: 10, events: [], lastEventYear: 1988, cash: w.cash });
    expect(v.save.world.products[0]).toMatchObject({ flaw: 'none', flawWeek: null, unitCost: w.products[0].unitCost });
  });

  it('refuse un événement de cible inconnue ou un défaut invalide', () => {
    const w = released();
    const bad1 = { ...w, events: [{ id: 'x', kind: 'market', target: 'grille-pain', value: 0.5, start: 0, end: 10, title: 'x' }] };
    expect(validateSave(makeSave(bad1, 1)).ok).toBe(false);
    const bad2 = { ...w, products: w.products.map((p) => ({ ...p, flaw: 'cassé' })) };
    expect(validateSave(makeSave(bad2, 1)).ok).toBe(false);
  });

  it('calendrier historique : 7 événements, années et valeurs de la spec', () => {
    expect(HISTORIC_EVENTS.map((e) => [e.year, e.kind, e.target, e.value, e.weeks])).toEqual([
      [1977, 'market', 'pc', 1.25, 48], [1983, 'market', 'console', 0.5, 96], [1988, 'shortage', 'ram', 1, 48],
      [1994, 'news', 'all', 0, 0], [2001, 'market', 'all', 0.9, 48], [2009, 'market', 'all', 0.9, 48], [2011, 'shortage', 'storage', 1, 24],
    ]);
  });
});
```

Déplacer l'aide `released` du `describe('lot 11 …')` au niveau du fichier, pour la partager.

- [ ] **Step 2: Run to verify they fail**

Run: `npx vitest run tests/game.test.ts -t "lot 12"`
Expected: FAIL (`HISTORIC_EVENTS` introuvable, `version` vaut 9).

- [ ] **Step 3: Implement**

- `src/content/events.ts` : types, `HISTORIC_EVENTS` (titres et faits réels de la spec, une phrase chacun, sans marque), `EVENT_DRAW`, `EVENT_LIMITS`, `FLAW`, `EVENT_NAMES`.
- `GAME_VERSION = 10`. Les champs et `newGame` comme dans Interfaces.
- `migrate` : bloc `if (w.version === 9)` selon Global Constraints.
- `checkWorld` :
  - `events` : liste ; `kind` ∈ {market, shortage} ; `target` ∈ ids d'architecture ∪ ids de `SLOT_DEFS` ∪ {all} ; `value` nombre fini ≥ 0 ; `start` et `end` entiers, `end > start` ; `title` texte ≤ 80 ;
  - `lastEventYear` entier 1899–2100 ;
  - produit : `flaw` ∈ `FlawState` ; `flawWeek` `null` ou entier ≥ 0 ;
  - types de boîte de réception : ajouter `event`, `recall`, `scandal`.
- Liste des versions acceptées : ajouter 9.
- Les 8 `toBe(9)` → `toBe(10)`.

- [ ] **Step 4: Run to verify they pass**

Run: `npx vitest run`
Expected: PASS, tous les tests (132 + 4).

- [ ] **Step 5: Commit**

```bash
git add src/content/events.ts src/content/hardware.ts src/game/engine.ts src/game/save.ts tests/game.test.ts
git commit -m "feat(lot12): contenu des événements, état et sauvegarde v10"
```

---

### Task 2: Moteur des événements (tirage, durée, pénurie, krach et boom)

**Files:**
- Modify: `src/game/engine.ts` (nouvelles fonctions près de `drawRivals` ~l.1442 ; fin de `tick` après `n.week += 1` ~l.1118 ; ligne de ventes ~l.1093-1096)
- Test: `tests/game.test.ts` (même `describe`)

**Interfaces:**
- Consumes: Task 1 (types, contenu, état).
- Produces:
  ```ts
  export interface EventDraft { id: string; kind: EventKind; target: EventTarget; value: number; weeks: number; title: string; lines: string[] }
  export function drawEvents(year: number, startYear?: number): EventDraft[];   // 0 ou 1 événement, pur et déterministe
  export function activeEvents(s: GameState): MarketEvent[];                  // start ≤ week < end
  export function marketMult(s: GameState, arch: ArchId): number;            // produit des effets « market » visant arch ou all, plancher 0,4
  export function shortageOf(s: GameState, slot: SlotId): number;           // somme des surcoûts de la famille, plafond 1,5
  export function shortageFactor(s: GameState, p: Product): number;         // 1 + Σ shortageOf(slot) × part du slot dans le coût des composants ; 1 pour un OS ou sans pièces
  export function eventEffect(e: MarketEvent): string;                      // « Consoles : ventes −50 % », « Mémoire : +100 % », « Tous les marchés : ventes −10 % »
  ```
- Règles de `drawEvents(year, startYear = START_YEAR)` :
  - année d'un `HISTORIC_EVENTS` → cet événement seul (`lines` = [effet, fait]) ;
  - sinon, si `year === startYear` ou `seeded('event:'+year) ≥ 0.6` → `[]` ;
  - sinon type selon `seeded('event:'+year+':type')` et les parts 0,4 / 0,3 / 0,3 ;
  - cible : architectures `ARCHS` avec `year ≤ année` pour boom et ralentissement ; familles `SLOT_DEFS` avec au moins un composant de `year ≤ année` pour la mini-pénurie ;
  - durée de la mini-pénurie : 12 + floor(seeded(`…:weeks`) × 13).
- Dans `tick`, après `n.week += 1` (comme `drawRivals`), pour que les ventes de la nouvelle semaine voient l'événement :
  - retirer de `n.events` ceux dont `end ≤ n.week` ;
  - si `calYear(n) > n.lastEventYear` : `drawEvents(calYear(n), n.startYear)` ; chaque brouillon `market` ou `shortage` devient un `MarketEvent` (`start = n.week`, `end = n.week + weeks`) ; chaque brouillon donne une nouvelle `inbox(n, 'event', e.id, e.title, e.lines)` ; garder les 5 nouvelles `event` les plus récentes ; journal ; `lastEventYear = calYear(n)`.
- Ligne de ventes : `a.market` × `marketMult(n, q.arch)` ; `const cost = units * Math.round(q.unitCost * shortageFactor(n, q))`.
- `nextAction` ignore aussi `kind === 'event'`.

- [ ] **Step 1: Write the failing tests**

```ts
const atYear = (s: GameState, y: number) => ({ ...s, week: (y - s.startYear) * WEEKS_PER_YEAR - 1, lastEventYear: y - 1 });

it('événement historique : démarre à son année, nouvelle en bandeau, s’arrête après sa durée', () => {
  const n = ok(tick(atYear(newGame(), 1983)));       // dernière semaine de 1982, puis 1983
  const e = n.events.find((x) => x.target === 'console')!;
  expect(e).toMatchObject({ kind: 'market', value: 0.5 });
  expect(e.end - e.start).toBe(96);
  expect(n.inbox.some((i) => i.kind === 'event')).toBe(true);
  expect(nextAction(n).kind).not.toBe('inbox');
  const later = ok(tick({ ...n, week: e.end, weeks: [] }));
  expect(later.events.some((x) => x.id === e.id)).toBe(false);
});

it('tirage stable, aucun petit événement l’année d’un historique ni la première année', () => {
  expect(drawEvents(1990)).toEqual(drawEvents(1990));
  expect(drawEvents(1988)).toHaveLength(1);
  expect(drawEvents(1988)[0]).toMatchObject({ kind: 'shortage', target: 'ram', value: 1 });
  expect(drawEvents(1970, 1970)).toEqual([]);
  const many = Array.from({ length: 30 }, (_, i) => drawEvents(1972 + i)).flat().filter((e) => !e.id.startsWith('h'));
  expect(many.length).toBeGreaterThan(5);
  for (const e of many) expect(['market', 'shortage']).toContain(e.kind);
});

it('cumul : marché jamais sous ×0,4, surcoût jamais au-dessus de +150 %', () => {
  const ev = (kind: 'market' | 'shortage', target: string, value: number) => ({ id: `${kind}${target}${value}`, kind, target, value, start: 0, end: 99, title: 't' });
  const s = { ...newGame(), week: 5, events: [ev('market', 'console', 0.5), ev('market', 'all', 0.5), ev('shortage', 'ram', 1), ev('shortage', 'ram', 1)] } as GameState;
  expect(marketMult(s, 'console')).toBe(0.4);
  expect(marketMult(s, 'pc')).toBe(0.5);
  expect(shortageOf(s, 'ram')).toBe(1.5);
  expect(shortageOf(s, 'cpu')).toBe(0);
});

it('pénurie : coût des unités d’un produit déjà en vente, selon la part de la famille ; OS non touché', () => {
  const w = released();
  const p = w.products[0];
  const ramIdx = slotsOf(p.arch).findIndex((x) => x.id === 'ram');
  const costs = p.parts!.map((id, i) => partById(p.arch, i, id)!.cost);
  const share = costs[ramIdx] / costs.reduce((a, b) => a + b, 0);
  const s = { ...w, events: [{ id: 'r', kind: 'shortage', target: 'ram', value: 1, start: 0, end: 9999, title: 't' }] } as GameState;
  expect(shortageFactor(s, p)).toBeCloseTo(1 + share, 6);
  const n = ok(tick(s));
  const h = n.products[0].history.at(-1)!;
  expect(h.cost).toBe(h.units * Math.round(p.unitCost * (1 + share)));
  expect(shortageFactor(s, { ...p, arch: 'os', parts: null })).toBe(1);
});

it('krach : l’architecture ciblée vend environ moitié moins, les autres pas', () => {
  const w = released();                                // un PC en vente
  const crash = (target: string) => ({ ...w, events: [{ id: 'k', kind: 'market', target, value: 0.5, start: 0, end: 9999, title: 't' }] }) as GameState;
  const units = (s: GameState) => { for (let i = 0; i < 10; i++) s = ok(tick(s)); return productTotals(s.products[0]).units; };
  const base = units(w);
  expect(units(crash('pc')) / base).toBeGreaterThan(0.4);
  expect(units(crash('pc')) / base).toBeLessThan(0.6);
  expect(units(crash('console'))).toBe(base);
});
```

Si `released()` ne donne pas assez d'unités en 10 semaines pour le dernier test, augmenter les fans de l'état de départ et noter la valeur.

- [ ] **Step 2: Run to verify they fail**

Run: `npx vitest run tests/game.test.ts -t "lot 12"`
Expected: FAIL (`drawEvents` et les autres fonctions introuvables).

- [ ] **Step 3: Implement the functions and the `tick` changes described in Interfaces**

`shortageFactor` : la part d'un emplacement = `partById(arch, i, id).cost` divisé par la somme des coûts des pièces. Forme et finition sont exclues.

- [ ] **Step 4: Run all tests**

Run: `npx vitest run`
Expected: PASS. Un test existant peut figer un chiffre de vente touché par un événement (partie avancée au-delà de 1970). Dans ce cas, vérifier que l'écart vient bien d'un événement. Ensuite, mettre à jour la valeur et noter une `Ruling:` au registre.

- [ ] **Step 5: Commit**

```bash
git add src/game/engine.ts tests/game.test.ts
git commit -m "feat(lot12): événements historiques et tirés, krachs, booms et pénuries"
```

---

### Task 3: Défauts, rappel et scandale (moteur)

**Files:**
- Modify: `src/game/engine.ts` (`releaseProduct` ~l.876, `tick` boucle de ventes, `ack` ~l.955, nouvelles commandes après `retireProduct`)
- Test: `tests/game.test.ts`

**Interfaces:**
- Consumes: Task 1 (`FLAW`, `flaw`, `flawWeek`, types `recall` et `scandal`).
- Produces:
  ```ts
  export function flawChance(score: number): number;          // 0,1 / 0,05 / 0,02
  export function recallCost(p: Product): number;             // Math.round(unités vendues × unitCost × 0,5)
  export function recallProduct(s: GameState, pid: string): Result;
  export function ignoreFlaw(s: GameState, pid: string): Result;
  ```
- `releaseProduct` : si `seeded('flaw:'+id) < flawChance(score)` → `flaw = 'hidden'`, `flawWeek = releaseWeek + 4 + floor(seeded('flaw:'+id+':w') × 7)`.
- `tick`, pour chaque produit avec `flawWeek !== null && flawWeek ≤ n.week` :
  - `hidden` et en vente → `found`, `flawWeek = null`, `inbox(n, 'recall', id, 'Défaut sur « NOM »', [lignes : le défaut, coût du rappel])` ;
  - `hidden` et plus en vente → `flawWeek = null` (reste caché) ;
  - `ignored` → `scandal`, `flawWeek = null`, fans −15 % (arrondi), `inbox(n, 'scandal', id, 'Scandale : « NOM »', …)`, journal.
- Ventes : multiplier par `FLAW.scandalSales` si `flaw === 'scandal'`.
- `recallProduct` :
  - refuse si `flaw !== 'found'` (« Aucun défaut à traiter sur ce produit. ») ;
  - refuse si `cash < recallCost` (« Pas assez d’argent pour rappeler. ») ;
  - sinon `post(n, id+':rappel', −coût, 'charges', 'Rappel · NOM')`, `flaw = 'recalled'`, retire l'item `recall`, journal « Rappel de « NOM » ».
- `ignoreFlaw` : même premier refus ; `flaw = 'ignored'` ; si `seeded('scandal:'+id) < 0,5` alors `flawWeek = week + 4 + floor(seeded('scandal:'+id+':w') × 5)`, sinon `null` ; retire l'item ; journal.
- `ack` sur un item `recall` → `fail('Choisis : rappeler ou ignorer.')`.

- [ ] **Step 1: Write the failing tests**

```ts
const withFlaw = (score = 6) => {                 // produit en vente, défaut forcé, découverte la semaine suivante
  const w = released();
  const p = { ...w.products[0], score, flaw: 'hidden' as const, flawWeek: w.week };
  return { ...w, products: [p] };
};

it('probabilité de défaut selon la note', () => {
  expect([flawChance(4.9), flawChance(5), flawChance(7.9), flawChance(8)]).toEqual([0.1, 0.05, 0.05, 0.02]);
});

it('défaut découvert : fenêtre de rappel bloquante, ack refusé', () => {
  const n = ok(tick(withFlaw()));
  expect(n.products[0].flaw).toBe('found');
  const item = n.inbox.find((i) => i.kind === 'recall')!;
  expect(nextAction(n)).toMatchObject({ kind: 'inbox', item: { id: item.id } });
  expect(ack(n, item.id)).toEqual({ ok: false, error: 'Choisis : rappeler ou ignorer.' });
});

it('rappel : coût = unités × coût unitaire × 0,5, journal, produit toujours en vente', () => {
  const n = ok(tick(withFlaw()));
  const p = n.products[0];
  const cost = Math.round(productTotals(p).units * p.unitCost * 0.5);
  expect(recallCost(p)).toBe(cost);
  const r = ok(recallProduct(n, p.id));
  expect(r.cash).toBe(n.cash - cost);
  expect(r.products[0]).toMatchObject({ flaw: 'recalled', status: 'market' });
  expect(r.inbox.some((i) => i.kind === 'recall')).toBe(false);
  expect(r.journal.at(-1)!.text).toContain('Rappel');
});

it('rappel refusé faute d’argent ; ignorer reste possible', () => {
  const n = ok(tick(withFlaw()));
  const poor = { ...n, cash: 0 };   // le grand livre n'est pas vérifié par les commandes
  expect(recallProduct(poor, n.products[0].id)).toEqual({ ok: false, error: 'Pas assez d’argent pour rappeler.' });
  expect(ignoreFlaw(poor, n.products[0].id).ok).toBe(true);
});

it('ignorer : scandal programmé ou non selon le tirage ; au scandale fans −15 % et ventes ×0,5, même après retrait', () => {
  // Chercher deux ids de produit : un tiré en scandale, un non (boucle sur seeded('scandal:p'+i)).
  // Avec scandale : avancer jusqu'à flawWeek ; vérifier flaw 'scandal', fans = round(avant × 0,85), item 'scandal'.
  // Produit retiré avant flawWeek : le scandale éclate quand même, sans erreur.
  // Sans scandale : flawWeek null, aucun item 'scandal' après 20 semaines.
});

it('défaut d’un produit retiré avant la découverte : aucune fenêtre', () => {
  const w = withFlaw();
  const r = ok(retireProduct(w, w.products[0].id));
  const n = ok(tick({ ...r, inbox: [] }));
  expect(n.products[0]).toMatchObject({ flaw: 'hidden', flawWeek: null });
  expect(n.inbox.some((i) => i.kind === 'recall')).toBe(false);
});

it('à la sortie, le tirage du défaut est stable et la découverte tombe entre 4 et 10 semaines', () => {
  // Boucler sur des ids jusqu'à trouver un produit tiré en défaut (seeded('flaw:'+id) < flawChance(score)) ;
  // le sortir ; vérifier flaw 'hidden' et flawWeek - releaseWeek ∈ [4, 10].
});
```

Les deux tests décrits en commentaire s'écrivent avec la même aide que les autres : chercher l'id par une boucle sur `seeded`, puis forcer cet id sur le produit (`id` et `releaseWeek`).

- [ ] **Step 2: Run to verify they fail**

Run: `npx vitest run tests/game.test.ts -t "lot 12"`
Expected: FAIL (`flawChance`, `recallProduct`… introuvables).

- [ ] **Step 3: Implement as described in Interfaces**

- [ ] **Step 4: Run all tests**

Run: `npx vitest run`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/game/engine.ts tests/game.test.ts
git commit -m "feat(lot12): défauts, rappel ou scandale"
```

---

### Task 4: Interface

**Files:**
- Modify: `src/ui/game/GameApp.tsx` (bandeau ~l.410 ; `InboxDialog` ~l.562)
- Modify: `src/ui/game/Dialogs.tsx` (`InboxDialog` ~l.664 ; `HardwareDialog`, estimation ~l.399 et ~l.542, emplacements)
- Modify: `src/ui/game/Office.tsx` (`Market` ~l.935 ; fiche produit de `Stats` ~l.293)
- Modify: `src/ui/game/game.css` si besoin

**Interfaces:**
- Consumes: Task 2 (`activeEvents`, `eventEffect`, `shortageOf`, `shortageFactor`) ; Task 3 (`recallCost`, `recallProduct`, `ignoreFlaw`).

- [ ] **Step 1: Bandeau.** Le filtre des nouvelles non bloquantes ajoute `kind === 'event'`.

- [ ] **Step 2: Fenêtre de rappel et de scandale.**
- Nouvelles props de `InboxDialog` : `world: GameState`, `onRecall(): void`, `onIgnore(): void`.
- Kicker « Défaut » pour `recall` et « Scandale » pour `scandal`.
- Pour `recall`, le pied de fenêtre a deux boutons :
  - « Rappeler (−X €) », bouton principal. Il est désactivé en lecture seule, ou si `cash < recallCost`. Dans ce cas, la raison « Pas assez d’argent pour rappeler. » s'affiche en clair sous les boutons (pas seulement en infobulle) ;
  - « Ignorer ».
- Échap et la croix appellent `onAck`. Le moteur refuse, donc la fenêtre revient.
- `GameApp` branche `recallProduct` et `ignoreFlaw` via `session.run`.

- [ ] **Step 3: Onglet Marché.**
- Section « Conjoncture » en tête.
- Une ligne par `activeEvents(s)` : titre, `eventEffect(e)`, « N semaines restantes ».
- Vide : « Marché calme. »

- [ ] **Step 4: Fenêtre Composants.**
- Étiquette `g-tag g-tag-warn` « Pénurie +N % » sur chaque emplacement où `shortageOf > 0`.
- L'estimation du coût unitaire est multipliée par `shortageFactor(world, draft)`.

- [ ] **Step 5: Fiche produit (Statistiques).** Étiquette `g-tag` « Rappelé », ou `g-tag g-tag-warn` « Scandale : ventes −50 % ».

- [ ] **Step 6: Vérifications.**
- Run: `npx tsc --noEmit -p . && npx vitest run && npm run build`
- Expected: aucune erreur.
- Puis un script Playwright dans le dossier temporaire, à 1280 et 375 px, sur des sauvegardes fabriquées :
  - partie en 1983 : bandeau, puis Conjoncture « Consoles : ventes −50 % » ;
  - partie en 1988 pendant un nouveau produit PC : étiquette « Pénurie +100 % » sur Mémoire ;
  - produit avec `flaw: 'found'` et item `recall` : deux boutons ; avec `cash` faible, raison visible et « Rappeler » désactivé ; Échap → la fenêtre revient ;
  - pas de défilement horizontal de la page.
- Expected: tout est visible, sans débordement. Captures relues.

- [ ] **Step 7: Commit**

```bash
git add src/ui/game
git commit -m "feat(lot12): bandeau, conjoncture, pénurie et fenêtre de rappel"
```

---

### Task 5: Équilibrage, docs, version 0.21.0

**Files:**
- Modify: `src/content/events.ts` (valeurs, si le robot l'exige)
- Modify: `README.md`, `CHANGELOG.md`, `docs/feuille-de-route.md`
- Modify: `docs/superpowers/specs/2026-12-06-lot12-evenements-design.md` (section « Résultat »)
- Modify: `package.json`, `package-lock.json`, `src-tauri/Cargo.toml`, `src-tauri/Cargo.lock`

- [ ] **Step 1: Mesure de référence.** Dans un `git worktree` sur `336e34a` (0.20.0), lancer le robot du dossier temporaire (`zz-bal8.test.ts`, copie provisoire dans `tests/`). Relever la trésorerie en 2000 et en 2010 pour `noinv` et `prod`.
- Expected: environ 53,0 M€ en 2000 (`noinv`) ; noter la valeur de 2010.

- [ ] **Step 2: Robot sur HEAD.** Ajouter au robot le traitement de `recall` : `recallProduct`, sinon `ignoreFlaw`. Mesurer les mêmes valeurs.
- Expected: chaque valeur dans les 10 % de la référence.
- Sinon, régler dans cet ordre :
  - `EVENT_DRAW` (part des booms) ;
  - puis les valeurs des krachs.
- Noter les valeurs retenues dans le registre et dans la spec.
- La copie du robot ne doit pas rester dans `tests/`.

- [ ] **Step 3: Docs.**
- README : un paragraphe « Les événements du marché ».
- CHANGELOG : `[0.21.0]`.
- Feuille de route : « Lot 12 — Événements du marché (fait, 0.21) ».
- Spec : section « Résultat », avec les sources gardées.

- [ ] **Step 4: Version 0.21.0** dans les 4 fichiers. Puis :
- Run: `npx tsc --noEmit -p . && npx vitest run && npm run build && (cd src-tauri && cargo metadata --offline --format-version 1 >/dev/null)`
- Expected: tout passe. Le motif de confidentialité ne donne rien.

- [ ] **Step 5: Commit**

```bash
git add -A && git commit -m "chore(lot12): équilibrage, docs, version 0.21.0"
```
