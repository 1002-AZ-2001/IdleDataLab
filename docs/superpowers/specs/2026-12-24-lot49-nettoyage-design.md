# Lot 49 — Nettoyage technique

Demande : « Nettoyage technique ». Rien ne doit changer pour le joueur : ni l'écran, ni l'équilibre, ni les sauvegardes (v21).

## Constat

- `src/ui/game/Office.tsx` compte 1 925 lignes et contient les huit onglets du bureau. Les onglets ne partagent qu'une dizaine de petites pièces.
- `npm run lint` affiche 14 avertissements, tolérés. Un vrai problème nouveau s'y noierait.
- La feuille de route garde une section « Lots 22 à 24 — à faire », alors que ces trois lots sont livrés (0.31 à 0.33).

## Approches

| Approche | Pour | Contre |
|---|---|---|
| **A : un fichier par onglet, code déplacé tel quel (retenue)** | Vérifiable ligne à ligne, risque faible | Les gros onglets restent longs (environ 320 lignes) |
| B : découper et réécrire les composants | Code plus court | Mélange déplacement et changements, difficile à relire |
| C : corriger seulement le lint | Très court | Le gros fichier reste |

## 1. Découpage

`Office.tsx` garde la fenêtre et ses onglets (`Office`, `OfficeTab`, `TABS`, `TAB_GUIDE`). Le reste va dans `src/ui/game/office/` :

| Fichier | Contenu |
|---|---|
| `format.ts` | `score1`, `weeklyAverage`, `yearAt`, `restLabel`, `othersLabel` |
| `parts.tsx` | `Bars`, `BarDatum`, `productBars`, `Need`, `Skill`, `GoalBar` |
| `ProductCards.tsx` | `ProductCards` |
| `Stats.tsx` | `Stats`, `SalesHistory`, `Income`, `ProductTitle`, `ARCHIVE_PAGE` |
| `Company.tsx` | `Company`, `Logistics` |
| `Bourse.tsx` | `Bourse` |
| `Research.tsx` | `Research`, `ResearchRow`, `ResearchFamily`, `upFamily` |
| `Contracts.tsx` | `Contracts`, `DealBar`, `SIZE_LABEL`, `dealText` |
| `Journal.tsx` | `Journal` |
| `Game.tsx` | `Game` |
| `Market.tsx` | `Market`, `Acquisitions`, `MarketShares` |
| `Career.tsx` | `Career`, `Megaprojects`, `AchievementsGrid`, `CareerSummaryCard`, `AudienceChallenge`, `goalValue` |

- Aucun fichier n'importe `Office.tsx` depuis `office/` (pas de cycle). Si un onglet a besoin du type `OfficeTab`, il l'importe en `import type`.
- `GameApp.tsx` et les tests importent chaque composant depuis son nouveau fichier. Pas de réexport.

## 2. Avertissements du lint

Trois corrections réelles :

- `updates.tsx`, compte à rebours : `done.current` est écrit pendant le rendu, ce que React déconseille. L'écriture passe dans un effet. La valeur affichée quand il est arrêté est calculée au lieu d'être remise à zéro dans un effet (2 avertissements).
- `Scene3D.tsx` : `onArt` devient stable (`useCallback`) et entre dans les dépendances des affiches.
- `Desk.tsx` : `pose` devient stable et entre dans les dépendances.

Neuf cas voulus, gardés avec un commentaire d'exception sur la ligne, qui dit pourquoi :

- `Scene3D.tsx` : la caméra de three.js se modifie directement (3) ; `V` change chaque semaine, le recadrage suit ses bornes (1).
- `updates.tsx` : l'installation automatique part d'un effet (1).
- `GameApp.tsx` : relance du fil de la semaine, ouverture d'une décision, et les deux dépendances des bulles (4).

Un cas de test : `react/globals` est désactivé pour `tests/**`, où une sonde sort volontairement la session du composant (1).

