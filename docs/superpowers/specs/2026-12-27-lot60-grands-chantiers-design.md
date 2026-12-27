# Lot 60 : les six grands chantiers en pièces ouvertes (0.67.0)

Spec et plan d'exécution dans le même document.

## But

Les six grands chantiers sont les achats les plus chers du jeu, et les derniers petits blocs gris de la carte : 2,8 à 4 cases de côté, contre 8 × 5 pour le musée. Ce lot en fait de vraies pièces ouvertes et meublées, reliées au bâtiment, et montre leur construction étape par étape.

## Choix du joueur

- Les six grands chantiers deviennent des pièces ouvertes, à la même échelle que le reste.
- La construction se voit par étapes : le terrain et la grue, puis les murs, puis les meubles et les machines à la fin.

## Ce que voit le joueur

### Les pièces, 6,3 × 5,4 cases chacune (environ 7 × 6 m)

Une vraie fonderie ou un vrai centre de données sont immenses. Chaque pièce en montre une salle, à l'échelle des personnages.

| Chantier | Lieu | Ce qu'il y a dedans |
| --- | --- | --- |
| Fonderie de puces | Usine | Salle blanche : zone de gravure éclairée en jaune, machines blanches, rail au plafond avec ses boîtes de plaques, sas vitré et combinaisons |
| Fondation | Usine | Salle de classe : tables et ordinateurs, tableau, bibliothèque, carte du monde |
| Centre de données | Usine | Deux rangées de baies avec leurs voyants, chemins de câbles, climatisation, poste de surveillance |
| Laboratoire d'IA | Campus | Grand écran avec un réseau de neurones, serveurs de calcul, bras robot à l'entraînement, bureaux |
| Campus monumental | Campus | Atrium : grand arbre, escalier, fontaine, maquette du campus et accueil des visiteurs |
| Constellation de satellites | Campus | Satellite en montage, panneaux solaires ouverts, mur de suivi avec la Terre, antenne |

### La construction

| Avancement (part payée) | Ce qu'on voit |
| --- | --- |
| Moins d'un tiers | Terrain creusé, barrières, engin et grue |
| D'un tiers à deux tiers | Dalle, murs bruts et échafaudage, grue |
| Au-delà de deux tiers | Murs finis, caisses et matériel emballé, grue |
| Terminé | La pièce complète, sans grue |

Un chantier en pause garde son étape et montre un panneau de pause, comme aujourd'hui.

### La carte

- Les six pièces forment une seule rangée derrière le bâtiment, le long d'un nouveau couloir. Un passage relie ce couloir aux bureaux, juste à gauche de la halle.
- Chaque chantier a une place fixe. À l'usine, les trois disponibles occupent le milieu de la rangée.
- L'aéroport recule de 10 cases pour laisser la place, même sans chantier : il ne se déplace donc jamais en cours de partie. La vue « Carte » montre un peu plus de terrain.
- La description lue par les lecteurs d'écran cite les chantiers terminés et ceux en cours.

### Effet sur la vue « Ensemble »

Mesuré avec le calcul de cadrage du jeu, tout débloqué, largeur × profondeur en cases :

| Lieu | Aujourd'hui | Une rangée | Deux rangées |
| --- | --- | --- | --- |
| Usine | 77,8 × 76,3 | 77,8 × 81,3 | 77,8 × 85,6 |
| Campus | 87 × 85 | 87 × 91,2 | 87 × 97,6 |

### Sources

