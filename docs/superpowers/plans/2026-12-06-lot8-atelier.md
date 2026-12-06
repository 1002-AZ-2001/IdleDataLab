# Lot 8 « Atelier » Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Emplacements de composants par architecture (7 nouvelles familles datées), esthétique datée avec axe « Détail », arbre de recherche à prérequis, nom d'entreprise, icônes et couleurs par famille.

**Architecture:** Contenu dans `src/content/hardware.ts` (familles, table `ARCH_SLOTS`, options datées), moteur pur dans `src/game/engine.ts` (normalisation, prérequis, style, nom), migration v7 → v8 dans `src/game/save.ts`, interface dans `src/ui/game/*` et `src/ui/common/Icon.tsx`.

**Tech Stack:** TypeScript, React 19, Vite 8, Vitest, Playwright (vérif navigateur).

**Spec:** `docs/superpowers/specs/2026-12-06-lot8-atelier-design.md`

## Global Constraints

- `GAME_VERSION = 8` ; `validateSave` accepte 1..8 ; migration v7 → v8 : `companyName = 'Mon entreprise'`.
- Les emplacements processeur, mémoire, carte mère restent en positions 0, 1, 2 pour toute architecture matérielle ; OS inchangé.
- Effort : somme = `2 × parts.length`, 0 à `EFFORT.max` (4) par emplacement.
- Technique de prototype multipliée par `3 / parts.length` ; `eraTech` inchangé (3 emplacements historiques).
- `style = 0,85 + 0,15 × accords / axes` (axes = 4 si `style.detail` défini, sinon 3).
- Nom d'entreprise : `trim`, 1 à 30 caractères, sans retour à la ligne ; erreur « Le nom doit faire 1 à 30 caractères. ».
- Prérequis : « Il faut d'abord : <label>. » ; un composant déjà recherché reste recherché.
- Robot 40 ans à ±15 % du lot 7 (53,5 M€ en 2000 sans investissement).
- Textes en français ; aucune donnée personnelle dans le dépôt (contrôle avant chaque commit, commande gardée hors du dépôt).
- Aucune nouvelle dépendance.

## Review Focus

- Sauvegarde v7 avec un produit en développement à 3 pièces sur un Portable (6 emplacements) : se charge, garde sa Technique, peut sortir.
- Nom vide, espaces seuls, 31 caractères, retour à la ligne : refusés sans changer l'état.
- Option esthétique d'une année future envoyée à `chooseStyle` : refusée (« Style inconnu. »).
- Composant recherché dans une v7 dont le prédécesseur ne l'est pas : reste utilisable, n'est pas re-bloqué.
- Fenêtre Composants à 6 emplacements sur 375 px : pas de défilement horizontal, bouton visible.

---

### Task 1: Contenu et sauvegarde v8

**Files:**
- Modify: `src/content/hardware.ts` (SlotDef, HW_SLOTS → familles, `ARCH_SLOTS`, `slotsOf`, `ALL_PARTS`, `StyleOption.year`, `StyleDef.details`, `AUDIENCES[].detail`, `GAME_VERSION = 8`)
- Modify: `src/game/engine.ts` (`GameState.companyName`, `Style.detail?`, `createGame(name?)`)
- Modify: `src/game/save.ts` (migration, validation)
- Test: `tests/game.test.ts` (describe « lot 8 : atelier »)

**Interfaces:**
- Produces: `SlotId = 'cpu'|'ram'|'board'|'storage'|'gpu'|'sound'|'psu'|'battery'|'screen'|'io'` ; `SLOT_DEFS: Record<SlotId, SlotDef>` ; `ARCH_SLOTS: Record<ArchId, SlotId[]>` (OS : kernel/drivers/ui gardés via OS_SLOTS) ; `slotsOf(arch): SlotDef[]` ; `effortTotal(n: number): number` (= 2 n) ; `SlotDef.color` (jeton CSS `--fam-<id>`) ; `StyleOption.year?: number` ; `StyleDef.details: StyleOption[]` ; `AudienceDef.detail: string` ; `Style.detail?: string` ; `GameState.companyName: string` ; `createGame(name = 'Mon entreprise')`.

- [ ] Step 1: tests qui échouent : `slotsOf('portable').map(s=>s.id)` = `['cpu','ram','board','storage','screen','battery']` ; calc = `['cpu','ram','board','screen','battery']` ; os = `['kernel','drivers','ui']` ; chaque famille a ≥ 1 composant de 1970 (offert) et des années croissantes ; `createGame().companyName === 'Mon entreprise'` ; `createGame('Atari').companyName === 'Atari'` ; sauvegarde v7 → v8 : `companyName` « Mon entreprise », produit 3 pièces sur portable valide ; validation refuse `companyName` vide / 31 caractères, `style.detail` inconnu, `parts` de longueur 4 sur portable.
- [ ] Step 2: `npx vitest run` → FAIL attendus.
- [ ] Step 3: implémenter le contenu (familles de la spec, noms parodiques, fabriques `hw()` aux bases plus basses que cpu/ram) et la migration/validation (`parts.length` ∈ {slots, 3 si matériel}, `effort.length = parts.length`, somme `effortTotal(parts.length)`).
- [ ] Step 4: `npx vitest run && npx tsc --noEmit` → PASS (corriger les anciens tests qui attendaient la version 7).
- [ ] Step 5: commit `feat(lot8): familles de composants, esthétique datée, sauvegarde v8`.

