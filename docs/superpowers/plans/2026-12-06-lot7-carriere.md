# Lot 7 — Carrière : plan d'implémentation

> **Pour les agents :** sous-skill requis : superpowers:executing-plans (exécution native, choix du joueur sur les lots précédents). Les étapes utilisent des cases `- [ ]`.

**But :** ajouter environ 25 jalons de carrière récompensés et 7 investissements de prestige (prix + entretien), visibles dans un onglet « Carrière ». Version 0.16.0, sauvegarde v7.

**Architecture :**
- Contenu dans `src/content/career.ts`.
- État : `GameState.milestones` et `GameState.investments`.
- Logique pure dans `src/game/engine.ts`, section « Carrière (lot 7) ». Les bonus passent par `bonus()`, qui sert déjà aux améliorations de recherche.
- Interface : nouvel onglet `Career` dans `Office.tsx`, bandeau `.g-news` partagé avec les concurrents.

**Pile :** TypeScript, React 19, Vite 8, Vitest.

**Spec :** `docs/superpowers/specs/2026-12-06-lot7-carriere-design.md`

## Contraintes globales

- Le moteur reste pur et déterministe. Chaque écriture du grand livre a un id unique. Rien n'avance quand le jeu est fermé.
- Les valeurs d'équilibrage vont dans `src/content/career.ts`.
- `GAME_VERSION = 7`. Une sauvegarde v1 à v6 se charge. Migration testée.
- Aucune fenêtre ne bloque le temps à cause d'un jalon : `nextAction` et `waitingDecision` ignorent `'milestone'`.
- On garde au plus `CAREER.news` = 3 nouvelles de jalon.
- Entretien ≈ 0,1 % du prix par semaine.
- Aucun débordement à 320 px. Animations coupées avec « réduire les animations ».
- Pas de données personnelles dans les fichiers publiés : contrôle avant chaque commit (commande gardée hors du dépôt).

## Points d'attention de la revue

1. **Partie v6 chargée.** Les jalons déjà vrais sont marqués `retro`, sans argent ni fans ni inbox. Un `tick` juste après ne les redonne pas. Test : T2 « migration v6 ».
2. **Achat → arrêt → rachat.** Les ids du grand livre restent uniques (`inv:<id>`, puis `inv:<id>:2`) et la sauvegarde reste valide. Test : T3 « rachat ».
3. **Plus assez d'argent pour l'entretien.** L'entretien est prélevé quand même, et la trésorerie peut passer sous zéro comme avec le loyer. `bankrupt` est inchangé. Test : T3 « entretien sans argent ».
4. **Jalon atteint par un clic.** Par exemple le premier investissement, ou 1 M€ en caisse juste après une vente de contrat. Il est visible tout de suite, sans attendre la semaine suivante. Test : T3 « jalon par action ».
5. **Plusieurs jalons la même semaine.** Chaque jalon reçoit sa récompense une seule fois. On garde au plus 3 nouvelles. Test : T2 « plusieurs jalons ».

---

### Task 1: contenu, état, sauvegarde v7

**Fichiers :**
- Créer : `src/content/career.ts`
- Modifier :
  - `src/content/hardware.ts` : `GAME_VERSION = 7`, `UpgradeEffect` gagne `'rp' | 'review'` ;
  - `src/game/engine.ts` : types, `createGame` ;
  - `src/game/save.ts` : migration, validation.
- Test : `tests/game.test.ts`, nouveau `describe('lot 7 : carrière')`.

**Interfaces :**
- Produit :
  - `MilestoneDef { id: string; label: string; blurb: string; group: MilestoneGroup; target: number; reward: { cash?: number; fans?: number } }`, avec `MilestoneGroup = 'produits' | 'argent' | 'fans' | 'marche' | 'entreprise' | 'gammes' | 'investissements'`.
  - `MILESTONE_GROUPS: { id: MilestoneGroup; label: string }[]`.
  - `MILESTONES: MilestoneDef[]`.
  - `InvestmentDef { id: string; label: string; blurb: string; price: number; upkeep: number; effect: UpgradeEffect; value: number; location: LocationId; year?: number; fans?: number }`.
  - `INVESTMENTS: InvestmentDef[]`.
  - `CAREER = { news: 3 }`.
  - Dans `engine.ts` :
    - `GameState.milestones: { id: string; week: number; retro?: boolean }[]` ;
    - `GameState.investments: string[]` ;
    - `GameState.bought: Record<string, number>` : nombre d'achats par investissement, pour les ids uniques ;
    - `InboxItem.kind` gagne `'milestone'` ;
    - `LedgerEntry.kind` gagne `'investissement'`.

