# Lot 43 — Première partie guidée : plan d'implémentation

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** une carte « Premiers pas » de 8 étapes, cochées d'après l'état de la partie, avec le bouton de l'étape en cours qui pulse ; masquable et relançable.

**Architecture:** contenu dans `src/content/guide.ts`, logique pure dans `src/game/guide.ts` (lecture seule de `GameState`). La session garde « guide masqué » sous la clé IndexedDB `guide-v1`. L'interface pose `data-guide-now` sur `.g-root` et des marques `data-guide` (liste d'ids séparés par des espaces) sur les boutons ; le CSS fait pulser `[data-guide~="<id>"]` sous `.g-root[data-guide-now="<id>"]`.

**Tech Stack:** TypeScript 7, React 19, Vitest 5 (jsdom, fake-indexeddb), CSS.

**Spec:** `docs/superpowers/specs/2026-12-21-lot43-partie-guidee-design.md`

## Global Constraints

- Aucun changement de `GAME_VERSION`, de sauvegarde (reste v19) ni d'économie.
- Le guide n'arrête jamais le temps et ne bloque aucune action.
- Ids d'étapes, dans cet ordre : `produit`, `composants`, `esthetique`, `sortie`, `contrat`, `recherche`, `atelier`, `employe`.
- Clé IndexedDB `guide-v1`, valeur `{ hidden: boolean }`.
- Sous `prefers-reduced-motion: reduce` (et `.g-root.is-reduced`), contour fixe au lieu du pulse.
- Textes au tutoiement, une phrase courte par aide.
- Version 0.51.0 (package.json, package-lock.json, src-tauri/Cargo.toml, src-tauri/Cargo.lock).
- Avant chaque commit : la vérification locale des données personnelles (décrite dans le HANDOFF) ne sort rien.

## Review Focus

1. Partie avancée importée ou chargée : la carte ne doit rien afficher (tout est fait) → test « partie finie » en Task 1 et Task 3.
2. Étape faite dans le désordre (contrat avant produit) : la carte montre `produit` et coche `contrat` → test Task 1.
3. Onglet en lecture seule : masquer ne doit rien écrire sur l'appareil → garde dans Task 2, vérifiée à la relecture (pas de harnais `reader` en jsdom).
4. Une marque `data-guide` oubliée sur un bouton : le pulse ne s'affiche jamais pour cette étape → test de garde Task 3 (chaque id a au moins une marque dans `src/ui` et un sélecteur dans `game.css`).
5. Attente de l'atelier : pas de pulse tant que `moveLock` refuse → test `guidePulse` Task 1.

---

### Task 1: Étapes et logique pure

**Files:**
- Create: `src/content/guide.ts`
- Create: `src/game/guide.ts`
- Test: `tests/guide.test.ts`

**Interfaces:**
- Produces:
  - `export type GuideId = 'produit' | 'composants' | 'esthetique' | 'sortie' | 'contrat' | 'recherche' | 'atelier' | 'employe'`
  - `export interface GuideStep { id: GuideId; title: string; hint: string }`
  - `export const GUIDE_STEPS: readonly GuideStep[]` (8 entrées, ordre ci-dessus, titres de la spec)
  - `export function guideDone(s: GameState): Record<GuideId, boolean>`
  - `export function guideProgress(s: GameState): { done: number; total: number; current: GuideStep | null; waiting: string | null }` — `current` = première étape non faite ; `waiting` = raison de `moveLock(s, locationDef('atelier'))` quand `current.id === 'atelier'`, sinon `null`.
  - `export function guidePulse(s: GameState): GuideId | null` — `current.id` si `current` et pas `waiting`, sinon `null`.

Règles « faite » (spec) : `produit` products.length > 0 ; `composants` un produit hors `conception`/`needHardware` ; `esthetique` un produit hors `conception`/`needHardware`/`prototype`/`needStyle` ; `sortie` un produit `market` ou `retired` ; `contrat` un contrat ≠ `offer` ; `recherche` researched.length > 0 ; `atelier` location ≠ `garage` ; `employe` staff.length > 0 ou hires > 0.

