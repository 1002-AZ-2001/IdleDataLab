# Lot 69 — Nettoyage et outils

Demande : « Nettoyage et outils ». Rien ne doit changer pour le joueur : ni l'écran, ni l'équilibre, ni les sauvegardes (v23).

Statut : validé et réalisé.

## Constat

- `src/game/engine.ts` compte 3 218 lignes et 295 déclarations. 81 fichiers l'importent.
- `src/ui/game/game.css` compte 3 111 lignes, rangées dans l'ordre des lots.
- 11 outils ont une version plus récente. `npm audit` ne signale aucune faille.
- Aucune fonction du moteur ne dépend d'elle-même en passant par une autre. Un découpage sans lien circulaire est donc possible.

## 1. Le moteur

| Approche | Pour | Contre |
| --- | --- | --- |
| **A : des fichiers par thème, `engine.ts` garde la liste publique (retenue)** | Les 81 fichiers qui l'importent ne bougent pas ; code déplacé tel quel, vérifiable ligne à ligne | Un fichier de liste à tenir à jour |
| B : des fichiers par thème, chaque import réécrit | Pas de liste | 81 fichiers modifiés pour rien, relecture difficile |
| C : réécrire le moteur par morceaux | Code peut-être plus court | Mélange déplacement et changements : risque pour l'équilibre et les sauvegardes |

Les fichiers vont dans `src/game/engine/`. Essai fait sur le graphe réel des appels : 27 fichiers, aucun cycle.

| Fichier | Contenu | Lignes environ |
| --- | --- | --- |
| `state` | types, copie de l'état, écritures au grand livre et au journal | 335 |
| `format` | argent, nombres, dates | 65 |
| `lookup` | lectures simples : produits, lieux, employés, clients | 70 |
| `phases`, `parts`, `bonus` | phases, composants et coûts, bonus | 15, 75, 45 |
| `research`, `develop` | recherche ; création d'un produit, points et notes | 125, 295 |
| `sale`, `flaws`, `market` | sortie et retrait ; défauts et rappels ; public et demande | 90, 85, 65 |
| `rivals`, `events` | concurrents, filiales et gammes ; événements du marché | 185, 100 |
| `contracts`, `shows` | contrats ; campagnes, salons et tournées | 135, 145 |
| `career`, `projects`, `bourse`, `platform` | jalons, investissements et routes ; grands chantiers ; bourse ; plateformes et exclusivités | 265, 60, 90, 120 |
| `people`, `move`, `create` | équipe ; déménagement ; nouvelle partie | 70, 45, 65 |
| `stats`, `distress`, `archive`, `news` | statistiques ; redressement et faillite ; archives du grand livre ; messages lus | 125, 50, 50, 30 |
| `tick` | la semaine | 115 |

