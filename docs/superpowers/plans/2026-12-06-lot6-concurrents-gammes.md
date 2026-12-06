# Lot 6 — Concurrents et gammes : plan d'implémentation

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal :** ajouter des entreprises concurrentes datées qui sortent des produits notés et prennent des ventes, et des gammes de produits à réputation, avec la sauvegarde v6.

**Architecture :**
- Le contenu (entreprises, constantes `RIVAL` et `LINE`) va dans un nouveau fichier `src/content/rivals.ts`.
- `GameState.rivals` stocke les sorties concurrentes, tirées 4 semaines à l'avance par `seeded(...)`.
- `Product.line` porte le nom de gamme. La réputation se calcule depuis les produits sortis.
- `tick` applique deux multiplicateurs aux ventes : la pression concurrente et `Product.lineBonus`.

**Tech Stack :** TypeScript, React 19, Vitest, Playwright (vérifs).

**Spec :** `docs/superpowers/specs/2026-12-06-lot6-concurrents-gammes-design.md`

## Global Constraints

- Moteur pur et déterministe :
  - hasard via `seeded(...)` ;
  - écritures du grand livre à identifiant unique ;
  - pas de double traitement d'une semaine.
- `GAME_VERSION = 6`. Migration v5 → v6 : `rivals: []`, et sur chaque produit `line = name` et `lineBonus = 1`.
- Annonce des sorties concurrentes 4 semaines avant, note cachée tant que la sortie n'est pas parue.
- Pression concurrente : `SALES_CURVE[k] × (note_rival / note_tien)² × RIVAL.weight`. Multiplicateur `max(0,5, 1 / (1 + pression))`.
- Réputation : moyenne pondérée 3/2/1 des 3 derniers produits sortis de la gamme, `null` sans produit sorti.
- Ventes de gamme : `1 + (rép − 6) × LINE.sales`, borné entre 0,8 et 1,3. Hype de départ si rép ≥ 7 : `min(30, round((rép − 6) × 10))`.
- Une gamme reste sur une seule architecture.
- Inbox `'rival'` : information seulement, pas de blocage du temps.
- Textes en français, noms parodiques. Animations coupées avec `prefers-reduced-motion`.

## Review Focus

1. Une sauvegarde 0.14 (v5), avec un produit en vente et un contrat actif, s'ouvre sans perte. Le produit devient sa propre gamme et ses ventes ne changent pas (`lineBonus = 1`). Test : tâche 1.
2. Une nouvelle gamme qui porte le nom d'une gamme existante (casse différente, « atlas » contre « Atlas ») est refusée avec un message clair. Une gamme existante d'une autre architecture est refusée aussi. Test : tâche 3.
3. Une sortie concurrente annoncée ne doit pas peser sur les ventes, ni montrer sa note, avant sa semaine. Test : tâche 2.
4. Le multiplicateur concurrent reste ≥ 0,5, même avec 5 rivaux notés 10 face à un produit noté 1. Test : tâche 2.
5. Avec une réputation de 3 (mauvaise gamme), le bonus vaut 0,8, pas moins, et aucune hype de départ n'est ajoutée. Test : tâche 3.

---

### Tâche 1 : contenu, état et sauvegarde v6

**Files :**
- Create : `src/content/rivals.ts`.
- Modify :
  - `src/content/hardware.ts` (`GAME_VERSION = 6`) ;
  - `src/game/engine.ts` (types, `createGame`, `newProduct` dans `startProduct`) ;
  - `src/game/save.ts` (migration, validation, version 6 acceptée).
- Test : `tests/game.test.ts` (describe « lot 6 : concurrents et gammes »).