- [ ] **Step 1: Write the failing tests** in `tests/guide.test.ts`. Construire les états avec `createGame()` et des copies `{ ...s, champ }` ; un produit réel via `ok(startProduct({ ...g, archs: [...g.archs, 'pc'] }, 'pc', 'joueurs', 'Atlas'))` puis `status` remplacé.
  - `partie neuve : 0/8, étape produit, pulse produit` → `guideProgress(createGame())` vaut `{ done: 0, total: 8, waiting: null }` et `current.id === 'produit'` ; `guidePulse` = `'produit'`.
  - `suit le produit étape par étape` → status `needHardware` : current `composants` ; `needStyle` : `esthetique` ; `finitions` : `sortie` ; `market` : `contrat`.
  - `ordre libre : un contrat accepté avant le produit est coché` → contrats avec un `status: 'active'` : `guideDone(s).contrat === true`, `current.id === 'produit'`, `done === 1`.
  - `attend l'atelier sans pulse` → produit `market`, un contrat `done`, `researched: ['x']` : `current.id === 'atelier'`, `waiting` contient `'fans'` ou `'€'` (texte de `moveLock`), `guidePulse === null`.
  - `atelier ouvert : pulse atelier` → même état avec `cash` et `fans` au-dessus de `LOCATIONS[1].price` et `.fans` : `waiting === null`, `guidePulse === 'atelier'`.
  - `partie finie : rien à montrer` → tout fait + `location: 'atelier'`, `hires: 1`, `staff: []` : `current === null`, `done === 8`, `guidePulse === null`.
- [ ] **Step 2: Run** `npx vitest run tests/guide.test.ts` — Expected: FAIL (modules absents).
- [ ] **Step 3: Implement** `src/content/guide.ts` et `src/game/guide.ts` avec les signatures ci-dessus. Aides : celles du tableau de la spec.
- [ ] **Step 4: Run** `npx vitest run tests/guide.test.ts` — Expected: PASS.
- [ ] **Step 5: Commit** `feat(guide): étapes de la première partie, calculées depuis la partie`.

### Task 2: « Guide masqué » dans la session

**Files:**
- Modify: `src/ui/game/useGameSession.ts`
- Test: `tests/session.test.ts`

**Interfaces:**
- Produces: `export const GUIDE_KEY = 'guide-v1'` ; dans `GameSession` : `guideHidden: boolean` et `setGuideHidden(hidden: boolean): void`.
- Lecture au chargement à côté de `ACHIEVEMENTS_KEY` (valeur invalide ignorée) ; `setGuideHidden` met l'état à jour toujours, et n'écrit `{ hidden }` sous `GUIDE_KEY` que si le rôle est `writer`.

- [ ] **Step 1: Write the failing tests** dans `tests/session.test.ts` (même `mount()` que les tests de succès) :
  - `garde le guide masqué entre deux ouvertures` → `session.setGuideHidden(true)` ; `readKey(db, GUIDE_KEY)` vaut `{ hidden: true }` ; démonter, remonter : `session.guideHidden === true`.
  - `ignore un guide-v1 illisible` → `writeKey(db, GUIDE_KEY, 'oops')` avant `mount()` : `session.guideHidden === false`.
  - Le rôle `reader` n'a pas de harnais en jsdom (pas d'élection entre onglets) : la garde `roleRef.current === 'writer'` avant `writeKey` se vérifie à la relecture finale (Review Focus 3).
- [ ] **Step 2: Run** `npx vitest run tests/session.test.ts` — Expected: FAIL.
- [ ] **Step 3: Implement** dans `useGameSession.ts`.
- [ ] **Step 4: Run** `npx vitest run tests/session.test.ts` — Expected: PASS.
- [ ] **Step 5: Commit** `feat(guide): mémorise le guide masqué sur l'appareil`.

### Task 3: Carte, marques, pulse et relance

**Files:**
- Create: `src/ui/game/Guide.tsx`
- Modify: `src/ui/game/GameApp.tsx`, `src/ui/game/Office.tsx`, `src/ui/game/game.css`
- Test: `tests/guide-ui.test.ts`

**Interfaces:**
- Consumes: `guideProgress`, `guideDone`, `guidePulse`, `GUIDE_STEPS` (Task 1) ; `session.guideHidden`, `session.setGuideHidden` (Task 2).
- Produces: `export function GuideCard(props: { world: GameState; onHide(): void }): JSX.Element | null` — `null` si `current === null`.