Le champ `bought` est un choix du constructeur. Il évite de relire le grand livre pour trouver le suffixe d'un rachat. À valider : entiers ≥ 1, clés connues.

- [ ] **Étape 1 : écrire les tests qui échouent.**
  - `'contenu du lot 7'` : ids de `MILESTONES` uniques ; ids de `INVESTMENTS` uniques ; entre 20 et 30 jalons et 7 investissements ; chaque `upkeep` vaut `Math.round(price / 1000)` à 10 % près ; chaque groupe de `MILESTONE_GROUPS` a au moins un jalon.
  - `'createGame : carrière vide'` : `milestones` vaut `[]`, `investments` vaut `[]`, `bought` vaut `{}`, version 7.
  - `'migration v6'` : une partie v6 a 1 produit sorti et 150 000 € en caisse. Après `validateSave`, `ok` est vrai et la version vaut 7. `milestones` contient `{ id: 'premier-produit', retro: true }` et `{ id: 'cash-100k', retro: true }`. Le grand livre n'a aucune écriture `ms:` et `investments` vaut `[]`.
  - `'sauvegarde : carrière invalide refusée'` : refus pour un jalon inconnu, un jalon en double, un investissement inconnu et `bought` négatif.
- [ ] **Étape 2 :** `npx vitest run tests/game.test.ts -t "lot 7"` échoue (import manquant).
- [ ] **Étape 3 : écrire `career.ts`** avec les tableaux de la spec.
  - Ids des jalons :
    - produits : `premier-produit`, `produits-10`, `produits-50`, `note-8`, `note-9`, `note-10` ;
    - argent : `cash-100k`, `cash-1m`, `cash-10m`, `cash-100m` ;
    - fans : `fans-10k`, `fans-100k`, `fans-1m` ;
    - marché : `part-25`, `part-50`, `archs-5` ;
    - entreprise : `atelier`, `usine`, `equipe-10`, `recherches-25`, `contrats-10`, `stands-5` ;
    - gammes : `gamme-3`, `gamme-5`, `gamme-rep-8` ;
    - investissements : `invest-1`, `invest-tous`.
  - Ids des investissements : `bureau-etudes`, `labo-rd`, `centre-design`, `boutiques`, `usine-auto`, `siege`, `musee`, avec les prix, entretiens et effets de la spec. Les récompenses sont un premier jet, réglé en tâche 5.
  - Mettre à jour les types, `createGame` et la migration v6 → v7 : `investments: []`, `milestones: []`, `bought: {}`.
  - Validation `checkWorld` :
    - `milestones` : id connu et unique, `week` entier entre 1 et 100 000, `retro` booléen ou absent ;
    - `investments` : id connu et unique ;
    - `bought` : objet, clés connues, entiers ≥ 1 ;
    - kind inbox `'milestone'`.
  - `validateSave` accepte `[1..6, GAME_VERSION]`. Lire `from = o.world.version` avant `migrate`. Si `from < 7`, faire `world.milestones = retroMilestones(world)` après `checkWorld`. `retroMilestones` vient de la tâche 2 : pour cette étape, une fonction locale qui renvoie `[]` suffit, et le test de migration passe en tâche 2.
- [ ] **Étape 4 :** `npx vitest run` : tout passe, sauf `'migration v6'` (attendu en T2). `npx tsc -b` est propre.
- [ ] **Étape 5 : commit** `feat(lot7): contenu carrière, état et sauvegarde v7`.

### Task 2: jalons (moteur)

**Fichiers :** `src/game/engine.ts` (section « Carrière (lot 7) » avant « Statistiques »), `src/game/save.ts`, `tests/game.test.ts`.

**Interfaces :**
- Consomme : T1 (`MILESTONES`, `CAREER`, `GameState.milestones`).
- Produit :
  - `milestoneProgress(s: GameState, id: string): { value: number; target: number }` ;
  - `milestoneReached(s, id): boolean`, qui vaut `value >= target` ;
  - `checkMilestones(n: GameState): void` : mute `n`, à appeler sur un clone ;
  - `retroMilestones(s: GameState): GameState['milestones']` ;
  - `milestoneNews(s): InboxItem[]`, la plus récente d'abord ;
  - `nextMilestone(s): { def: MilestoneDef; value: number; target: number } | null`, le non atteint au plus fort ratio ;
  - `archShares(s): Map<ArchId, number>`, part par architecture sur `RIVAL.shareWeeks` semaines.

