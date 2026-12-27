# Lot 59 : un élément d'usine par achat (0.66.0)

Spec et plan d'exécution dans le même document.

## But

Le lot 58 a construit une grande halle, mais elle est déjà pleine le premier jour et change à peine ensuite. Sur les dix achats qui concernent la fabrication et l'expédition, un seul se voit : l'usine automatisée, qui ajoute deux robots. Ce lot fait démarrer la halle simplement, puis montre chaque achat.

## Choix du joueur

- Dix achats deviennent visibles : sept de production et trois de logistique.
- La halle commence simple et se remplit au fil des achats. Une partie avancée garde tout ce qu'elle a déjà acheté.

## Halle de départ

- Une chaîne de 6 cases au lieu de 12, la réception, le banc de test, la table d'emballage et le quai.
- Deux postes de montage manuels devant la chaîne, à la place des deux robots d'aujourd'hui.
- Un rayonnage contre le mur gauche, quelques palettes et un chariot élévateur.

**À savoir** : dans une partie existante sans l'usine automatisée, les deux robots actuels laissent la place aux postes manuels. Sans les entrepôts régionaux, les îlots de rayonnages disparaissent aussi. C'est un changement d'image seulement : ventes, coûts et effets restent les mêmes.

## Ce qu'ajoute chaque achat

| Achat | Dès | Élément visible | Taille, en cases |
| --- | --- | --- | --- |
| Chaîne optimisée | 1970 | La chaîne double de longueur ; la réception recule au bout | 12 × 0,8 |
| Contrôle qualité statistique | 1976 | Cabine de mesure vitrée : marbre, instruments et carte de contrôle au mur | 2,6 × 2 |
| Entrepôts régionaux | 1978 | Un second rayonnage contre le mur et trois îlots doubles | 0,7 × 3,4 et 8,3 × 3,4 |
| Composants montés en surface | 1981 | Machine de pose au-dessus du tapis : les cartons passent dessous | 1,25 × 1,7 × 1,3 |
| Production juste-à-temps | 1985 | Rayon à bacs, tableau d'étiquettes et petit train de trois wagons | 5,6 × 1,5 |
| Conteneurs optimisés | 1985 | Quatre conteneurs en deux piles dans la cour ; si le port est ouvert, une deuxième couche sur la péniche | 4,7 × 5,5 |
| Suivi des colis | 1995 | Portique de lecture entre l'emballage et le quai, avec un écran | 0,7 × 2 |
| Tests automatisés | 2000 | Cellule fermée où un bras robot teste un produit | 2,4 × 1,8 |
| Usine automatisée | (investissement) | Quatre bras robots le long de la chaîne, à la place des postes manuels | 0,3 de profondeur |
| Usine autonome | 2019 | Trois robots mobiles qui font le tour des îlots, et leurs bornes de recharge | 0,73 × 0,53 chacun |

**Ajusté pendant l'exécution**, après relecture des images :

- La cellule de test passe devant l'emballage : au fond, le camion la cachait.
- La cabine de mesure et le rayon à bacs échangent leurs places : la cabine masquait la machine de pose.
- Les conteneurs sont plus loin dans la cour, élargie d'une case, pour laisser voir le musée. Dans la vue « Usine », le bas des piles sort du cadre ; « Ensemble » les montre entiers.
- Tous les rayonnages ont la même longueur, 3,4 cases : un seul modèle, donc un seul appel de dessin.

Un achat fait avant l'usine n'est pas perdu : son élément est là dès l'arrivée.

### Sources

