# Lot 19 — Une scène intérieure plus vivante (0.28.0)

## Intention

L'utilisateur veut améliorer fortement la carte, c'est-à-dire la scène du bureau. Elle doit avoir plus de détails, et l'usine doit être plus réaliste dans sa disposition. Il a retenu 4 idées et les a réparties sur 2 lots :

- **Lot 19, l'intérieur** (ce document) :
  - flux réel de l'usine ;
  - postes par métier ;
  - décor qui suit l'époque.
- **Lot 20, l'extérieur** :
  - campus en plusieurs bâtiments ;
  - cour et parking ;
  - investissements et filiales visibles.

Le but est que l'entreprise ait l'air vivante, et que le joueur voie ce qui s'y passe sans ouvrir de fenêtre.

## Décisions de l'utilisateur

- Découpage en 2 lots, l'intérieur d'abord.
- La 3D dessine les éléments en détail. La 2D dessine les mêmes éléments en blocs simples. Les deux lisent le même modèle (`sceneOf`), donc la 2D de repli ne perd aucune information.

## Ce qui change

### 1. Usine en flux réel (usine et campus)

La chaîne actuelle devient un parcours lisible, de l'arrivée des composants au départ des produits :

1. **Réception** : palettes de composants près d'une porte.
2. **Assemblage** : la chaîne actuelle.
3. **Banc de test** : une table, un écran et une lampe verte ou rouge.
4. **Emballage** : une table et une pile de cartons.
5. **Quai** : une porte de quai. Un camion est garé à l'extérieur, dans l'ouverture, quand il y a eu des ventes la semaine précédente.

Le modèle fixe le nombre de cartons sur la pile selon les unités vendues la semaine précédente : 0 carton sans vente, 1 dès 1 unité, 2 dès 100, 3 dès 1 000.

Quand l'animation est permise (`shouldAnimate`, préférence de réduction des mouvements), un carton glisse sur le convoyeur. Sinon, les cartons restent posés.

### 2. Postes par métier

Le fondateur garde son bureau. Chaque employé reçoit un poste selon son métier :

- **Ingénieur Technique**, si sa Technique est au moins égale à son Design : établi électronique avec fer à souder et oscilloscope.
- **Ingénieur Design**, si son Design dépasse sa Technique : table à dessin inclinée et écran.
- **Chercheur** : paillasse de labo avec microscope.

Les places restent celles d'aujourd'hui. Seul le mobilier change. Le libellé pour le lecteur d'écran dit le poste, par exemple « Marie, poste électronique ».

### 3. Décor qui suit l'époque

Le modèle donne une époque d'écrans :

| Écrans | Période | Repère |
| --- | --- | --- |
| Cathodiques verts | avant 1984 | règle existante |
| Cathodiques couleur | 1984 à 2003 | |
| Plats | dès 2004 | en 2004, les écrans plats dépassent pour la première fois les cathodiques dans les ventes mondiales de moniteurs ([Tom's Hardware / DisplaySearch](https://www.tomshardware.com/news/desktop-lcds-outsold-crts-quarter,447.html), [TV Technology](https://www.tvtechnology.com/miscellaneous/lcd-monitors-surpass-crts-in-q3-2004-displaysearch-reports)) |

Il donne aussi des accessoires décoratifs par décennie (années 70 à 2010). Aucun ne s'affiche avec une date dans le jeu, ce sont des choix de décor :

- **Téléphone de bureau** : à cadran dans les années 70, à touches des années 80 aux années 2000, smartphone posé sur le bureau dans les années 2010.
- **Plantes** : dès l'atelier.
- **Distributeur d'eau** : dès l'usine.
- **Affiche murale** : couleurs et motif selon la décennie.

## Non-objectifs

- Rien qui relève du lot 20 : extérieur, bâtiments, investissements visibles, filiales.
- Aucun changement de règles, d'équilibrage ou de sauvegarde (`GAME_VERSION` reste 11).
- Pas de déplacement des personnages d'un poste à l'autre.

## Anti-objectifs

- La 3D ne doit pas calculer quand rien ne bouge. Les cartons ne s'animent que quand `shouldAnimate` est vrai.
- Les petites pièces ne doivent pas être encombrées. Le garage garde le fondateur seul, avec le décor de son époque, sans flux.
- Pas de régression de lisibilité. Les 3 cibles cliquables (bureau, établi, mur) restent atteignables et visibles.

## Approches considérées

- **A. Étendre `sceneOf`** avec `flow`, `station` par bureau, `era` et `props`, puis dessiner en 3D détaillée et en 2D simple. **Retenue** : un seul modèle testé, cohérent avec le lot 15.
- **B. Tout calculer dans `Scene3D`.** Écartée : la 2D de repli divergerait, et ce serait moins testable.
- **C. Images toutes faites (sprites).** Écartée : le projet dessine tout en code.

## Choix laissés au constructeur

- Positions exactes des stations dans `LAYOUT.usine` et `LAYOUT.campus`. Elles doivent rester dans la pièce, sans chevaucher bureaux, établi ou mur. Si l'usine manque de place, la pièce peut s'agrandir d'une case.
- Formes et couleurs des meubles.
- Pour les plantes et l'affiche : forme simple, dans le style existant.

## Vérification

- **Tests unitaires du modèle** :
  - poste par rôle et par Technique/Design ;
  - époque d'écrans à 1983, 1984, 2003 et 2004 ;
  - accessoires par décennie ;
  - flux absent au garage et à l'atelier, présent à l'usine et au campus ;
  - cartons à 0, 1, 99, 100, 999 et 1 000 unités ;
  - camion seulement avec des ventes ;
  - stations dans la pièce et sans chevauchement (boîtes englobantes) ;
  - `shouldAnimate` inchangé sans vente.
- **Navigateur**, captures à 1280 px pour chaque lieu (garage, atelier, usine, campus) et 3 époques (1978, 1995, 2015), en 3D et en 2D :
  - aucune erreur console ;
  - à 375 px, pas de débordement.

## Résultat (0.28.0)

- Modèle : 7 tests (postes, places, époques, accessoires, flux, cartons et camion, boîtes sans chevauchement). La chaîne est raccourcie : usine de 2,4 à 8,6, campus de 2,4 à 9,7. Le camion est garé dehors, contre le quai.
- 3D : nouvelles pièces `Flow.tsx` et `Props.tsx`, mobilier par poste et écrans d'époque dans `Desk.tsx`. L'étagère du fond cède la place à la réception.
- 2D : mêmes éléments en blocs, vue élargie pour le camion. L'animation CSS du carton se met en pause avec le temps et s'arrête si l'on réduit les animations (vérifié : position inchangée, `animation-name: none`).
- Navigateur : 6 parties de test, 3 cibles présentes partout, aucun débordement ni erreur console.