Sources de `milestoneProgress`. Chaque valeur ne lit que des données gardées.

| Jalons | Source |
| --- | --- |
| produits sortis | `status` `market` ou `retired` |
| notes | meilleure `score` des produits sortis, `target` 8, 9 ou 10 |
| argent | `s.cash` |
| fans | `s.fans` |
| `part-25`, `part-50` | max de `archShares` × 100 |
| `archs-5` | nombre d'architectures distinctes des produits sortis |
| `atelier`, `usine` | rang du lieu (`garage` 0, `atelier` 1, `usine` 2), `target` 1 ou 2 |
| `equipe-10` | `staff.length` |
| `recherches-25` | `researched.length` |
| `contrats-10` | écritures du grand livre dont l'id finit par `:paie` |
| `stands-5` | écritures du grand livre dont l'id finit par `:stand` |
| gammes | max de `count` et de `reputation` dans `linesFor(s)`, × 10 pour la réputation, `target` 80 |
| `invest-1` | `investments.length` |
| `invest-tous` | `investments.length`, `target` `INVESTMENTS.length` |

`archShares` : pour chaque semaine de la fenêtre, et pour chaque architecture où tu as vendu, part = tes unités / (tes unités + `history.rivals`). Le champ `history.rivals` est le même sur tous tes produits de l'architecture cette semaine-là : le compter une fois. Faire la moyenne pondérée par les unités totales.

- [ ] **Étape 1 : écrire les tests qui échouent.**
  - `'premier produit : jalon, récompense, nouvelle'` : sortir un PC avec `buildPc` puis `releaseProduct`.
    - `milestones` contient `premier-produit` avec `week === s.week`.
    - Le grand livre a `ms:premier-produit` égal à `reward.cash` (si défini).
    - Une entrée inbox `'milestone'` existe.
    - `nextAction(s).kind` n'est pas `'inbox'` à cause d'elle.
    - `waitingDecision` est inchangé.
  - `'une seule récompense'` : après `ticks(s, 5)`, une seule écriture `ms:premier-produit` et une seule entrée dans `milestones` pour cet id.
  - `'plusieurs jalons'` : un état avec `cash` à 2 000 000 € (via une écriture du grand livre de test qui garde la trésorerie cohérente) et `fans` à 20 000.
    - Après un `tick` : `cash-100k`, `cash-1m` et `fans-10k` sont atteints.
    - `milestoneNews(s).length` ≤ 3.
    - `validateSave(makeSave(s, 0)).ok` est vrai.
  - `'progression'` : `milestoneProgress(newGame(), 'cash-1m')` vaut `{ value: START_CASH, target: 1_000_000 }`. `nextMilestone(newGame())` n'est pas null.
  - `'migration v6'` (de T1) passe.
- [ ] **Étape 2 :** les tests échouent.
- [ ] **Étape 3 : implémenter.**
  - `checkMilestones` : pour chaque jalon non atteint dont la condition est vraie :
    - push `{ id, week: n.week }` ;
    - si `cash`, `post(n, \`ms:${id}\`, cash, 'vente', \`Jalon · ${label}\`)` ;
    - ajouter les fans ;
    - `log` ;
    - si `CAREER.news` nouvelles de jalon existent déjà, retirer la plus ancienne, puis `inbox(n, 'milestone', \`ms:${id}\`, \`Jalon atteint : ${label}\`, [récompense lisible])`.
  - Appels :
    - dans `tick`, juste avant `n.week += 1` ;
    - à la fin de `releaseProduct`, `moveTo`, `hire`, `research` et `acceptContract` ;
    - `bookShow` et `buyInvestment` l'appelleront en T3.
    - Le `week` d'un jalon est la semaine courante.
  - `nextAction` exclut `'milestone'` comme `'rival'`. `waitingDecision` n'en tient pas compte (rien à changer).
  - `retroMilestones` : jalons vrais → `{ id, week: s.week, retro: true }`.
- [ ] **Étape 4 :** `npx vitest run` passe. `npx tsc -b` est propre.
- [ ] **Étape 5 : commit** `feat(lot7): jalons de carrière`.

