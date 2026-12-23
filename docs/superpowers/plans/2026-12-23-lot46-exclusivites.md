# Lot 46 — Exclusivités de studios : plan d'implémentation

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** des studios proposent des titres à réserver à une plateforme ; le joueur paie, et ses appareils se vendent mieux pendant deux ans selon la note du titre.

**Architecture:** contenu et valeurs dans `src/content/exclusives.ts`, calculs purs dans `src/game/exclusives.ts` (types seulement depuis `engine.ts`, comme `src/game/platforms.ts`), commandes et avance hebdomadaire dans `src/game/engine.ts`. L'écran s'ajoute à la fiche de chaque plateforme, avec les plis du lot 45.

**Tech Stack:** TypeScript 7, React 19, Vitest 5 (jsdom), CSS, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-23-lot46-exclusivites-design.md`

## Global Constraints

- Argent en centimes ; `cash = START_CASH + somme du grand livre` ; identifiants d'écriture uniques.
- Moteur pur et déterministe, `Result` pour les commandes, tirages par `seeded(...)`.
- Une offre au plus et une exclusivité au plus (signée ou en cours) par plateforme.
- Offre toutes les 24 semaines, valable 12 ; sortie 24 semaines après la signature ; exclusivité de 96 semaines.
- La note n'est jamais montrée ni sauvegardée avant la sortie.
- Aucune actualité de ce lot n'arrête le temps.
- Studios et titres inventés, sans parodie d'une œuvre précise.
- `GAME_VERSION` 21, version 0.54.0 dans les 4 fichiers de version.
- Lint vérifié par `npm run lint` et son code de sortie.
- Avant chaque commit : la vérification locale des données personnelles (décrite dans le HANDOFF) ne sort rien.

## Review Focus

1. Année sans produit, puis offre : le prix suit la moyenne sur 3 ans, pas zéro → test Task 1.
2. Double clic sur « Signer », ou signature avec une exclusivité en cours : un seul paiement → test Task 2.
3. Trésorerie juste sous le prix, ou offre expirée la semaine même : refus clair → test Task 2.
4. Exclusivité signée, puis plus aucun produit en vente : bilan à 0 €, pas de `NaN` → test Task 2.
5. Sauvegarde modifiée (note connue trop tôt, deux exclusivités en cours, semaines incohérentes) : import refusé → test Task 3.

---

### Task 1: Contenu et calculs purs

**Files:**
- Create: `src/content/exclusives.ts`, `src/game/exclusives.ts`
- Modify: `src/game/engine.ts` (types, `createGame`)
- Test: `tests/exclusives.test.ts`

**Interfaces:**
- Produces, dans `src/content/exclusives.ts` :
  - `interface StudioDef { id: string; name: string; stars: 1 | 2 | 3 | 4 | 5 }` ; `STUDIOS` : 10 studios, deux par nombre d'étoiles ; `TITLES: Record<PlatformId, readonly string[]>` : au moins 12 titres par plateforme.
  - `EXCLUSIVE = { every: 24, offerWeeks: 12, delay: 24, weeks: 96, mean: 4.4, perStar: 0.7, spread: 3.4, max: 0.25, floor: 0.025, minPrice: 100_000_000, hit: 8, fans: 0.01 }`
- Produces, dans `src/game/engine.ts` :
  - `interface ExclusiveOffer { id: string; studio: string; title: string; price: number; week: number }`
  - `interface Exclusive { id: string; platform: PlatformId; studio: string; title: string; price: number; signedWeek: number; releaseWeek: number; endWeek: number; score: number | null; gain: number }`
  - `GameState.exclusives: Exclusive[]` ; `GameState.exclusiveOffers: Record<PlatformId, ExclusiveOffer | null>`
- Produces, dans `src/game/exclusives.ts` :
  - `studioDef(id: string): StudioDef` ; `noOffers(): Record<PlatformId, null>`
  - `exclusiveScore(id: string, stars: number, roll: (seed: string) => number): number` — 1 à 10, au demi-point
  - `scoreBoost(score: number): number` — 0,025 à 0,25
  - `averageBoost(stars: number): number` — espérance calculée sur une grille fixe, sans hasard
  - `boostRange(stars: number): { low: number; high: number }` — 10e et 90e centiles
  - `yearlyMargin(s: GameState, id: PlatformId): number` — plus haute valeur entre les 48 dernières semaines et la moyenne annuelle sur 144
  - `exclusivePrice(margin: number, stars: number): number` — arrondi à deux chiffres significatifs
  - `currentExclusive(s: GameState, id: PlatformId): Exclusive | null` — signée ou en cours
  - `exclusiveSales(s: GameState, arch: ArchId, week?: number): number` — 0 hors de l'exclusivité

`roll` reçoit `seeded` du moteur, pour éviter un import circulaire.

- [ ] **Step 1: Write the failing tests** :
  - `contenu` : deux studios par nombre d'étoiles, noms et titres uniques.
  - `note` : même id → même note ; sur 4 000 ids par nombre d'étoiles, moyenne à 0,15 près de `4,4 + 0,7 × étoiles`, demi-points, entre 1 et 10.
  - `aide` : note 3 et moins → 0,025 ; 6,5 → 0,125 ; 10 → 0,25.
  - `aide moyenne` : à 0,003 près de la moyenne tirée pour chaque nombre d'étoiles, croissante.
  - `marge` : dernière année vide mais ventes l'année d'avant → un tiers de la marge sur 3 ans ; produits hors plateforme ignorés.
  - `prix` : marge de 318 M€, 3 étoiles → entre 75 et 83 M€.
  - `ventes` : 0 avant la sortie, l'aide de la note pendant 96 semaines, 0 après ; 0 pour un produit hors plateforme.
- [ ] **Step 2: Run** `npx vitest run tests/exclusives.test.ts` — Expected: FAIL (modules absents).
- [ ] **Step 3: Implement**.
- [ ] **Step 4: Run** la même commande — Expected: PASS.
- [ ] **Step 5: Commit** `feat(exclusivités): studios, notes, prix et aide aux ventes`.

### Task 2: Semaine et commandes

**Files:**
- Modify: `src/game/engine.ts`
- Test: `tests/exclusives.test.ts`

**Interfaces:**
- Consumes: Task 1.
- Produces: `signLock(s: GameState, id: PlatformId): string | null` ; `signExclusive(s: GameState, id: PlatformId, offerId: string): Result` ; `passExclusive(s: GameState, id: PlatformId, offerId: string): Result`.

`offerId` protège d'un clic sur une offre remplacée entre-temps. Dans `tick` : `1 + platformSales + exclusiveSales` dans `q.acc` ; la marge ajoutée au compteur `gain` vaut unités de base × `exclusiveSales / (1 + platformSales + exclusiveSales)` × (prix de vente − coût). Après les plateformes : sorties (note, fans), fins (bilan), expirations, puis nouvelles offres. Actualités de genre `event`.

- [ ] **Step 1: Write the failing tests** :
  - `offre` : première offre 24 semaines après l'ouverture au plus tôt ; aucune si la plateforme est fermée, si le prix est sous 1 M€, ou si une exclusivité est signée ; expire après 12 semaines avec une ligne au journal.
  - `signer` : écriture unique `exclu:<id>`, genre `investissement`, trésorerie juste ; offre retirée ; second appel refusé ; refus avec le montant manquant ; refus d'un `offerId` périmé.
  - `laisser passer` : offre retirée, aucun paiement.
  - `note cachée` : `score` vaut `null` jusqu'à la sortie, puis la note ; fans +1 % à partir de 8 seulement.
  - `ventes et bilan` : deux parties identiques avec et sans exclusivité → plus d'unités, mêmes `fanUnits`, `gain` à 2 % près de l'écart de marge ; plus d'aide après 96 semaines.
  - `sans produit en vente` : `gain` reste 0, bilan sans `NaN`.
  - `le bon moment paie` (critère 5) : même titre signé 24 semaines avant la sortie d'un appareil, ou sur une gamme qui finit → rapport ≥ 1,25.
- [ ] **Step 2: Run** `npx vitest run tests/exclusives.test.ts` — Expected: FAIL.
- [ ] **Step 3: Implement**.
- [ ] **Step 4: Run** `npx vitest run tests/exclusives.test.ts tests/platforms.test.ts` — Expected: PASS.
- [ ] **Step 5: Commit** `feat(exclusivités): offres, signature et bilan`.

### Task 3: Sauvegarde v21

**Files:**
- Modify: `src/content/hardware.ts` (`GAME_VERSION = 21`), `src/game/save.ts`
- Test: `tests/exclusives.test.ts`, `tests/platforms.test.ts` si la version y est écrite en dur

- [ ] **Step 1: Write the failing tests** : migration v20 → v21 (liste vide, aucune offre) ; aller-retour avec une offre, une exclusivité signée, une en cours et une finie ; refus de : studio ou plateforme inconnus, `releaseWeek ≠ signedWeek + 24`, `endWeek ≠ releaseWeek + 96`, note présente avant la sortie ou absente après, deux exclusivités non finies sur une plateforme, écriture `exclu:` absente ou d'un autre montant.
- [ ] **Step 2: Run** `npx vitest run tests/exclusives.test.ts` — Expected: FAIL.
- [ ] **Step 3: Implement**.
- [ ] **Step 4: Run** `npx vitest run && npx tsc -b` — Expected: tout vert.
- [ ] **Step 5: Commit** `feat(exclusivités): sauvegarde v21`.

### Task 4: Écran

**Files:**
- Create: `src/ui/game/Exclusives.tsx`
- Modify: `src/ui/game/Platforms.tsx`, `src/ui/game/game.css`
- Test: `tests/exclusives-ui.test.ts`

**Interfaces:**
- Consumes: Tasks 1 et 2, `Fold`.
- Produces: `ExclusivePanel(props: { world: GameState; platform: PlatformId; readOnly: boolean; onRun(cmd: (w: GameState) => Result): void }): JSX.Element | null`

- [ ] **Step 1: Write the failing tests** :
  - `offre` : titre, studio, étoiles avec texte lisible (« 4 étoiles sur 5 »), prix, semaines restantes, fourchette ; « Signer » et « Laisser passer » appellent la bonne commande.
  - `titre replié` : le pli fermé de la plateforme contient « offre ».
  - `trop chère ou lecture seule` : « Signer » désactivé ; montant manquant affiché dans le premier cas.
  - `signée` : date de sortie, note absente ; `en cours` : note, aide, date de fin, rapporté sur payé.
  - `finies` : pli « Tes exclusivités » avec note, prix et bilan, gain ou perte en clair.
  - `rien à montrer` : aucun bloc vide.
- [ ] **Step 2: Run** `npx vitest run tests/exclusives-ui.test.ts` — Expected: FAIL.
- [ ] **Step 3: Implement**.
- [ ] **Step 4: Run** `npx vitest run`, `npx tsc -b`, `npm run lint` — Expected: tout vert, sortie 0.
- [ ] **Step 5: Commit** `feat(exclusivités): offres dans l'onglet Marché`.