- `engine.ts` ne contient plus que la liste nommée de ce qu'il exporte aujourd'hui, ni plus ni moins : 231 noms. Les fonctions internes ne deviennent pas publiques.
- Un fichier de `engine/` importe ses voisins directement, jamais `engine.ts`.
- La règle [`import/no-cycle`](https://oxc.rs/docs/guide/usage/linter/rules/import/no-cycle) d'oxlint entre dans la CI : un lien circulaire fait échouer le lint. Essai fait : aucun cycle aujourd'hui, et un cycle ajouté exprès est bien signalé.

## 2. Les styles

`game.css` devient une liste de 18 `@import` vers `src/ui/game/css/`. Vite réunit ces fichiers à la construction ([documentation](https://vite.dev/guide/features)).

Les lignes gardent leur ordre : en CSS, déplacer une règle peut changer l'écran. Essai fait : le fichier construit est identique octet pour octet. Contrepartie : les fichiers suivent l'ordre actuel, donc un thème peut encore toucher deux fichiers.

Ensuite, dans un commit séparé, les règles mortes partent. Dix classes ne sont écrites nulle part dans le code : `g-arch-cost`, `g-axis-val`, `g-design`, `g-effort`, `g-h3-sub`, `g-pip`, `g-pips`, `g-points`, `g-res-group`, `g-tech`. Les classes composées à l'exécution (`is-tech`, `is-design`, `g-deal-design`) restent.

## 3. Les outils

| Outil | Avant | Après |
| --- | --- | --- |
| `typescript` | 7.0.2 | 7.1.2 |
| `vite` | 8.4.0 | 8.4.6 |
| `@vitejs/plugin-react` | 6.3.0 | 6.4.0 |
| `oxlint` (version fixe) | 1.96.0 | 1.99.0 |
| `jsdom` | 31.0.1 | 31.3.0 |
| `fake-indexeddb` | 6.2.8 | 6.2.9 |
| `@tauri-apps/cli` | 2.13.0 | 2.13.1 |
| `@types/node` | 26.6.11 | 26.6.12 |
| `@types/react` | 19.3.3 | 19.3.4 |

Essai fait dans une copie : 862 tests, lint et construction réussis, sans avertissement. L'écran est identique au pixel près au garage, à l'atelier, à l'usine et au campus. [TypeScript 7.1](https://devblogs.microsoft.com/typescript/announcing-typescript-7-1/) est plus strict sur certains types génériques : aucun cas dans ce projet.

**`three` et `@types/three` restent en 0.187** (choix de l'utilisateur). La 0.188 ajoute des reflets aux lumières `AmbientLight` et `HemisphereLight` ([guide de migration](https://github.com/mrdoob/three.js/wiki/Migration-Guide)), et la scène utilise les deux. Mesuré : de 2 à 7 % des pixels changent nettement, les couleurs vives pâlissent. Elle aura son propre lot, avec un réglage des lumières.

## Version

Pas de nouvelle version, comme au lot 49 : le joueur ne verrait aucune différence. Le changement partira avec le lot suivant. `release.yml` ne publie rien tant que la version a déjà son tag.

## Hors périmètre

- `Dialogs.tsx` (1 077 lignes) et `Preview.tsx`.
- Les bibliothèques Rust de l'application de bureau : des mises à jour existent aussi, mais elles touchent l'application installée et demandent leurs propres essais.
- L'avertissement `Buffer()` de `actions/download-artifact@v8`, à corriger par ses auteurs.

## Preuves attendues

1. **Lignes** : hors imports et mots `export`, les lignes de l'ancien `engine.ts` et celles des nouveaux fichiers sont les mêmes, au nombre près.
2. **Noms publics** : la même liste avant et après.
3. **Parties** : le robot joue les mêmes parties avant et après, et les sauvegardes finales sont identiques.
4. **Vitesse** : une semaine ne prend pas plus de 3 % de temps en plus, et le fichier livré ne grossit pas de plus de 1 %.
5. **Styles** : le CSS construit est identique octet pour octet après le découpage. Après le retrait des règles mortes, l'écran est identique au pixel près.
6. Tests, lint et construction : code de sortie 0, aucun avertissement.

# Plan

## Tâche 1 — Outils

- [x] Enregistrer les références sur le code actuel : parties du robot, temps par semaine, taille des fichiers, images des quatre lieux et des onglets.
- [x] Mettre à jour les neuf outils. Vérifier que `three` n'a pas bougé et qu'`oxlint` garde une version fixe.
- [x] Tests, lint, construction, images : aucune différence. Commit.

## Tâche 2 — Moteur

- [x] `tests/engine-files.test.ts` (nouveau), écrit d'abord et vu en échec : `engine.ts` ne contient que des réexports, aucun fichier de `engine/` n'importe `engine.ts`, aucun ne dépasse 400 lignes.
- [x] Créer les 27 fichiers par un script qui déplace le code sans le réécrire, puis la liste publique de `engine.ts`.
- [x] Ajouter `import/no-cycle`. Vérifier qu'un cycle ajouté exprès fait échouer le lint, puis le retirer.
- [x] Preuves 1 à 4. Tests, lint, construction. Commit.

## Tâche 3 — Styles

- [x] Créer les 18 fichiers dans l'ordre actuel. Comparer le CSS construit : identique. Adapter les deux fichiers de test qui lisent `game.css`, sans changer ce qu'ils vérifient. Commit.
- [x] Retirer les dix classes mortes. Ajouter un test, vu en échec avant le retrait : chaque classe des styles du jeu est écrite dans le code, ou figure dans la courte liste des classes composées.
- [x] Images des quatre lieux et des onglets, à 375 et 1 280 px : identiques. Commit.

## Tâche 4 — Livraison

- [x] Feuille de route, résultats et écarts dans ce document, relecture complète.
- [ ] Bilan montré à l'utilisateur, puis PR.

## Résultats

| Preuve | Résultat |
| --- | --- |
| Lignes du moteur, hors imports, titres de section et `export` | 2 807 avant, 2 807 après, les mêmes |
| Noms publics | 231, la même liste |
| Actions au hasard sur les deux moteurs, quatre parties de départ | 3 370 semaines, environ 13 000 actions et 190 000 lectures : aucun écart |
| Calcul d'une semaine (2019, 2060, 2090) | de 0,1 à 0,2 % de plus : dans le bruit |
| Fichier principal livré | 369 Ko au lieu de 377, grâce aux outils |
| CSS construit après le découpage | identique octet pour octet |
| CSS construit après le retrait des règles mortes | 56,1 Ko au lieu de 57,4 |
| Écran : huit onglets, quatre fenêtres, 375 et 1 280 px | 96 fichiers (images et HTML), aucune différence |
| Scène 3D : garage, atelier, usine, campus | aucun pixel différent |
| Tests | 866, sans avertissement ; lint et construction aussi |

## Écarts avec le plan

- **Bruit d'image.** Quatre fenêtres ont une barre animée derrière elles : l'ancienne version ne donne pas toujours la même image d'un passage à l'autre. Jusqu'à 40 pixels d'écart y sont acceptés ; leur HTML, lui, est identique.
- **Actions couvertes.** Le comparateur a fait réussir 35 des 36 actions du jeu. La levée de fonds en bourse ne l'est que par les tests.
- **Comparateur.** Il remplit la caisse pour essayer plus d'actions. Les parties finales ne sont donc pas valides au sens du grand livre, des deux côtés de la même façon.