- Machine de pose : 1 374 × 1 857 × 1 445 mm, d'après la [fiche Yamaha YSM20R](https://global.yamaha-motor.com/business/smt/mounter/ysm20r/spec/). C'est un modèle récent, pris pour la taille ; le dessin reste d'époque neutre.
- Robot mobile : 800 × 580 × 300 mm, d'après la [fiche MiR250](https://www.hartfiel.com/wp-content/uploads/2024/04/MiR250-Specs.pdf), lue par un résumé de recherche et non sur la fiche elle-même.
- Juste-à-temps : petits trains à horaire fixe et rayons à bacs près de la chaîne, d'après une [étude sur l'approvisionnement des lignes](https://link.springer.com/article/10.1007/s00187-012-0154-y) et l'article [Kanban](https://en.wikipedia.org/wiki/Kanban), lus eux aussi par un résumé de recherche.
- Conteneurs : mêmes dimensions qu'au lot 58 (ISO 668).
- Les autres tailles sont des choix de dessin.

## Approches étudiées

1. **Un modèle par élément, posé selon la partie (retenue).** Les rayonnages sortent du décor fixe et deviennent des objets répétés, comme les machines. Chaque élément coûte un appel de dessin, deux avec son ombre.
2. Plusieurs halles complètes, une par étape. Plus rapide à dessiner, mais dix achats dans n'importe quel ordre font 1 024 cas.
3. Tout garder dans le décor et cacher les parties non achetées. Impossible avec un seul modèle fusionné, et le découper revient à l'approche 1.

## Règles techniques

- `production.ts` reste pur : il reçoit la disposition et la liste des achats, et rend les places. `sceneModel.ts` lit cette liste dans la partie (`researched` et `investments`). Le champ `robots` de `SceneOutside` disparaît.
- Les nouveaux modèles vont dans `machines.glb`, commun à l'usine et au campus. Les conteneurs viennent de `transports.glb`, attendu aussi quand cet achat est fait.
- Les trajets acceptent une boucle fermée, pour que les robots mobiles tournent sans sauter. Comme la chaîne, ils s'arrêtent en pause et quand les animations sont réduites.
- La description lue par les lecteurs d'écran liste les éléments présents dans la halle.
- Plafonds : 20 Mo pour tous les modèles ; 20 000 triangles pour le décor de la halle ; 45 000 pour toutes les machines et tous les équipements ; 850 000 affichés au campus avec tout débloqué ; 230 appels de dessin dans la même partie (185 en 0.65).
- Moteur, équilibrage et sauvegarde inchangés (v22). Aucune dépendance ajoutée.

## Hors du lot

- Les six grands chantiers en pièces ouvertes : lot 60.
- Les recherches de bureau et de laboratoire, les ouvriers dans la halle, les véhicules qui roulent dehors, les machines cliquables.
- Un chariot porte-conteneurs : trop large pour la cour quand la route par camion est fermée, il bloquerait la sortie.

## Points à surveiller

- Rien ne se touche, avec aucun achat, chaque achat seul, et tous les achats, à l'usine et au campus.
- Robots, cartons et robots mobiles ne traversent ni la machine de pose, ni le portique, ni les rayonnages.
- Aucun équipement ne cache la chaîne : depuis la caméra, un objet masque le sol derrière lui sur environ 1,2 fois sa hauteur.
- Un camion peut toujours sortir de la cour, même dans sa version étroite.
- Acheter en jeu fait apparaître l'élément tout de suite, sans écran de chargement ni recadrage de la vue.

## Plan

### Tâche 1 : achats et places

- [x] `tests/garage.test.ts` et `tests/game.test.ts`, en échec d'abord : halle de départ, effet de chaque achat seul, tous les achats, achats faits avant l'usine, aucun recouvrement, boucle des robots mobiles, description.
- [x] `sceneModel.ts` et `production.ts` : liste des achats, chaîne courte ou longue, places et trajets ; commit.

### Tâche 2 : modèles

- [x] `tests/models.test.ts`, en échec d'abord : chaque nouvelle partie à sa place et à sa taille, passage des cartons sous la machine de pose et dans le portique, halle de départ dégagée, plafonds.
- [x] `modeles.py` : décor allégé, rayonnage sorti du décor, poste manuel, cabine, machine de pose, rayon à bacs, petit train, portique, cellule de test, robot mobile et borne ; images relues, commit.

### Tâche 3 : dessin et cour

- [x] Tests en échec d'abord : conteneurs dans la cour et sur la péniche, `transports.glb` attendu avec cet achat, camions libres de sortir.
- [x] `Machines.tsx`, `map.ts` et `SceneView.tsx` ; commit.

### Tâche 4 : vérifications et livraison

- [x] Navigateur, sous la règle de sécurité de l'application, à 375 et 1 280 px : halle de départ, chaque achat fait en jeu, tout acheté avec les trois routes et les six chantiers, animation et pause, animations réduites, 3D allégée, déménagements, modèle absent puis relance.
- [x] Relevé des appels de dessin et des triangles, comparé à la 0.65.
- [x] Version 0.66.0, CHANGELOG, feuille de route, README, relecture complète, PR.