### Task 2: Moteur (points, recherche, style, nom)

**Files:**
- Modify: `src/game/engine.ts`
- Test: `tests/game.test.ts`

**Interfaces:**
- Consumes: Task 1.
- Produces: `styleOptions(s: GameState, arch: ArchId): StyleDef` (filtré par `calYear`) ; `renameCompany(s, name): Result` ; `ResearchItem.slot?: string` (id de famille) et `ResearchItem.requires?: string` (id de recherche) ; `companyShares` libellé = `s.companyName`.

- [ ] Step 1: tests : `chooseHardware` sur portable exige 6 pièces et 12 crans ; Technique d'un produit 3 pièces identique avant/après ; `phasePoints` d'un produit 6 pièces = somme × 3/6 ; `research('part:<2e disquette>')` refusé « Il faut d'abord : … » tant que le précédent non fait ; v7 avec composant recherché sans prédécesseur → toujours `done` et dans `partsAvailable` ; `chooseStyle` refuse une option future et un détail inconnu ; `baseScore` : 4 accords sur 4 = même style qu'à 3/3 ; `renameCompany` : OK « Atari », refus `''`, `'   '`, 31 caractères, `'a\nb'` ; `companyShares` contient le nom.
- [ ] Step 2: `npx vitest run` → FAIL.
- [ ] Step 3: implémenter : `chooseHardware` (longueurs = `slotsOf(arch).length`, somme `effortTotal`) ; `phasePoints` facteur `3 / parts.length` ; `researchItems` sur toutes les familles (`requires` = composant non offert précédent de la famille, verrou si non recherché) ; `partsAvailable` inchangé ; `styleOptions` + `chooseStyle` (détail facultatif pour compat, mais l'UI l'envoie toujours) ; `unitCostOf` ajoute `detail.cost` ; `phasePoints` ajoute `detail.design` ; `baseScore` style normalisé ; `renameCompany` (log « L'entreprise s'appelle désormais X. ») ; `RESEARCH_IDS` sur toutes les familles.
- [ ] Step 4: `npx vitest run && npx tsc --noEmit` → PASS.
- [ ] Step 5: commit `feat(lot8): moteur des emplacements, prérequis, style daté et nom`.

### Task 3: Icônes et couleurs

**Files:**
- Modify: `src/ui/common/Icon.tsx`, `src/ui/game/game.css`, `src/ui/styles.css` (jetons)

**Interfaces:**
- Produces: icônes `cpu`, `ram`, `board`, `storage`, `speaker`, `power`, `screen`, `port`, `link` (+ `gpu`, `battery` existants) ; jetons `--fam-cpu … --fam-io`, `--fam-arch`, `--fam-up` en clair et sombre ; classe `.g-fam` (pastille teintée : fond `color-mix` 14 %, icône à la teinte).

- [ ] Step 1: redessiner les icônes de la grille 24 × 24 (trait 1,75, `round`) ; ajouter les nouvelles.
- [ ] Step 2: jetons couleur (contraste icône ≥ 3:1 sur la pastille, texte inchangé).
- [ ] Step 3: `npx tsc --noEmit && npm run build` → OK.
- [ ] Step 4: commit `feat(lot8): icônes redessinées et couleurs par famille`.

### Task 4: Interface

**Files:**
- Modify: `src/ui/game/Dialogs.tsx` (Composants : crans dynamiques, pastille de famille ; Esthétique : options datées, axe Détail, aperçu SVG des nouvelles formes/finitions/détails ; fenêtre « Nom de l'entreprise »)
- Modify: `src/ui/game/Office.tsx` (Recherche en arbre : filtres par famille, sections repliables, chaîne de nœuds reliés)
- Modify: `src/ui/game/GameApp.tsx`, `src/ui/game/useGameSession.ts` (nom dans l'en-tête, bouton qui ouvre la fenêtre de renommage ; champ nom à la nouvelle partie)
- Modify: `src/ui/game/game.css`

- [ ] Step 1: implémenter ; libellés visibles sur chaque champ, verbes d'action (« Renommer », « Commencer »).
- [ ] Step 2: `npx tsc --noEmit && npx vitest run && npm run build` → OK.
- [ ] Step 3: Playwright (`vite preview`) à 1280 et 375 px : Composants portable (6 emplacements), Esthétique (Détail), Recherche (arbre, filtre Stockage), renommage ; aucune largeur de page > viewport.
- [ ] Step 4: commit `feat(lot8): interface composants, esthétique, arbre de recherche et nom`.

### Task 5: Équilibrage, docs, version

**Files:**
- Modify: valeurs de `src/content/hardware.ts` si besoin ; `README.md`, `CHANGELOG.md`, `docs/feuille-de-route.md`, `package.json`, `src-tauri/tauri.conf.json`, `src-tauri/Cargo.toml` (0.17.0)

- [ ] Step 1: robot 40 ans (copie temporaire dans `tests/`) : sans investissement, 2000 dans [45,5 ; 61,5] M€ ; ajuster les coûts des nouvelles familles sinon.
- [ ] Step 2: docs + version 0.17.0 ; `npx vitest run && npm run build`.
- [ ] Step 3: contrôle données personnelles ; commit ; push.
