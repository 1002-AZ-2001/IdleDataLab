# Lot 56 : usine refaite avec Blender (0.63.0)

Spec et plan d'exécution dans le même document.

## But

L'usine a deux grandes pièces presque vides : un mur gris uni dans les bureaux, et une chaîne en pavés avec deux bras jaunes dans le bâtiment de production. Ce lot refait les deux pièces et toutes les machines avec Blender, dans le style des lots 53 et 55.

## Choix du joueur

- Style B : brique et bois. Le garage et l'atelier ont des murs bleus ; la brique rend l'usine reconnaissable.
- Poids des modèles : libre jusqu'à 20 Mo, au lieu de 3 Mo. La vraie limite devient le nombre de triangles.

## Mesures faites sur la maquette, dans le vrai jeu

| Élément | Triangles |
| --- | --- |
| Bureaux, avec décor | 27 992 |
| Bâtiment de production, machines et camion compris | 28 376 |

Les deux pèsent 1,42 Mo (0,45 Mo une fois compressés). Total attendu avec les modèles actuels : environ 3,5 Mo.

## Approches étudiées

1. **Les pièces dans `usine.glb`, les machines à part dans `machines.glb` (retenue).** Le campus a les mêmes machines : il les reçoit dès ce lot, et le code des machines en pavés disparaît. Ses murs et ses bureaux attendent leur lot.
2. Tout dans `usine.glb`, machines comprises. Plus rapide à faire, mais les machines seraient enregistrées une deuxième fois au lot du campus, et les robots, les cartons et le camion ne pourraient ni bouger ni disparaître.
3. Garder les machines en pavés et refaire seulement les pièces. Le contraste serait gênant : la chaîne est ce qu'on regarde dans ce bâtiment.

## Ce que voit le joueur

- **Bureaux** : bas de mur en brique et haut crème, sol chaud, fenêtre et porte, étagère garnie, classeurs et copieur sous les affiches, planning mural, horloge, coin pause (tapis, canapé, table basse), fontaine à eau, plantes et cartons.
- **Bâtiment de production** : murs de brique, trois verrières, dalle de béton avec allées jaunes, rayonnages garnis, chariot élévateur et palettes.
- **Machines, à l'usine et au campus** : tapis roulant avec rouleaux et pieds, robots articulés qui pivotent, banc de test avec écran et voyant, table d'emballage, quai et camion. Le flanc du camion porte le logo de l'entreprise.
- **Établi de l'usine** : le même qu'au garage et à l'atelier.
- **Lumière de l'usine** : chaude, avec ombres douces, comme au garage et à l'atelier.

Ce qui dépend de la partie ne change pas : cartons prêts selon les ventes, voyant vert et camion présents seulement quand il y a eu des ventes, deux robots ou quatre avec l'usine automatisée, chaîne en marche quand l'équipe travaille. Positions, zones cliquables, affiches, enseigne, prototypes, cadrage, zoom et 3D allégée restent les mêmes.

## Règles techniques

- `tools/blender/modeles.py` écrit deux fichiers de plus :
  - `usine.glb` : `piece` (bureaux, 12 × 9 cases) et `production` (bâtiment, 8 × 6 cases, décor fixe seulement) ;
  - `machines.glb` : `tapis` (une case de long), `tapis-bout`, `robot-socle`, `robot-bras`, `carton`, `palettes`, `banc-test`, `voyant` (blanc, teinté par le jeu), `emballage`, `quai` et `camion`.
- Une fonction pure `production(flow, robots)` donne la liste des parties et leurs places. L'affichage la répète comme les postes : une partie, un appel de dessin. Le tapis a une case de long, donc il suit les deux longueurs de chaîne (4 à l'usine, 5 au campus).
- `parts/Machines.tsx` remplace `AssemblyLine.tsx` et `Flow.tsx`. Bras, cartons de la chaîne et carton du quai sont animés ; rien ne bouge en pause ni avec le mouvement réduit.
- À l'usine, `usine.glb` et `machines.glb` sont attendus avant l'affichage. Au campus, seulement `machines.glb`. Le reste se charge en arrière-plan. Si un modèle attendu manque, la reprise du lot 52 s'applique.
- Plafond de poids dans les tests : 20 Mo. Plafonds de triangles : 45 000 par pièce, 15 000 pour toutes les machines affichées avec quatre robots, camion compris.
- Moteur, équilibrage et sauvegarde inchangés (v22). Aucune dépendance ajoutée.