- Baie informatique : 600 × 1 200 mm au sol et 1 998 mm de haut, d'après [Oracle](https://docs.oracle.com/cd/E19657-01/html/E29153/z40000211396213.html).
- Lumière jaune : la résine photosensible réagit aux courtes longueurs d'onde, que cet éclairage filtre, d'après [ce brevet](https://image-ppubs.uspto.gov/dirsearch-public/print/downloadPdf/11569420).
- Satellite : corps d'environ 1,3 m sur 1 m et panneaux de 5 m d'envergure, d'après la fiche d'un [satellite OneWeb](https://keeptrack.space/satellite/48780).
- Ces trois pages ont été lues par un résumé de recherche, pas en entier. Le reste (rail au plafond, mobilier, engins) est un choix de dessin.

## Approches étudiées

1. **Une rangée derrière le bâtiment, étapes communes aux six (retenue).** Un modèle par pièce finie, et un seul jeu de modèles pour le chantier : terrain, murs bruts, murs finis avec caisses, grue. La vue s'agrandit de 7 % en profondeur et ne s'élargit pas.
2. Deux rangées de trois. Plus compact en largeur, mais la vue s'agrandit de 12 à 15 % et le bâtiment paraît plus petit.
3. Quatre étapes propres à chaque chantier. Plus varié, mais 24 modèles au lieu de 10, pour des états temporaires.

## Règles techniques

- Nouveau fichier `chantiers.glb`, attendu avant l'affichage seulement si la partie montre au moins un chantier ; sinon il se charge en arrière-plan. S'il manque, la scène s'arrête et propose de se relancer, comme pour les autres modèles.
- L'étape se calcule dans `map.ts`, pur et testé, depuis `paid` et `status`. `siteBoxes.ts` et l'ancien dessin en blocs sont retirés.
- Le nouveau couloir n'existe que si un chantier est lancé, et ne va que jusqu'aux pièces présentes.
- Plafonds : 20 Mo pour tous les modèles (7,8 aujourd'hui) ; 8 000 triangles par pièce ; 5 000 pour chaque étape, grue comprise ; 900 000 triangles et 230 appels de dessin par image au campus avec tout débloqué (776 000 et 203 aujourd'hui).
- Moteur, coûts, durées, effets et sauvegarde inchangés (v22). Aucune dépendance ajoutée.

## Hors du lot

- Des personnages dans ces pièces, des pièces cliquables, une grue qui tourne.
- De nouveaux chantiers ou de nouveaux effets.

## Points à surveiller

- Rien ne se touche : pièces, couloirs, arbres, halle et aéroport, avec n'importe quels chantiers, à chaque étape.
- La halle cache le sol derrière elle sur environ 3,5 cases : les pièces doivent rester visibles au-dessus de son mur.
- Lancer un chantier en jeu ne doit ni afficher l'écran de chargement, ni déplacer une pièce déjà là. La vue s'agrandit au premier chantier, comme pour un achat de pièce.
- Un chantier terminé dans une partie existante s'affiche fini dès l'ouverture.
- Le coin de la grue reste dans le cadre.

## Plan

### Tâche 1 : places et étapes

- [ ] `tests/sites.test.ts` et `tests/map.test.ts`, en échec d'abord : place fixe, étape selon l'avancement, pause, couloirs qui se rejoignent, aucun recouvrement, pièces visibles derrière la halle, description.
- [ ] `map.ts` et `sceneModel.ts` : rangée, couloir, passage, aéroport reculé ; commit avec la tâche 2.

### Tâche 2 : modèles et dessin

- [ ] `tests/models.test.ts`, en échec d'abord : dix parties à leur taille, baies et satellite à l'échelle, plafonds.
- [ ] `modeles.py` : six pièces, trois étapes et la grue ; images relues.
- [ ] `models.ts`, `Outside.tsx` et `SceneView.tsx` ; `siteBoxes.ts` retiré ; commit.

### Tâche 3 : vérifications et livraison

- [ ] Navigateur, à 375 et 1 280 px : chaque étape, pause, lancement d'un chantier en jeu, tout débloqué, 3D allégée, déménagements, modèle absent puis relance.
- [ ] Relevé des appels de dessin et des triangles, comparé à la 0.66.
- [ ] Version 0.67.0, CHANGELOG, feuille de route, README, relecture complète, PR.