### Task 5: Équilibrage au robot

**Files:**
- Modify: `src/content/exclusives.ts` si une valeur change ; la spec, pour noter les mesures
- Hors dépôt : copie du harnais de robot dans le scratchpad

- [ ] **Step 1: Mesurer** 10 parties avec et 10 sans exclusivités : trésorerie 2020, total rapporté sur payé, rapport par tranche de note, nombre d'offres et de signatures par plateforme, anomalies.
- [ ] **Step 2: Comparer** aux critères 1 à 4 de la spec. Sinon, ajuster `max`, `spread` ou un facteur de prix, puis mesurer à nouveau. Si les valeurs ne suffisent pas, demander à l'utilisateur.
- [ ] **Step 3: Run** `npx vitest run tests/exclusives.test.ts` — Expected: PASS avec les valeurs finales.
- [ ] **Step 4: Commit** `balance(exclusivités): valeurs réglées au robot`, mesures notées dans la spec.

### Task 6: Navigateur, docs, version

**Files:**
- Modify: `CHANGELOG.md`, `README.md`, `docs/feuille-de-route.md`, les 4 fichiers de version

- [ ] **Step 1: Browser check** (Playwright, 375×812 et 1280×800) sur une partie de robot avec une offre : offre lisible, signature appliquée et gardée après rechargement, pli resté ouvert, onglet Marché à 6 écrans au plus au téléphone, pas de défilement horizontal, aucune erreur du jeu. Captures relues, puis envoyées.
- [ ] **Step 2: Docs** : CHANGELOG `## [0.54.0]`, feuille de route « Lot 46 — Exclusivités de studios (0.54) », README (paragraphe des plateformes). Version 0.54.0.
- [ ] **Step 3: Run** `npx vitest run`, `npx tsc -b`, `npm run lint`, `npm run build`, `node scripts/check-version.mjs` — Expected: sortie 0 partout.
- [ ] **Step 4: Commit** `chore: version 0.54.0, docs du lot 46`.