## Hors du lot

Pièces et établi du campus, route, herbe, camions d'export, conteneurs, avion, annexes et kiosque.

## Points à surveiller

- Le décor ne doit toucher aucun des huit postes, ni l'établi, ni les affiches. Un test lit les sommets du modèle.
- La fontaine à eau et les plantes sont dans le modèle : le jeu ne doit pas les dessiner une deuxième fois.
- La lumière chaude éclaire aussi l'extérieur : annexes, drapeaux, chantiers et véhicules doivent rester lisibles.
- Le cadre d'ombres doit couvrir les bureaux et le bâtiment de production. Sa finesse passe de 1 024 à 2 048, ou à 4 096 si les ombres sont floues.
- Au campus, les machines modelées côtoient encore des murs en pavés, comme les postes depuis le lot 53.
- Une sauvegarde ouverte au campus ou à l'usine attend un ou deux fichiers de plus qu'aujourd'hui.
- La fluidité sur une vraie carte graphique n'est pas mesurable ici. Mesure de contrôle : triangles et appels de dessin, comparés à la 0.62 (usine 304 appels et 93 370 triangles ; campus 386 et 299 164). Attendu : moins d'appels dans les deux lieux ; environ 200 000 triangles à l'usine, et 330 000 au plus au campus.

## Résultat mesuré

| Lieu, à 1 280 px | Appels de dessin (0.62 → 0.63) | Triangles (0.62 → 0.63) |
| --- | --- | --- |
| Garage | 59 → 59 | 105 402 → 105 402 |
| Atelier | 96 → 96 | 162 174 → 162 174 |
| Usine | 304 → 120 | 93 370 → 214 376 |
| Campus | 386 → 298 | 299 164 → 321 334 |

Usine avec huit employés, quatre robots, tous les bâtiments et toutes les routes : 229 appels, 297 766 triangles. En 3D allégée, l'usine de la mesure : 72 appels, 107 490 triangles.

Modèles : 3,44 Mo. Bureaux : 29 180 triangles ; bâtiment de production : 18 844. Finesse des ombres : 2 048, suffisante à l'image.

## Plan

### Tâche 1 : modèles

- [x] `tests/models.test.ts`, en échec d'abord : cinq fichiers, 20 Mo au plus ; parties attendues dans chacun ; dimensions et triangles des deux pièces ; machines dans les places de `LAYOUT` ; aucun sommet du décor dans la place d'un poste ou de l'établi.
- [x] `tools/blender/modeles.py`, son README et `parts/modelNames.ts` ; fabriquer et relire les images.
- [x] Tests verts, commit.

### Tâche 2 : machines à l'usine et au campus

- [x] Tests en échec d'abord sur `production` : longueur du tapis dans les deux lieux, deux ou quatre robots, 0 à 3 cartons, voyant rouge ou vert, camion seulement avec des ventes.
- [x] `parts/production.ts` et `parts/Machines.tsx` ; logo sur le camion ; retrait de `AssemblyLine.tsx` et `Flow.tsx`.
- [x] Contrôle à l'image des deux lieux, en marche et en pause, commit.

### Tâche 3 : pièces de l'usine

- [x] Tests en échec d'abord : usine modelée, campus inchangé, lumière par lieu, fichiers attendus par lieu, échec d'un fichier attendu ou non.
- [x] `parts/models.ts`, `parts/ModeledRoom.tsx`, `parts/Props.tsx`, `Scene3D.tsx` et `sceneModel.ts` ; retrait du code devenu inutile, commit.

### Tâche 4 : vérifications et livraison

- [x] Navigateur, sous la règle de sécurité de l'application, à 375 et 1 280 px : quatre lieux, clics, 3D allégée, animation et pause, déménagement atelier vers usine puis campus, nouvelle partie depuis l'usine, modèle absent puis relance, usine avec tous les investissements et toutes les routes.
- [x] Relevé des appels de dessin et des triangles, comparé à la 0.62.
- [x] Version 0.63.0, CHANGELOG, feuille de route, README, relecture complète, PR.
