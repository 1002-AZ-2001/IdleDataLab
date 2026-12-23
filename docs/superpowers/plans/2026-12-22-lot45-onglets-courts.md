# Lot 45 — Onglets plus courts : plan d'implémentation

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** montrer d'abord ce qui demande une action dans Recherche, Statistiques et Marché, et replier le reste.

**Architecture:** deux composants partagés dans `src/ui/game/Fold.tsx`, un pli natif (`Fold`) et une liste limitée (`ShortList`). Les trois onglets les utilisent sans changer de place ni de données. Le moteur n'est pas touché.

**Tech Stack:** TypeScript 7, React 19, Vitest 5 (jsdom), CSS, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-22-lot45-onglets-courts-design.md`

## Global Constraints

- Aucun changement dans `src/game` ni `src/content`, sauvegarde v20.
- À 375×812, partie de robot de 2011 : Statistiques et Marché ≤ 6 écrans, Recherche ≤ 8.
- Zones à déplier ajoutées ou modifiées : 44 px de haut au moins.
- Toute information d'aujourd'hui reste accessible en un appui de plus au maximum.
- Plis natifs `<details>`, sans animation ; un pli ne se referme pas après une action.
- Textes au tutoiement. Version 0.53.0 dans les 4 fichiers de version.
- Avant chaque commit : la vérification locale des données personnelles (décrite dans le HANDOFF) ne sort rien.

## Review Focus

1. Action dans un pli ouvert (solder, rechercher, changer la commission) : le pli reste ouvert → tests Tasks 2, 3 et 4.
2. Scandale, rappel ou produit remplacé dans une fiche fermée : visible dans le titre → test Task 3.
3. Partie neuve : aucun onglet vide ni pli à « 0 » → tests Tasks 2, 3 et 4.
4. Produit retiré alors que sa fiche est ouverte : elle change de place dans la liste sans ouvrir ni fermer les autres → clé `p.id`, test Task 3.
5. Singuliers et zéros : « 1 acquise », pas de « 0 à venir », pas de bouton « Voir tout » pour 5 lignes ou moins → tests Tasks 1 et 2.

---

### Task 1: Composants partagés

**Files:**
- Create: `src/ui/game/Fold.tsx`
- Modify: `src/ui/game/game.css`
- Test: `tests/fold.test.ts`

**Interfaces:**
- Produces:
  - `Fold(props: { title: ReactNode; children: ReactNode; open?: boolean; className?: string; style?: CSSProperties }): JSX.Element` — `<details>` ; `open` n'est que l'état de départ, ensuite le joueur décide.
  - `ShortList<T>(props: { items: readonly T[]; limit?: number; more: string; render(item: T): ReactNode; className?: string }): JSX.Element` — `limit` 5 par défaut ; bouton `Voir les {n} {more}` puis `Réduire`, avec `aria-expanded` ; pas de bouton si `items.length <= limit`.

- [ ] **Step 1: Write the failing tests** : `garde l'état choisi quand le parent se redessine` (ouvrir, redessiner avec le même `open={false}` puis avec `open={true}` : l'état du joueur reste) ; `limite à 5, puis montre tout et réduit` (12 éléments : 5 lignes, bouton « Voir les 12 gammes », clic → 12 et `aria-expanded="true"`, clic → 5, même bouton) ; `pas de bouton pour 5 lignes`.
- [ ] **Step 2: Run** `npx vitest run tests/fold.test.ts` — Expected: FAIL (module absent).
- [ ] **Step 3: Implement**. Style : reprendre celui de `.g-tree > summary` (chevron, curseur), `min-height: 2.75rem`.
- [ ] **Step 4: Run** la même commande — Expected: PASS.
- [ ] **Step 5: Commit** `feat(onglets): pli et liste limitée partagés`.

### Task 2: Recherche

**Files:**
- Modify: `src/ui/game/Office.tsx` (`Research`, exportée pour les tests)
- Test: `tests/short-tabs.test.ts`

**Interfaces:**
- Consumes: `Fold`.
- Produces: `export function Research(props: { session: GameSession; readOnly: boolean })`.

- [ ] **Step 1: Write the failing tests** (session de test : `{ world, run }`) :
  - `les recherches possibles d'abord, les autres dans un pli` : dans une famille qui a les deux, les lignes possibles sont hors du pli `.g-others`, les autres dedans ; titre du type « 3 autres : 2 acquises, 1 à venir ».
  - `accorde et omet les zéros` : « 1 autre : 1 acquise », jamais « 0 ».
  - `étiquettes utiles` : seulement « À rechercher », « Tout », les familles avec une recherche possible et la famille choisie.
  - `famille sans recherche possible` : ses lignes sont visibles directement sous « Tout ».
  - `formation repliée avec une équipe, message visible sans équipe`.
  - `une recherche faite garde les plis ouverts`.
