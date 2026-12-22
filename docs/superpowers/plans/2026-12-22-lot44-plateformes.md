# Lot 44 — Plateformes et commissions : plan d'implémentation

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** trois plateformes (Jeu, Ordinateurs, Mobile) dont le joueur règle la commission (10, 20 ou 30 %) ; le catalogue qui en résulte rapporte de l'argent et aide à vendre ses appareils.

**Architecture:** valeurs dans `src/content/platforms.ts`, lectures pures dans `src/game/platforms.ts` (n'importe `engine.ts` que pour des types, donc pas de cycle), commande et avance hebdomadaire dans `src/game/engine.ts`. La base de clients se calcule depuis `Product.history` ; la sauvegarde v20 ne garde que l'ouverture, la commission et le catalogue.

**Tech Stack:** TypeScript 7, React 19, Vitest 5 (jsdom), CSS.

**Spec:** `docs/superpowers/specs/2026-12-22-lot44-plateformes-design.md`

## Global Constraints

- Argent en centimes ; `cash = START_CASH + somme du grand livre` ; identifiants d'écriture uniques.
- Moteur pur et déterministe : aucune mutation de l'état reçu, `Result` pour les commandes.
- Commissions permises : 10, 20, 30. À l'ouverture : 20 %, catalogue 0.
- Changement : une fois toutes les 48 semaines par plateforme ; le premier après l'ouverture est libre.
- Pas de commissions rétroactives pour les parties v1 à v19.
- Textes au tutoiement ; cibles tactiles et contrastes selon les jetons CSS existants.
- Version 0.52.0 (`package.json`, `package-lock.json`, `src-tauri/Cargo.toml`, `src-tauri/Cargo.lock`), `GAME_VERSION` 20.
- Avant chaque commit : la vérification locale des données personnelles (décrite dans le HANDOFF) ne sort rien.

## Review Focus

1. Produits comptés tous retirés depuis plus de 3 ans : base 0, commission 0, catalogue qui redescend vers 0 sans valeur négative ni `NaN` → test Task 1.
2. Vieille partie de 2015 avec des millions de mobiles vendus : ouverture à catalogue 0, aucune commission la première semaine → test Task 2.
3. Même semaine traitée deux fois, ou deux plateformes ouvertes : une seule écriture `plateformes:<semaine>` → test Task 2.
4. Double clic sur une commission : le second changement est refusé avec la date du prochain → test Task 2.
5. Sauvegarde modifiée à la main (commission 0, catalogue 500, plateforme manquante) : import refusé avec un message → test Task 3.

---

### Task 1: Valeurs et lectures pures

**Files:**
- Create: `src/content/platforms.ts`, `src/game/platforms.ts`
- Modify: `src/game/engine.ts` (champ `GameState.platforms`, `createGame`)
- Test: `tests/platforms.test.ts`

**Interfaces:**
- Produces, dans `src/content/platforms.ts` :
  - `type PlatformId = 'jeu' | 'ordinateurs' | 'mobile'` ; `type PlatformFee = 10 | 20 | 30` ; `const FEES: readonly PlatformFee[]`
  - `interface PlatformDef { id; label: string; year: number; base: ArchId[]; boosts: ArchId[]; half: number; need: string }` ; `const PLATFORMS: readonly PlatformDef[]` (tableau de la spec ; `half` 1 000 000, 1 000 000, 4 000 000 ; `need` = condition affichée quand elle est fermée)
  - `const PLATFORM = { weeks: 144, spend: 25_000, speed: 1 / 48, sales: 0.15, every: 48, openFee: 20, appeal: { 10: 1, 20: 0.8, 30: 0.5 } }`
- Produces, dans `src/game/engine.ts` : `interface PlatformState { openWeek: number | null; fee: PlatformFee; feeWeek: number | null; catalogue: number }` ; `GameState.platforms: Record<PlatformId, PlatformState>`
- Produces, dans `src/game/platforms.ts` :
  - `closedPlatforms(): Record<PlatformId, PlatformState>`
  - `platformDef(id: PlatformId): PlatformDef`
  - `platformBase(s: GameState, id: PlatformId, week?: number): number` — unités des 144 semaines finissant à `week` incluse (défaut : `s.week`)
  - `catalogueTarget(def: PlatformDef, base: number, fee: PlatformFee): number`
  - `nextCatalogue(catalogue: number, target: number): number` — 1/48 du chemin, arrondi à 0,001, borné à 0–100
  - `weeklyCommission(base: number, catalogue: number, fee: PlatformFee): number` — centimes entiers
  - `platformSales(s: GameState, arch: ArchId): number` — 0 à 0,15 ; 0 si la plateforme est fermée ou si aucun lien

- [ ] **Step 1: Write the failing tests** (`tests/platforms.test.ts`). Produits de test : copie d'un vrai produit avec `arch`, `releaseWeek` et `history` remplacés.
  - `base sur 3 ans` : ventes de 100 à `week - 144`, `week - 143` et `week` → `platformBase` = 200 ; un `pc` ne compte pas pour `ordinateurs`, un `os` oui.
  - `cible du catalogue` : base 1 000 000 sur `jeu` → 50, 40, 25 pour 10, 20, 30 % ; base 0 → 0.
  - `le catalogue fait 1/48 du chemin` : `nextCatalogue(0, 48)` = 1 ; `nextCatalogue(48, 0)` = 47 ; 2 000 pas vers 0 restent entre 0 et 100.
  - `commission de la semaine` : base 1 000 000, catalogue 50, 20 % → `Math.round(1_000_000 * 25_000 / 48 * 0.5 * 0.2)` ; base 0 → 0.
  - `aide aux ventes` : `jeu` ouverte, catalogue 100 → 0,15 pour `console`, 0 pour `pc` ; `ordinateurs` ouverte, catalogue 50 → 0,075 pour `pc` ; fermée → 0.
  - `partie neuve` : trois plateformes fermées, 20 %, catalogue 0.
  - `aucune commission ne gagne toujours` (critères 4 et 5 de la spec) : simulation hebdomadaire avec ces fonctions. Base qui monte de 0 à 2 M en 480 semaines, appareil à 2 000 € et marge de 40 % : commissions + ventes en plus de 10 % ou 20 % > 30 %. Base qui descend de 2 M à 0,67 M en 96 semaines, catalogue 53 : commissions à 30 % > 20 % > 10 %.
- [ ] **Step 2: Run** `npx vitest run tests/platforms.test.ts` — Expected: FAIL (modules absents).
- [ ] **Step 3: Implement** les deux fichiers, l'interface et `createGame`.
- [ ] **Step 4: Run** `npx vitest run tests/platforms.test.ts` — Expected: PASS.
- [ ] **Step 5: Commit** `feat(plateformes): valeurs, base de clients, catalogue et commission`. Les tests de sauvegarde échouent peut-être ici ; Task 3 les rétablit, et rien n'est poussé avant.

### Task 2: Semaine, commande et statistiques

**Files:**
- Modify: `src/game/engine.ts` (`tick`, `WEEKLY_ENTRY`, `ARCHIVE_LABEL`, `incomeSources`)
- Test: `tests/platforms.test.ts`, `tests/ledger.test.ts`

**Interfaces:**
- Consumes: toutes les fonctions de Task 1.
- Produces: `setPlatformFee(s: GameState, id: PlatformId, fee: PlatformFee): Result` ; `platformFeeLock(s: GameState, id: PlatformId): string | null` ; `incomeSources(...)` gagne `platforms: number`.

Ordre dans `tick` : la vente utilise le catalogue du début de semaine (facteur `1 + platformSales(n, q.arch)` dans `q.acc`, pas dans `fanBuyers`). Après les brevets, pour chaque plateforme : ouverture si l'année est atteinte et qu'un produit de la base est sorti ; commission avec le catalogue du début de semaine ; puis catalogue suivant. Une écriture `plateformes:<semaine>`, genre `vente`, libellé `Commissions`, seulement si le total est positif. À l'ouverture : journal et boîte de réception (genre `event`, une actualité qui n’arrête pas le temps), titre « Plateforme <nom> ouverte ».

- [ ] **Step 1: Write the failing tests** :
  - `ouvre avec l'année et un produit` : console sortie, 1983 → fermée après `tick` ; 1984 → ouverte à 20 %, catalogue qui a commencé à monter ; sans console en 1984 → fermée.
  - `vieille partie : pas de rattrapage` : 2015, 5 M de mobiles sur 3 ans → aucune écriture `plateformes:` la semaine d'ouverture, puis une écriture positive par semaine.
  - `une seule écriture, trésorerie juste` : deux plateformes ouvertes → une écriture `plateformes:<semaine>` égale à la somme des deux commissions ; `cash` = départ + somme du grand livre.
  - `le catalogue aide à vendre` : deux parties identiques, catalogue 0 et 100 → plus d'unités avec 100, `fanUnits` identiques.
  - `une fois par an` : premier changement accepté, second refusé avec `/Prochain changement/`, accepté 48 semaines après ; refus si la plateforme est fermée ou si la commission est déjà celle demandée.
  - `origine des recettes` : `incomeSources(s).platforms` = l'écriture, `products` inchangé.
  - Dans `tests/ledger.test.ts`, `archive les commissions` : après archivage, une écriture `archive:plateformes` libellée `Commissions (archives)`, somme inchangée.
- [ ] **Step 2: Run** `npx vitest run tests/platforms.test.ts tests/ledger.test.ts` — Expected: FAIL.
- [ ] **Step 3: Implement** dans `engine.ts`.
- [ ] **Step 4: Run** la même commande — Expected: PASS.
- [ ] **Step 5: Commit** `feat(plateformes): commissions hebdomadaires et réglage annuel`.

### Task 3: Sauvegarde v20

**Files:**
- Modify: `src/content/hardware.ts` (`GAME_VERSION = 20`), `src/game/save.ts`
- Test: `tests/platforms.test.ts`

**Interfaces:**
- Consumes: `closedPlatforms`, `PLATFORMS`, `FEES`.
- Produces: migration 19 → 20 ; `validateSave` accepte 19 et 20.

- [ ] **Step 1: Write the failing tests** :
  - `migre une partie v19` : sauvegarde v19 sans `platforms` → valide, version 20, trois plateformes fermées.
  - `aller-retour` : partie avec une plateforme ouverte, catalogue 12,345 → identique après `makeSave` et `validateSave`.
  - `refuse une plateforme invalide` : commission 0, catalogue 500, catalogue `NaN`, plateforme manquante, plateforme inconnue, catalogue positif sur une plateforme fermée → refusé.
- [ ] **Step 2: Run** `npx vitest run tests/platforms.test.ts` — Expected: FAIL.
- [ ] **Step 3: Implement**.
- [ ] **Step 4: Run** `npx vitest run && npx tsc -b` — Expected: tout vert.
- [ ] **Step 5: Commit** `feat(plateformes): sauvegarde v20`.

### Task 4: Section « Plateformes »

**Files:**
- Create: `src/ui/game/Platforms.tsx`
- Modify: `src/ui/game/Office.tsx` (`Market`, `Income`), `src/ui/game/game.css`
- Test: `tests/platforms-ui.test.ts`

**Interfaces:**
- Consumes: Task 1 et Task 2.
- Produces: `export function Platforms(props: { world: GameState; readOnly: boolean; onRun(cmd: (w: GameState) => Result): void }): JSX.Element`

Placée dans `Market` après « Conjoncture ». Contenu d'une carte selon la spec : clients, barre du catalogue avec tendance (monte, baisse, stable), aide aux ventes, commissions par an au rythme de la semaine, groupe de trois boutons `aria-pressed`. Chaque bouton annonce à terme le catalogue visé et la commission par an. Plateforme fermée : une ligne avec `need`. `Income` : ligne « Commissions ».

- [ ] **Step 1: Write the failing tests** (modèle `tests/bourse-ui.test.ts`) :
  - `plateforme fermée : condition` → contient `Mobile` et `dès 2008`, aucun bouton de commission.
  - `plateforme ouverte` → contient `clients`, `Catalogue`, trois boutons, celui de 20 % avec `aria-pressed="true"`.
  - `changer la commission` → clic sur 10 % : `onRun` appelé une fois, et la commande reçue met `fee` à 10.
  - `bloquée` → changement trop récent, ou lecture seule : les boutons sont désactivés ; la date du prochain changement s'affiche dans le premier cas.
- [ ] **Step 2: Run** `npx vitest run tests/platforms-ui.test.ts` — Expected: FAIL.
- [ ] **Step 3: Implement**.
- [ ] **Step 4: Run** `npx vitest run && npx tsc -b && npx oxlint` — Expected: tout vert, pas de nouvel avertissement.
- [ ] **Step 5: Commit** `feat(plateformes): section Plateformes dans l'onglet Marché`.

### Task 5: Équilibrage au robot

**Files:**
- Modify: `src/content/platforms.ts` si une valeur change ; la spec, pour noter les mesures
- Hors dépôt : copie du harnais de robot dans le scratchpad

- [ ] **Step 1: Mesurer** 10 parties (5 départs × 2 stratégies) à 20 %, plus une série où le robot lance un OS quand le dernier a plus de 3 ans. Relever trésorerie 2020, commissions de 2019 en part du chiffre d'affaires, anomalies.
- [ ] **Step 2: Comparer** aux critères 1 à 3 de la spec. Expected: trésorerie moyenne de 10 à 40 Md€ par stratégie, commissions de 2 à 6 % pour la stratégie des gros produits, 0 anomalie. Sinon, ajuster `spend`, `half` ou `sales`, puis mesurer à nouveau. Si les valeurs ne suffisent pas, demander à l'utilisateur.
- [ ] **Step 3: Run** `npx vitest run tests/platforms.test.ts` — Expected: PASS avec les valeurs finales.
- [ ] **Step 4: Commit** `balance(plateformes): valeurs réglées au robot`, mesures notées dans la spec.

### Task 6: Navigateur, docs, version

**Files:**
- Modify: `CHANGELOG.md`, `README.md`, `docs/feuille-de-route.md`, les 4 fichiers de version

- [ ] **Step 1: Browser check** (Playwright, `npm run build` puis `vite preview`) à 375×812 et 1280×800, avec une partie importée de 2015 : onglet Marché, section visible, pas de défilement horizontal, changement de commission appliqué et gardé après rechargement, bouton bloqué ensuite, console sans erreur. Captures pour l'utilisateur. Expected: toutes les assertions vraies.
- [ ] **Step 2: Docs** : CHANGELOG `## [0.52.0]`, feuille de route « Lot 44 — Plateformes et commissions (0.52) », README (paragraphe après la bourse). Version 0.52.0 dans les 4 fichiers.
- [ ] **Step 3: Run** `npx vitest run && npx tsc -b && npx oxlint && npm run build` — Expected: tout vert.
- [ ] **Step 4: Commit** `chore: version 0.52.0, docs du lot 44`.