### Task 3: investissements (moteur)

**Fichiers :** `src/game/engine.ts`, `tests/game.test.ts`.

**Interfaces :**
- Consomme : T1, T2 (`checkMilestones`).
- Produit :
  - `investmentLock(s, def: InvestmentDef): string | null`. Messages :
    - « Il faut l’atelier. » ou « Il faut l’usine. » ;
    - « Apparaît en AAAA. » ;
    - « Il faut N fans. » ;
    - `null` si l'investissement est disponible.
  - `buyInvestment(s, id): Result`. Erreurs :
    - « Investissement inconnu. » ;
    - « Déjà acquis. » ;
    - le message de `investmentLock` ;
    - « Pas assez d’argent. »
  - `stopInvestment(s, id): Result`. Erreur « Investissement inactif. ».
  - `weeklyUpkeep(s): number`.
  - `bonus(s, effect)` additionne aussi `INVESTMENTS` actifs.

- [ ] **Étape 1 : écrire les tests qui échouent.**
  - `'achat'` :
    - mettre l'état à l'atelier avec `cash` suffisant (via une écriture de test du grand livre) ;
    - `buyInvestment(s, 'bureau-etudes')` : ok ; `cash` baisse du prix ; le grand livre a `inv:bureau-etudes` de kind `'investissement'` ;
    - `investments` contient `bureau-etudes` ; `bonus(s, 'dev')` monte de 0,10 ;
    - le jalon `invest-1` est atteint tout de suite (jalon par action).
  - `'refus'` :
    - au garage → « Il faut l’atelier. » ;
    - un second achat → « Déjà acquis. » ;
    - sans argent → « Pas assez d’argent. » ;
    - id inconnu → « Investissement inconnu. ».
  - `'entretien'` : après un `tick`, une écriture `w<semaine>:entretien` égale à `-weeklyUpkeep(s)`. Aucune écriture d'entretien sans investissement.
  - `'entretien sans argent'` : `cash` est juste au-dessus du prix, on achète, puis `ticks(s, 30)` passe sans erreur. La trésorerie peut être négative et `validateSave` reste ok.
  - `'arrêt et rachat'` :
    - `stopInvestment` retire de `investments` ; `bonus` revient ; aucun remboursement ;
    - le rachat écrit `inv:bureau-etudes:2` et `bought['bureau-etudes'] === 2` ;
    - la sauvegarde est valide.
  - `'effets rp et review'` :
    - avec `labo-rd`, `researchPerWeek(s).staff` vaut `round(base × 1,25)` ;
    - avec `centre-design`, chaque note de test d'un produit sorti est ≥ la note sans investissement, sur une même graine (comparer deux états identiques sauf `investments`).
- [ ] **Étape 2 :** les tests échouent.
- [ ] **Étape 3 : implémenter.**
  - L'entretien va dans `tick` après les salaires : `if (up) post(n, \`w${n.week}:entretien\`, -up, 'charges', \`Entretien · ${k} investissement(s)\`)`.
  - `'rp'` : dans `researchPerWeek`, multiplier `staff` et `dev` par `1 + bonus(s, 'rp')`, arrondis. Dans `tick`, l'ajout `r` par produit utilise la même multiplication. Garder la somme cohérente avec `researchPerWeek(n).dev`.
  - `'review'` : dans `review()`, `v = clamp(1, 10, Math.round(score + bonus(n, 'review')) + off)`.
  - Appeler `checkMilestones` dans `buyInvestment` et `bookShow`.
- [ ] **Étape 4 :** `npx vitest run` passe. `npx tsc -b` est propre.
- [ ] **Étape 5 : commit** `feat(lot7): investissements de prestige`.

### Task 4: interface Carrière et bandeau

**Fichiers :**
- `src/ui/game/Office.tsx` : `OfficeTab` gagne `'carriere'`, onglet après Marché, composant `Career`.
- `src/ui/game/GameApp.tsx` : bandeau.
- `src/ui/game/Dialogs.tsx` : kicker « Jalon ».
- `src/ui/game/game.css`.

**Interfaces :** consomme `milestoneProgress`, `nextMilestone`, `milestoneNews`, `rivalNews`, `investmentLock`, `buyInvestment`, `stopInvestment`, `weeklyUpkeep`, `MILESTONES`, `MILESTONE_GROUPS` et `INVESTMENTS`.

