# Lot 18 — Six nouveaux produits : plan d'implémentation

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ajouter la console portable, l'appareil photo, le baladeur, la tablette, la montre et le casque VR, avec styles, aperçus, concurrents et équilibrage.

**Architecture:** Ce sont six nouvelles entrées de contenu. Le moteur reste générique, sans nouvelle règle. Les dessins vont dans `Preview.tsx` et `protoVolumes.ts`, les concurrents dans `rivals.ts`.

**Tech Stack:** TypeScript, React 19, Vitest, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-13-lot18-nouveaux-produits-design.md`

## Global Constraints

- Les ids sont `handheld`, `camera`, `player`, `tablet`, `watch` et `vr`. Années et lieux :
  - `handheld` : 1989, usine ;
  - `camera` : 1995, atelier ;
  - `player` : 2001, atelier ;
  - `tablet` : 2010, usine ;
  - `watch` : 2013, atelier ;
  - `vr` : 2016, campus.
- Emplacements et affinités (bureau / joueurs / créateurs / entreprises), `market` et `weeksMult` de départ :

  | id | Emplacements | Affinités | market | weeksMult |
  | --- | --- | --- | --- | --- |
  | handheld | cpu, ram, board, screen, sound, battery | 1/3/0/0 | 10 | 1.2 |
  | camera | cpu, ram, board, storage, screen, battery | 2/1/3/1 | 6 | 1 |
  | player | cpu, ram, board, storage, sound, battery | 3/2/2/0 | 12 | 1 |
  | tablet | cpu, ram, board, storage, screen, battery | 3/2/3/2 | 15 | 1.2 |
  | watch | cpu, ram, board, screen, battery, io | 2/1/1/1 | 8 | 1 |
  | vr | cpu, ram, board, gpu, screen, sound | 0/3/2/1 | 5 | 1.5 |

- Aucune nouvelle famille de composants, aucun nouveau public. `GAME_VERSION` reste 11.
- Toute date précise affichée dans un texte de jeu (`blurb`) doit être celle de la spec.
- Les options de base des styles (`tour`, `compact`, `rack`, `plastique`, `metal`, `alu`, `aucun`, `bandes`, `logo`) gardent les valeurs 0.17, comme pour les autres produits (test « lot 9 : vitrine »).
- Robot : trésorerie 2020 au plus +25 % par rapport à 0.26, aucune faillite.
- Pas de données personnelles dans le dépôt.

## Review Focus

- **Partie 0.26 en 2020 déjà au campus** : les 6 produits se débloquent ou se recherchent sans erreur au tick suivant. Test dans la tâche 1.
- **Casque VR vu depuis l'usine** : il est verrouillé avec « Il faut le campus. », dans la recherche comme dans la création. Test dans la tâche 1.
- **Formes de style cachées ou inconnues** : l'aperçu se rabat sur `generic`, sans planter. Test dans la tâche 2.
- **Concurrents sur une nouvelle architecture avant sa date** : aucune sortie avant `from`. Test dans la tâche 3.
- **375 px** : les fenêtres Nouveau produit et Esthétique restent lisibles avec 14 produits. Vérifié au navigateur, tâche 5.

---

### Task 1: Contenu et déblocage des six produits

**Files:**
- Modify: `src/content/hardware.ts` (`ArchId`, `ARCHS`, `ARCH_SLOTS`, `HW_STYLES`)
- Modify: `src/ui/common/Icon.tsx` (6 icônes, si aucune existante ne convient)
- Test: `tests/game.test.ts`, nouveau `describe('lot 18 : nouveaux produits')`

**Interfaces:** Produces : `ArchId` étendu avec les 6 ids. Les tâches 2 à 4 s'y appuient.

- [ ] **Step 1: Tests (RED).**
  - `it('chaque nouveau produit apparaît à son année, avec son lieu')` : pour chaque id, `archDef(id).year` et `.location` égalent les Global Constraints ; `archLock` à l'année − 1 renvoie « Apparaît en {année}. ».
  - `it('le casque VR demande le campus')` : à l'usine en 2016, avec assez de fans, `archLock(s, archDef('vr'))` vaut « Il faut le campus. », et l'item de recherche `arch:vr` est verrouillé.
  - `it('les emplacements des nouveaux produits sont valides')` : `slotsOf(id).map(s => s.id)` égale la liste des Global Constraints.
  - `it('chaque nouveau produit se développe de bout en bout')` : partie au bon lieu et à la bonne année (helper local, comme `rich`), `research` du produit, `startProduct`, phases avec `prefillHardware` et `prefillStyle`, puis une revue arrive (`status` `review` ou `market`).
  - `it('une partie 0.26 au campus en 2020 débloque les nouveaux produits')` : `validateSave` d'une sauvegarde v11 construite par le test, puis `tick` ; aucune erreur, et les produits sans recherche ou recherchables apparaissent dans `researchItems`.
  - Ajouter les 6 ids aux listes `HW` des tests existants (`tests/game.test.ts`, lot 9 ; `tests/garage.test.ts`).
- [ ] **Step 2: Run** `npx vitest run -t "lot 18"`. Expected: FAIL (ids inconnus).
- [ ] **Step 3: Implémenter.**
  - 6 entrées `ARCHS`. Valeurs de départ des champs libres :
    - `devCost` : handheld 1 200 000, camera 400 000, player 350 000, tablet 1 800 000, watch 500 000, vr 3 000 000 ;
    - `research` : 120 / 90 / 100 / 200 / 150 / 300 ;
    - `fans` : 8 000 / 5 000 / 10 000 / 25 000 / 30 000 / 60 000 ;
    - `rivals` : 30 / 15 / 25 / 40 / 20 / 10 ;
    - `marketShare` : 0.2 / 0.15 / 0.2 / 0.25 / 0.15 / 0.1 ;
    - `unitMult` : 1.
  - `ARCH_SLOTS` et `HW_STYLES` : options de base, plus 2 à 4 options propres datées par produit, par exemple « Écran rétroéclairé » ou « Molette tactile ».
  - Icônes : réutiliser une icône existante quand elle convient ; sinon un tracé simple de 24 px.
- [ ] **Step 4: Run** `npx tsc -b && npx vitest run`. Expected: tout vert.
- [ ] **Step 5: Commit** `feat(contenu): six nouveaux produits (portable de jeu, photo, baladeur, tablette, montre, casque VR)`.

### Task 2: Aperçus 2D et volumes de prototype

**Files:**
- Modify: `src/ui/game/Preview.tsx` (une fonction de dessin par produit et des `case` dans `drawingOf`)
- Modify: `src/ui/game/protoVolumes.ts` (`RECIPES` pour les 6 ids, cas `generic`)
- Test: `tests/preview.test.ts`

- [ ] **Step 1: Tests (RED).** `it('lot 18 : chaque forme des nouveaux produits a son propre dessin')`. Pour chaque id et chaque forme visible :
  - `renderToStaticMarkup(Preview)` contient au moins un `<rect` ;
  - le SVG diffère de celui du dessin `generic` de la même forme (comparer à `arch: 'os'` ou à un test sur une marque propre, par exemple un attribut `data-arch`) ;
  - `protoVolumes(id, forme)` renvoie au moins un volume, et un volume composé (plus d'un) pour la forme `tour`.

  Plus `it('forme inconnue : repli générique')` : forme `'zzz'`, sans exception.
- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implémenter** les dessins dans le style existant : boîtes `Box`, encre `INK`, cadre 160×120.
  - Console portable : écran et croix directionnelle.
  - Appareil photo : objectif rond.
  - Baladeur : molette.
  - Tablette : grand écran.
  - Montre : bracelet.
  - Casque VR : visière et sangle.

  Chaque dessin a une variante par forme. Les recettes de volume suivent `phone` et `laptop`.
- [ ] **Step 4: Run** `npx tsc -b && npx vitest run`. Expected: vert.
- [ ] **Step 5: Commit** `feat(aperçu): dessins et prototypes des six nouveaux produits`.

### Task 3: Concurrents

**Files:**
- Modify: `src/content/rivals.ts`
- Test: `tests/game.test.ts`

- [ ] **Step 1: Tests (RED).** `it('lot 18 : les concurrents sortent les nouveaux produits à leur date')` :
  - `COMPANIES` contient :
    - Nintendou `handheld` 1989 « Jeu Garçon » ;
    - Sonix `camera` 1996 ;
    - Pomme `player` 2001 « jePod », `tablet` 2010 « jePad », `watch` 2015 « jeMontre » ;
    - Samsong `tablet` 2011 ;
    - nouvelle entreprise `oculeux` « Oculeux », dès 2016, `vr`.
  - Simulation : partie avec `startYear` 1988, 3 ans de `tick` : une sortie `handheld` de Nintendou apparaît, et aucune avant 1989.
- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implémenter.** Entrées `archs` ajoutées aux entreprises existantes, et `oculeux` (`quality` 7.5, `every` 60, `to: null`).

  `validateSave` accepte déjà tout id de `COMPANIES`. Vérifier que les filiales (lot 16) n'y voient pas de problème : `acquirePrice` est générique.
- [ ] **Step 4: Run** `npx tsc -b && npx vitest run`. Expected: vert.
- [ ] **Step 5: Commit** `feat(concurrents): modèles parodiques des nouveaux produits`.

### Task 4: Équilibrage au robot

- [ ] **Step 1.**
  - Copier le robot du lot 16 (`$SP/zz-bal16.test.ts`) en `tests/zz-bal18.test.ts`, temporaire, jamais commité.
  - Le robot choisit parmi tous les produits disponibles.
  - Rapport par produit : nombre de sorties, note moyenne, ventes.
  - Lancer une fois sur 0.26 (`git stash` ou ancienne version de `ARCHS` via variable d'environnement) et une fois sur la branche.
- [ ] **Step 2.** Régler `market`, `devCost`, `research` et `fans` des 6 produits jusqu'à ce que :
  - chaque nouveau produit soit sorti au moins une fois ;
  - la trésorerie 2020 soit au plus +25 % ;
  - il n'y ait aucune faillite.

  Noter chaque passage dans le journal.
- [ ] **Step 3: Run** `npx vitest run`. Expected: vert. Puis supprimer `tests/zz-*`.
- [ ] **Step 4: Commit** `balance(produits): réglage au robot des six nouveaux produits`.

### Task 5: Vérifs navigateur, docs, version 0.27.0

- [ ] **Step 1: Playwright (scratchpad)**, à 1280 et 375 px, sur une partie au campus en 2016 avec tous les produits débloqués :
  - Nouveau produit : les 14 produits sont listés, sans débordement ;
  - lancer un casque VR, puis Composants et Esthétique : aperçu visible, 0 erreur console.

  Faire des captures pour l'utilisateur.
- [ ] **Step 2: Docs.**
  - CHANGELOG `## [0.27.0]` ;
  - README : tableau des produits, avec les 6 lignes et leur année ;
  - feuille de route « Lot 18 … (fait, 0.27) » avec la table du robot ;
  - spec : section « Résultat » ;
  - sources des dates dans la feuille de route.
- [ ] **Step 3: Version 0.27.0** dans `package.json`, `package-lock.json` (2 lignes), `src-tauri/Cargo.toml` et `src-tauri/Cargo.lock`.
- [ ] **Step 4: Run** `node scripts/check-version.mjs && npm test && npx tsc -b && npm run build && cargo test --manifest-path src-tauri/Cargo.toml`, puis le contrôle des données personnelles.

  Expected: tout vert, aucune donnée personnelle trouvée.
- [ ] **Step 5: Commit + push** `docs: lot 18 nouveaux produits, version 0.27.0`.