**Interfaces (produites) :**
- `rivals.ts` :
  - `CompanyDef { id: string; label: string; from: number; to: number | null; archs: { arch: ArchId; from: number }[]; quality: number; every: number; models: string[] }` ;
  - `COMPANIES` : ibn, texas, atarix, microdur, pomme, craie, compac, nintendou, sonix, samsong. Années et architectures du tableau de la spec. `quality` entre 5 et 8, `every` entre 20 et 60 semaines.
  - `RIVAL = { notice: 4, spread: 1.5, weight: 0.35, floor: 0.5, keep: 30, bigScore: 8, shareWeeks: 12 }`. `weight` est provisoire, réglé en tâche 5.
  - `LINE = { sales: 0.08, min: 0.8, max: 1.3, hypeFrom: 7, hypePerPoint: 10, hypeMax: 30, weights: [3, 2, 1] }`.
- `engine.ts` :
  - `RivalRelease { id: string; company: string; arch: ArchId; name: string; score: number; week: number }` ;
  - `GameState.rivals: RivalRelease[]` ;
  - `Product.line: string` et `Product.lineBonus: number` ;
  - `InboxItem.kind` gagne `'rival'`.

**Étapes :**
- [ ] Test `migre une partie 0.14` : un objet v5 avec un produit `market` et un contrat actif passe `validateSave` en ok. Attendu : `version 6`, `rivals` vide, produit `line === name` et `lineBonus === 1`, contrat inchangé.
- [ ] Test `refuse une gamme sur deux architectures` : deux produits de même `line` avec des `arch` différentes font échouer `validateSave`.
- [ ] Test `refuse une sortie concurrente inconnue` : `company: 'zzz'` fait échouer la validation, `score: 11` aussi.
- [ ] Lancer `npx vitest run tests/game.test.ts` : les trois échouent.
- [ ] Écrire le contenu, les types et la migration. Dans `startProduct`, `line` vaut le nom du produit pour l'instant (la tâche 3 ajoute le paramètre).
- [ ] Écrire la validation :
  - sorties concurrentes : ids uniques, `company` connue, `arch` connue et jouée par l'entreprise, `score` dans [1, 10], `week` entier ≥ 1 ;
  - gammes : `line` de 1 à 32 caractères, une seule architecture par gamme (comparaison sans tenir compte des majuscules) ;
  - `lineBonus` dans [0,8, 1,3].
- [ ] Mettre à jour les fixtures de test qui construisent des produits (`line`, `lineBonus`).
- [ ] `npx tsc --noEmit -p . && npx vitest run` : tout passe.
- [ ] Commit `feat(lot6): contenu, état et sauvegarde v6`.

### Tâche 2 : sorties concurrentes et pression sur les ventes

**Files :** `src/game/engine.ts`, `tests/game.test.ts`.