Ensuite, `npm run lint` devient `oxlint --deny-warnings --report-unused-disable-directives` : tout nouvel avertissement, ou toute exception devenue inutile, fait échouer la CI.

## 3. Feuille de route

La section « Lots 22 à 24 — à faire » est supprimée. Les trois sections « fait » restent.

## Version

Pas de nouvelle version. Le joueur ne verrait aucune différence, et une release lui proposerait une mise à jour pour rien. Le changement partira avec le lot suivant. `release.yml` ne publie que si la version n'a pas encore de tag.

## Hors périmètre

`engine.ts` (3 038 lignes), `game.css` (3 204), `Preview.tsx` (1 099) et `Dialogs.tsx` (1 050) ne bougent pas. Chacun mérite sa propre décision.

## Preuves attendues

1. **Lignes** : hors imports et mots `export`, les lignes de l'ancien `Office.tsx` et celles des nouveaux fichiers sont les mêmes, au nombre près.
2. **Rendu** : le HTML des huit onglets est identique avant et après, partie de robot de 2011 et partie neuve.
3. Tests, lint et construction : code de sortie 0. Pas d'erreur dans le navigateur, en 3D comme en 2D.

# Plan

## Tâche 1 — Découpage

- [x] Enregistrer le HTML de référence des huit onglets pour les deux parties, avant tout changement.
- [x] Créer les 12 fichiers par déplacement, réduire `Office.tsx`, mettre à jour les imports de `GameApp.tsx` et des 9 fichiers de test.
- [x] Comparer les lignes, puis le HTML : aucune différence. Lancer tests, lint, construction. Commit.

## Tâche 2 — Lint

- [x] `tests/countdown.test.ts` (nouveau), écrit et vert sur le code actuel : départ à `AUTO_RESTART_SECONDS`, une seconde de moins par seconde, « Plus tard » arrête tout, l'action part une seule fois et avec la dernière fonction reçue, un arrêt puis une reprise repart du début sans montrer l'ancienne valeur.
- [x] Corriger `updates.tsx`, `Scene3D.tsx` et `Desk.tsx`. Le test reste vert.
- [x] Ajouter les exceptions commentées, la règle des tests et la commande stricte. `npm run lint` : 0 avertissement, code 0. Vérifier qu'un avertissement ajouté exprès donne un code différent de 0.
- [x] Navigateur : scène 3D avec affiches et employés, déplacement de la caméra gardé après une semaine de jeu, aucune erreur. Commit.

## Tâche 3 — Documentation et PR

- [x] Feuille de route : section périmée retirée, entrée « Lot 49 ». CHANGELOG inchangé (pas de version).
- [x] Vérifications complètes, relecture du diff, PR.

## Points à surveiller

- Un import de type transformé en import réel crée un cycle entre `Office.tsx` et un onglet.
- `useCallback` avec une dépendance qui change chaque semaine relancerait les effets chaque semaine : `onArt` dépend des affiches visibles, `pose` des bureaux.
- Le compte à rebours ne doit pas partir deux fois en mode strict de React.

## Résultats

- Lignes : 1 746 avant, 1 752 après. Seuls des commentaires diffèrent (4 titres de section retirés, 10 titres de fichier ajoutés).
- HTML : 16 captures identiques à l'octet près, listes ouvertes comprises.
- Écart avec le plan : le test du compte à rebours n'était pas vert sur l'ancien code. Il a montré que l'action partait deux fois en mode strict, donc en développement seulement. Corrigé.
- `onArt` dépend des identifiants des affiches, pas de `m.posters`, recréé chaque semaine.

Sources : [useRef, React](https://react.dev/reference/react/useRef), [set-state-in-effect, React](https://react.dev/reference/eslint-plugin-react-hooks/lints/set-state-in-effect), [ligne de commande d'oxlint](https://oxc.rs/docs/guide/usage/linter/cli).
