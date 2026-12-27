# Lot 60 : un seul bâtiment à étages (0.67.0)

Spec et plan d'exécution dans le même document. Elle remplace la première version du lot 60, qui rangeait les six grands chantiers en ligne derrière les bureaux.

## But

Les pièces achetées sont aujourd'hui dispersées autour des bureaux et reliées par des couloirs. Ce lot les réunit dans un seul bâtiment, avec un étage par spécialité. Deux flèches, en haut et en bas, choisissent l'étage ouvert. La halle de production reste à côté.

## Choix du joueur

- Un seul bâtiment pour tout, sauf l'usine, d'après son croquis : des niveaux empilés et deux flèches.
- Les bureaux de l'équipe sont au rez-de-chaussée.
- Un étage apparaît au premier achat d'une de ses pièces.
- Deux lots : le bâtiment et les huit pièces existantes maintenant, puis les six grands chantiers.

## Ce que voit le joueur

### Les étages

| Niveau | Nom | Pièces | Lot |
| --- | --- | --- | --- |
| Rez-de-chaussée | Bureaux | L'équipe, comme aujourd'hui | 60 |
| 1 | Recherche | Laboratoire R&D, bureau d'études, centre de design, salle de réunion (campus) | 60 |
| 2 | Public | Siège, musée, boutique, cafétéria (campus) | 60 |
| 3 | Technologie | Fonderie, centre de données, laboratoire d'IA, satellites | 61 |
| 4 | Prestige | Fondation, campus monumental | 61 |

- L'ordre est fixe. Si l'étage public est acheté avant la recherche, il est le premier étage ; la recherche se glisse ensuite dessous. Le nom de l'étage est toujours écrit, pas seulement son numéro.
- La salle de réunion et la cafétéria viennent avec le campus : ses deux étages existent donc dès l'arrivée.
- Une place pas encore achetée reste un sol nu.
- Le garage et les bureaux sans pièce achetée ne changent pas : ni étage, ni flèche.

### L'étage ouvert

- Un seul étage est ouvert à la fois. Ceux du dessous montrent leur façade en brique, avec des fenêtres et une bande de la couleur de l'étage. Ceux du dessus sont cachés.
- Les flèches sont au bord droit de la scène, avec le nom de l'étage entre les deux. Chaque flèche fait au moins 44 px, marche au clavier et se désactive au dernier niveau. Un lecteur d'écran annonce le nouvel étage.
- La partie s'ouvre sur le rez-de-chaussée. Acheter une pièce ouvre son étage. L'étage ouvert n'est pas enregistré.
- Le bouton de vue « Bureaux » devient « Bâtiment » : il cadre l'étage ouvert. Les flèches gardent la vue et le zoom en cours ; dans la vue « Bâtiment », le cadrage suit l'étage.
- Les bureaux, l'établi et les personnages ne se dessinent et ne se cliquent qu'au rez-de-chaussée. La halle et les véhicules restent visibles à tous les étages.

### Le bâtiment

- Chaque étage fait 14 × 11 cases (environ 15 × 12 m) et 2,7 cases de haut. Quatre pièces de 6 × 5 y tiennent, avec un passage au milieu.
- À l'atelier et à l'usine, les bureaux sont plus petits. Le bâtiment garde leurs deux bords ouverts, à droite et devant, et dépasse derrière et à gauche, là où se trouvaient les couloirs. Le trottoir et le parking ne bougent pas.
- Les cloisons entre les pièces sont basses, pour voir celles du fond. Les murs extérieurs gardent leur hauteur.
- Les anciens couloirs disparaissent, sauf le passage entre le bâtiment et la halle. Des arbres prennent la place libre.
- Les grands chantiers gardent leurs blocs derrière le bâtiment jusqu'au lot 61.

### Effet sur la vue « Ensemble »

Mesuré avec le calcul de cadrage du jeu, toutes les pièces achetées et sans chantier, largeur × profondeur en cases :

| Lieu | Aujourd'hui | Bâtiment à étages |
| --- | --- | --- |
| Atelier (2 niveaux) | 34,8 × 46,3 | 29,1 × 47,8 |
| Usine (3 niveaux) | 77,8 × 71,4 | 77 × 76,5 |
| Campus (3 niveaux) | 87 × 81 | 87 × 75,5 |