- [ ] **Étape 1 : onglet `{ id: 'carriere', label: 'Carrière', icon: <icône existante> }`.** Prendre l'icône dans `IconName` : `'star'` si elle existe, sinon `'trophy'`, et passer Marché sur `'chart'`. Le choix exact revient au constructeur, sans doublon visible.
- [ ] **Étape 2 : composant `Career`.**
  - Bloc « Prochain jalon » : libellé, barre `value/target`, récompense.
  - Section « Jalons », par groupe :
    - ligne atteinte : « ✓ libellé · mois année », plus « (avant la 0.16) » si `retro` ;
    - ligne à faire : libellé, `num(value)/num(target)` et barre.
  - Section « Investissements », une ligne par investissement :
    - nom, blurb, prix, « entretien X €/sem. » ;
    - bouton « Investir » (désactivé avec la raison si `investmentLock` renvoie un texte, ou si l'argent manque) ;
    - si l'investissement est actif, bouton « Arrêter ». Il ouvre une confirmation qui nomme l'investissement : « Arrêter <nom> ? Le prix payé n'est pas remboursé. », avec les boutons « Arrêter <nom> » et « Garder ».
  - Pied : « Entretien total : X € par semaine. »
- [ ] **Étape 3 : bandeau.** `GameApp` affiche la plus récente de `[...rivalNews(s), ...milestoneNews(s)]` triées par id inbox décroissant (ordre de création). Il garde « (+N) » et la croix `ack`. Le kicker de `InboxDialog` vaut « Jalon » pour `'milestone'`.
- [ ] **Étape 4 : vérification navigateur.**
  - `npm run build`, `npx vite preview --port 8080 --strictPort`.
  - Script Playwright `l7.cjs` dans le scratchpad, à 1280, 375 et 320 px :
    - ouvrir le bureau, onglet Carrière ;
    - sortir un produit : bandeau « Jalon atteint » ;
    - investir avec une sauvegarde chargée qui a assez d'argent ;
    - arrêter avec la confirmation.
  - Attendu : aucun débordement horizontal (`scrollWidth ≤ clientWidth`), aucune erreur console.
- [ ] **Étape 5 :** `npx vitest run`, `npx tsc -b`, `npm run lint` si le script existe. Commit `feat(lot7): onglet Carrière et bandeau des jalons`.

### Task 5: équilibrage, documentation, poussée

**Fichiers :** `src/content/career.ts` (chiffres), `README.md`, `CHANGELOG.md` (`[Non publié]`), `docs/feuille-de-route.md`, et le test temporaire `tests/zz-bal7.test.ts` (supprimé avant le commit).

- [ ] **Étape 1 : bot 30 et 40 ans.**
  - Repartir du bot du lot 6 (`zz-bal6.test.ts` du scratchpad), avec la même stratégie de gamme.
  - Il investit dès qu'un achat laisse au moins 26 semaines de charges en caisse, dans l'ordre du prix.
  - Mesurer : argent en 2000 et en 2010, jalons atteints en 2000, date d'achat de chaque investissement, part des récompenses de jalons dans l'argent de 2000.
- [ ] **Étape 2 : régler** prix, entretiens, effets et récompenses jusqu'aux cibles de la spec :
  - argent en 2000 ≥ 48,9 M€, et en 2010 > un bot sans investissement ;
  - tous les investissements achetés avant 2010 ;
  - récompenses < 5 % de l'argent de 2000 ;
  - 15 à 20 jalons en 30 ans, avec `note-10`, `fans-1m` et `part-50` rares ou absents.
- [ ] **Étape 3 : docs.**
  - README : paragraphe « Carrière ».
  - CHANGELOG `[Non publié]`.
  - Feuille de route : « Lot 7 — Carrière (fait, 0.16) », avec les chiffres du bot.
- [ ] **Étape 4 :** `npx vitest run`, `npx tsc -b`, `npm run build`. Contrôle des données personnelles (hors dépôt). Commit `feat(lot7): équilibrage et documentation`. `git push -u origin claude/relaxed-carson-b6ogyz`.
- [ ] **Étape 5 :** demander au joueur l'accord pour la PR 0.16.0 (montée de version : `package.json`, `package-lock.json`, `src-tauri/Cargo.toml`, `Cargo.lock`, CHANGELOG `[0.16.0]`). Y ajouter la clé publique `src-tauri/updater-key.pub` si le joueur l'a fournie.