- [ ] **Step 2: Run** `npx vitest run tests/short-tabs.test.ts` — Expected: FAIL.
- [ ] **Step 3: Implement** selon la section Recherche de la spec.
- [ ] **Step 4: Run** la même commande — Expected: PASS.
- [ ] **Step 5: Commit** `feat(recherche): les recherches possibles d'abord`.

### Task 3: Statistiques

**Files:**
- Modify: `src/ui/game/Office.tsx` (`Stats`, exportée), `src/ui/game/game.css`
- Test: `tests/short-tabs.test.ts`

**Interfaces:**
- Consumes: `Fold`.
- Produces: `export function Stats(...)`, mêmes propriétés qu'aujourd'hui.

Titre d'une fiche : icône, nom, note ; à droite, unités de la dernière semaine (`362/sem`) ou « terminé », puis bénéfice. Alertes courtes à côté du nom : « Scandale », « Rappelé », « Remplacé ». Année, public, prix et remise passent en première ligne du contenu.

- [ ] **Step 1: Write the failing tests** :
  - `le produit en vente le plus récent est ouvert, les autres fermés` ; `seul produit, même retiré : ouvert`.
  - `le titre fermé donne note, ventes, bénéfice et alerte` (produit en scandale, produit retiré).
  - `solder ou retirer ne change pas les plis` : ouvrir la 2e fiche, redessiner avec la remise puis avec le statut retiré → elle reste ouverte, les autres ne bougent pas.
  - `filiales repliées avec nombre et total par semaine`.
  - `partie neuve` : message et bouton « Nouveau produit » visibles, aucun pli.
- [ ] **Step 2: Run** `npx vitest run tests/short-tabs.test.ts` — Expected: FAIL.
- [ ] **Step 3: Implement**. Le résumé « Ventes par semaine » passe aussi à 44 px de haut.
- [ ] **Step 4: Run** la même commande — Expected: PASS.
- [ ] **Step 5: Commit** `feat(statistiques): une ligne par produit`.

### Task 4: Marché

**Files:**
- Modify: `src/ui/game/Platforms.tsx`, `src/ui/game/Office.tsx` (`Market`, exportée), `src/ui/game/game.css`
- Test: `tests/platforms-ui.test.ts`, `tests/short-tabs.test.ts`

**Interfaces:**
- Consumes: `Fold`, `ShortList`.

- [ ] **Step 1: Write the failing tests** :
  - `une seule plateforme : ouverte ; plusieurs : fermées, avec commission, catalogue et commissions par an dans le titre`.
  - `changer la commission garde le pli ouvert`.
  - `gammes triées par réputation, 5 puis toutes` : sans réputation en dernier.
  - `dernières sorties : 5 puis toutes`.
- [ ] **Step 2: Run** `npx vitest run tests/platforms-ui.test.ts tests/short-tabs.test.ts` — Expected: FAIL.
- [ ] **Step 3: Implement**.
- [ ] **Step 4: Run** `npx vitest run && npx tsc -b && npx oxlint` — Expected: tout vert, aucun nouvel avertissement.
- [ ] **Step 5: Commit** `feat(marché): plateformes, gammes et sorties en court`.

### Task 5: Navigateur, docs, version

**Files:**
- Modify: `CHANGELOG.md`, `docs/feuille-de-route.md`, `README.md` si besoin, les 4 fichiers de version

- [ ] **Step 1: Browser check** (Playwright, 375×812 et 1280×800) sur la partie de robot de 2011 et une partie neuve : longueurs contre les objectifs, zones à déplier ≥ 44 px, pas de défilement horizontal, un pli s'ouvre au clavier, une action garde le pli ouvert, aucune erreur du jeu. Captures relues, puis envoyées. Objectif raté : revoir la mise en page, sans cacher les recherches possibles.
- [ ] **Step 2: Docs** : CHANGELOG `## [0.53.0]`, feuille de route « Lot 45 — Onglets plus courts (0.53) » avec les mesures avant et après, version 0.53.0.
- [ ] **Step 3: Run** `npx vitest run`, `npx tsc -b`, `npx oxlint`, `npm run build` — Expected: tout vert.
- [ ] **Step 4: Commit** `chore: version 0.53.0, docs du lot 45`.