Rendu : `<aside className="g-card g-guide" aria-label="Premiers pas">`, titre `Premiers pas · {done}/8`, zone `aria-live="polite"` avec l'étape en cours (titre + aide), liste compacte des 8 étapes (faites : `is-done` + ✓), bouton ✕ `aria-label="Masquer le guide"`. En attente (`waiting`), une seule ligne : `Prochain cap : l'atelier · {waiting}` et le ✕.

Marques `data-guide` (ids séparés par des espaces) :
- bouton principal `g-main` : `produit composants esthetique sortie` ;
- lien « consulte les contrats » d'`IdleCard` et onglet `gtab-contrats` : `contrat` ;
- icône Recherche du bandeau, bouton `g-rp`, onglet `gtab-recherche` : `recherche` ;
- icône Entreprise du bandeau et onglet `gtab-entreprise` : `atelier employe` ; bouton « Déménager pour … » : `atelier` ; boutons « Recruter … » : `employe`.

`GameApp` : `.g-root` reçoit `data-guide-now={guidePulse(s) ?? undefined}` seulement si `!session.guideHidden` ; `GuideCard` rendu sous la zone des messages quand `!session.guideHidden`. Onglet Partie (`Game` dans `Office.tsx`) : bouton « Afficher le guide » quand `session.guideHidden`, qui appelle `setGuideHidden(false)`.

CSS : pour chaque id, `.g-root[data-guide-now="<id>"] [data-guide~="<id>"]` reçoit une animation de halo (≈ 1,6 s, en boucle) ; sous `prefers-reduced-motion: reduce` et `.g-root.is-reduced`, un contour fixe sans animation. Carte : jetons CSS existants, placée pour ne couvrir ni le bouton principal ni la date à 375 et 1280 px.

- [ ] **Step 1: Write the failing tests** dans `tests/guide-ui.test.ts` (modèle `achievements-ui.test.ts`) :
  - `partie neuve : carte 0/8 sur la calculatrice` → texte contient `Premiers pas · 0/8` et `Lance ta calculatrice` ; `aside[aria-label="Premiers pas"]` existe.
  - `masquer appelle onHide` → clic sur `[aria-label="Masquer le guide"]` : la fonction est appelée une fois.
  - `attente de l'atelier : une ligne` → texte contient `Prochain cap : l'atelier`.
  - `partie finie : rien` → `host.innerHTML === ''`.
  - `chaque étape a une marque et un style` → pour chaque `GUIDE_STEPS` id : au moins un `data-guide="…<id>…"` dans les sources de `src/ui/game/*.tsx` (lecture `fs`), et `[data-guide~="<id>"]` dans `src/ui/game/game.css`.
- [ ] **Step 2: Run** `npx vitest run tests/guide-ui.test.ts` — Expected: FAIL.
- [ ] **Step 3: Implement** `Guide.tsx`, les marques, `data-guide-now`, la relance dans Partie et le CSS.
- [ ] **Step 4: Run** `npx vitest run tests/guide-ui.test.ts` — Expected: PASS ; puis `npx vitest run`, `npx tsc -b`, `npx oxlint` (pas de nouvel avertissement) — Expected: tout vert.
- [ ] **Step 5: Commit** `feat(guide): carte Premiers pas, bouton éclairé, relance dans Partie`.

### Task 4: Vérification navigateur, docs, version

**Files:**
- Modify: `CHANGELOG.md`, `docs/feuille-de-route.md`, `README.md`, `package.json`, `package-lock.json`, `src-tauri/Cargo.toml`, `src-tauri/Cargo.lock`

- [ ] **Step 1: Browser check** (Playwright, script dans le scratchpad, `npm run build` puis `vite preview`) à 375×812 et 1280×800 : partie neuve → carte visible, `g-main` a une animation active (`getComputedStyle(...).animationName !== 'none'`), la carte ne recouvre pas `g-main` ni la date (boîtes sans intersection) ; ✕ → carte absente après rechargement ; Partie → « Afficher le guide » la ramène ; avec `reducedMotion: 'reduce'`, `animationName === 'none'` et contour présent. Captures pour l'utilisateur (deviceScaleFactor 2). Expected: toutes les assertions vraies.
- [ ] **Step 2: Docs** : CHANGELOG `## [0.51.0]` ; feuille de route « Lot 43 — Première partie guidée (0.51) » en tête (choix de l'utilisateur, étapes, pas de changement de sauvegarde) ; README : une ligne sur le guide. Version 0.51.0 dans les 4 fichiers.
- [ ] **Step 3: Run** `npx vitest run && npx tsc -b && npx oxlint && npm run build` — Expected: tout vert.
- [ ] **Step 4: Commit** `chore: version 0.51.0, docs du lot 43`.