La halle fixe la largeur à l'usine et au campus. À l'usine, la vue est donc un peu plus haute qu'aujourd'hui ; au campus, elle est un peu plus serrée.

## Approches étudiées

1. **Étages empilés, façade pour ceux du dessous (retenue).** C'est le croquis du joueur. On voit la hauteur du bâtiment, et un seul étage est dessiné en entier. Une maquette avec les vrais modèles a été montrée.
2. Étage ouvert toujours posé au sol. Le cadrage ne bouge jamais, mais le bâtiment n'a plus de hauteur et ne grandit pas.
3. Tous les étages visibles, écartés les uns des autres. On voit tout d'un coup, mais la vue doit être très haute et chaque pièce devient minuscule sur téléphone.

## Règles techniques

- Places, étages présents et façades se calculent dans `map.ts`, pur et testé. L'étage ouvert est un état de l'interface, dans `GameApp.tsx`, borné quand la partie change.
- Les cadres « Ensemble » et « Carte » contiennent le bâtiment entier, quel que soit l'étage ouvert : la vue ne saute pas quand on change d'étage.
- `annexes.glb` : huit pièces reprises avec leurs cloisons basses, plus une façade de rez-de-chaussée et une façade d'étage. Le modèle du sol d'étage aussi.
- Un modèle absent arrête la scène et propose de la relancer, comme aujourd'hui.
- Plafonds : 12 000 triangles par pièce, 3 000 par façade, 20 Mo pour tous les modèles (7,8 aujourd'hui). Au campus avec tout débloqué, la vue « Ensemble » ne doit pas dépasser celle de la 0.66 (775 536 triangles et 203 appels de dessin), à aucun étage.
- Moteur, prix, effets et sauvegarde inchangés (v22). Aucune dépendance ajoutée.

## Hors du lot

- Les grands chantiers et leur construction par étapes : lot 61, étages 3 et 4. Choix déjà fait : terrain et grue, puis murs, puis meubles à la fin.
- Des personnages dans les étages, des pièces cliquables, un ascenseur animé.

## Points à surveiller

- Aucune pièce ne touche une autre pièce ni ne sort du bâtiment, dans chaque lieu et avec n'importe quels achats.
- Le bâtiment ne cache ni la halle ni un véhicule. Les blocs des chantiers restent visibles derrière lui.
- Une pièce achetée dans une partie existante se trouve au bon étage.
- Déménager ou commencer une autre partie revient au rez-de-chaussée ; aucun étage vide n'est jamais ouvert.
- À 375 px, les flèches ne couvrent aucun autre bouton.
- La description de la scène cite l'étage ouvert et les pièces de chaque étage.
- Avec les mouvements réduits, le changement d'étage est instantané.

## Plan

### Tâche 1 : étages et places

- [x] `tests/map.test.ts`, en échec d'abord : étages présents selon les achats et le lieu, ordre, places sans recouvrement, bords alignés, cadres, halle et chantiers visibles, description.
- [x] `map.ts` et `sceneModel.ts` : étages, façades, passage vers la halle, arbres ; commit avec la tâche 2.

### Tâche 2 : modèles et dessin

- [x] `tests/models.test.ts`, en échec d'abord : tailles, cloisons basses, plafonds.
- [x] `modeles.py` : pièces reprises, façades et sol ; images relues.
- [x] `Outside.tsx` et `Scene3D.tsx` : étage ouvert, façades, rez-de-chaussée masqué ; commit.

### Tâche 3 : flèches

- [x] Test d'interface, en échec d'abord : flèches absentes sans étage, bornes, nom annoncé, achat qui ouvre l'étage, retour au rez-de-chaussée au déménagement.
- [x] `GameApp.tsx`, vue « Bâtiment » et style ; commit.

### Tâche 4 : vérifications et livraison

- [x] Navigateur, à 375 et 1 280 px : chaque étage dans chaque lieu, achat en jeu, clavier, clics au rez-de-chaussée, 3D allégée, pause, déménagements, modèle absent puis relance.
- [x] Relevé des appels de dessin et des triangles, comparé à la 0.66.
- [x] Version 0.67.0, CHANGELOG, feuille de route, README, relecture complète, PR.