**Interfaces :**
- Consomme : tâche 1.
- Produit :
  - `drawRivals(n: GameState, week: number): void` (interne) : tire les sorties de la semaine `week` ;
  - `rivalPressure(s: GameState, p: Product, week: number): number` : multiplicateur de ventes, entre 0,5 et 1 ;
  - `rivalUnits(s: GameState, r: RivalRelease, week: number): number` : unités vendues par un rival cette semaine-là ;
  - `announcedRivals(s): RivalRelease[]` (`week > s.week`) et `releasedRivals(s): RivalRelease[]` (`week ≤ s.week`, les plus récentes d'abord) ;
  - `companyShares(s): { id: string; label: string; share: number }[]` sur les `RIVAL.shareWeeks` dernières semaines, toi compris (`id: 'toi'`), triées par part décroissante.

**Règles :**
- `createGame` appelle `drawRivals` pour les semaines 1 à 4. `tick`, après `n.week += 1`, appelle `drawRivals(n, n.week + RIVAL.notice)`.
- Tirage pour une entreprise active l'année de `week` (`from ≤ année ≤ to`) :
  - sortie si `seeded(\`rival:${id}:${week}\`) < 1 / every` ;
  - architecture parmi les siennes avec `arch.from ≤ année` et `ArchDef.year ≤ année`, choisie par `seeded(\`rival:${id}:${week}:a\`)` ;
  - note : `quality + (2 × seeded(...:s) − 1) × spread`, arrondie au dixième, bornée à [1, 10] ;
  - nom : `models[i % models.length]` plus un numéro croissant par entreprise.
- `rivalPressure` : somme, sur les sorties parues sur `p.arch` avec un âge `k = week − r.week` dans [0, 20), de `SALES_CURVE[k] × (r.score / max(1, p.score))² × weight`. Résultat : `max(floor, 1 / (1 + somme))`.
- Ventes dans `tick` : `q.acc += ... × rivalPressure(n, q, n.week)`.
- `history.rivals` = fond anonyme actuel + somme des `rivalUnits` des sorties parues sur l'architecture.
- `rivalUnits` = `ArchDef.market × (score / 6)² × SALES_CURVE[k]`, arrondi.
- Inbox `'rival'` (ref `rival:<id>`) la semaine où une sortie paraît, si `score ≥ 8` ou si le joueur a un produit en développement ou en vente sur cette architecture. Titre : « Pomme sort le Pomme II ». Lignes : architecture, note, effet attendu.
- Conservation : on garde toute sortie d'âge < 20 ou annoncée, plus les `keep` dernières parues.

**Étapes :**
- [ ] Tests :
  - `annonce des sorties dès le début` : `createGame().rivals` contient au moins une sortie de semaine ≤ 4, avec des entreprises actives en 1970 ;
  - `une sortie annoncée ne pèse pas avant sa semaine` : `rivalPressure` vaut 1 avec seulement une annonce future sur l'architecture ;
  - `un rival mieux noté prend plus de ventes` : la pression d'un rival 9 est plus basse que celle d'un rival 5, face à un produit 6 ;
  - `la perte est plafonnée` : 5 rivaux notés 10 face à un produit noté 1 donnent exactement 0,5 ;
  - `les parts d'entreprises somment à 1` : après 30 semaines avec un produit en vente, `companyShares` somme à 1 (±0,001) ;
  - `message pour un gros produit` : une sortie forcée notée 8 crée une inbox `rival` une seule fois.
- [ ] Lancer : échec.
- [ ] Implémenter.
- [ ] Tests au vert (`tsc` + `vitest`).
- [ ] Commit `feat(lot6): concurrents datés et pression sur les ventes`.

### Tâche 3 : gammes et réputation

**Files :** `src/game/engine.ts`, `tests/game.test.ts`.

**Interfaces :**
- Consomme : tâche 1.
- Produit :
  - `lineReputation(s: GameState, line: string, exclude?: string): number | null` ;
  - `linesFor(s: GameState, arch: ArchId): { line: string; reputation: number | null; count: number }[]` ;
  - `lineEffect(rep: number | null): { sales: number; hype: number }` ;
  - `startProduct(s, arch, audience, rawName, line?: string): Result`, avec le nouveau paramètre optionnel en dernier ;
  - `nextLineName(s, line: string): string` (« Atlas 2 », « Atlas 3 »…).

**Règles :**
- Sans `line`, une nouvelle gamme est créée au nom du produit. Refus si une gamme porte déjà ce nom : « Une gamme porte déjà ce nom. »
- Avec `line` : la gamme doit exister, sinon « Gamme inconnue. ». Elle doit avoir la même architecture, sinon « Cette gamme est sur une autre architecture. ».
- Le produit reçoit `hype = lineEffect(rep).hype` à la création.
- `releaseProduct` fige `lineBonus = lineEffect(lineReputation(n, line, p.id)).sales`. Le message ajoute « Gamme X : réputation R, ventes ±N %. » quand la gamme a déjà un produit sorti.
- Ventes : multiplicateur `× q.lineBonus`.

**Étapes :**
- [ ] Tests :
  - `une nouvelle gamme refuse un nom déjà pris` : une gamme « Atlas » existe ; `startProduct(..., 'atlas')` sans `line` échoue ;
  - `une gamme d'une autre architecture est refusée` ;
  - `la réputation pondère les derniers produits` : notes 9, 6, 3 (de la plus récente à la plus ancienne) donnent `(27 + 12 + 3) / 6 = 7` ;
  - `une bonne gamme donne hype et ventes` : rép 8 donne `{ sales: 1.16, hype: 20 }` ;
  - `une mauvaise gamme est bornée` : rep 3 donne `{ sales: 0.8, hype: 0 }` ;
  - `le bonus de gamme est figé à la sortie` : le 2e produit d'une gamme dont le 1er a eu 8 obtient `lineBonus 1.16`.
- [ ] Lancer : échec.
- [ ] Implémenter.
- [ ] Tests au vert.
- [ ] Commit `feat(lot6): gammes à réputation`.

### Tâche 4 : interface

**Files :**
- `src/ui/game/Office.tsx` : onglet `'marche'` (« Marché », icône `chart` si elle existe, sinon en ajouter une dans `Icon.tsx`) ;
- `src/ui/game/Dialogs.tsx` : `NewProductDialog` (choix de gamme, avertissement concurrent), `ReleaseDialog` (rivaux en vente), `InboxDialog` (kind `rival`) ;
- `src/ui/game/GameApp.tsx` : passage de `line` à `startProduct` ;
- `src/ui/game/game.css`.

**Interfaces :** consomme les fonctions des tâches 2 et 3.

**Étapes :**
- [ ] Onglet Marché :
  - parts par entreprise (barres horizontales, toi mis en avant) ;
  - « Annoncés » : nom, entreprise, architecture, date, sans note ;
  - « Dernières sorties » : les 10 dernières, avec la note ;
  - « Tes gammes » : nom, architecture, réputation, nombre de produits.
- [ ] Nouveau produit : sélecteur « Gamme » (nouvelle gamme, ou gammes de l'architecture choisie avec leur réputation et l'effet prévu).
  - Choisir une gamme existante préremplit le nom avec `nextLineName` si l'utilisateur n'a pas touché au nom.
  - Changer d'architecture remet « nouvelle gamme ».
  - Ligne d'avertissement si `announcedRivals` touche cette architecture : « Pomme annonce un Micro-ordinateur pour mars 1978. »
- [ ] Fenêtre de sortie : « En vente face à toi : Pomme II (7,4), IBN 5150 (6,1) » (les 3 plus récents, ou « Aucun concurrent récent »).
- [ ] Inbox : kicker « Concurrent » pour `rival`. Fermer le message suffit.
- [ ] Vérif Playwright à 1280/375/320 : onglet Marché, nouveau produit avec gamme existante (sauvegarde générée par un test temporaire), message concurrent. Aucun débordement, aucune erreur console.
- [ ] `tsc`, `vitest`, `vite build`.
- [ ] Commit `feat(lot6): onglet Marché et choix de gamme`.

### Tâche 5 : équilibrage, docs, livraison

**Files :**
- `src/content/rivals.ts` (chiffres) ;
- `README.md` ;
- `CHANGELOG.md` (`## [Non publié]`) ;
- `docs/feuille-de-route.md`.

**Étapes :**
- [ ] Bot 30 ans (fichier de test temporaire dans `tests/`, supprimé ensuite), trois cibles :
  - l'argent baisse de 10 à 25 % par rapport à la 0.14 (43 M€) ;
  - le bot « gamme » (toujours la même gamme par architecture) gagne plus que le bot « produits isolés » ;
  - aucune architecture ne descend sous 50 % de ses ventes (garanti par `floor`, à vérifier sur un produit moyen).

  Régler `weight`, `quality` et `every`.
- [ ] Docs : README (Marché, gammes), CHANGELOG, feuille de route (lot 6 fait, chiffres du bot).
- [ ] Grep e-mail.
- [ ] Push.
- [ ] HANDOFF.
- [ ] Demander l'accord pour la PR 0.15.0.
