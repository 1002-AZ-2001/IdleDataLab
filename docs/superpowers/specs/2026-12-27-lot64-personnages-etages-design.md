# Lot 64 : du monde aux étages (0.71.0)

Statut : validé et réalisé. Suite du lot 63.

## But

Les étages du bâtiment sont meublés mais vides : aucun personnage au laboratoire, au musée ni à la boutique. Ce lot les peuple, et le nombre de personnes montre d'un coup d'œil comment va l'entreprise.

## Choix de l'utilisateur

- **Des figurants**, en plus de l'équipe : ils ne coûtent rien, n'apparaissent pas dans l'onglet Entreprise et ne changent ni l'équilibre ni la sauvegarde.
- **Leur nombre suit l'activité** de l'entreprise.
- **La plupart restent sur place**, avec de petits gestes ; un à trois marcheurs par étage dans le passage central.

## Approches

1. **Figurants calculés à partir de la partie (retenue).** Une fonction pure donne la liste des personnes d'un étage : pièce, place, posture, tenue. Le rendu répète les parties du modèle, comme pour les postes de travail. Rien n'est enregistré.
2. Personnages posés dans le modèle de chaque pièce. Plus simple, mais leur nombre ne pourrait pas changer et ils seraient figés.
3. Vraie simulation, avec recherche de chemin entre les meubles. Plus vivante, mais bien plus longue à faire, et elle risque de montrer des personnages qui traversent un meuble.

## Qui est là

| Pièce | Personnes | Ce qui décide |
| --- | --- | --- |
| Laboratoire R&D | 2 à 5 chercheurs en blouse | 5 si un produit est en développement, sinon 2 |
| Bureau d'études | 2 à 4 | 4 si un produit est en développement, sinon 2 |
| Centre de design | 1 à 4 | 4 si un produit est en développement, sinon 1 |
| Salle de réunion | 0 à 6 | 6 si un produit attend une décision, 3 si un produit est en développement, sinon 0 |
| Cafétéria | 3 à 8 | 3 si un produit est en développement, sinon 8 |
| Musée | 1 à 8 visiteurs | fans : une personne de plus à 2, 5, 10, 20, 40, 60 et 80 millions |
| Boutique | 1 vendeur, 0 à 6 clients | ventes moyennes par semaine sur 12 semaines : un client de plus à 1 000, 5 000, 10 000, 25 000, 50 000 et 100 000 unités |
| Siège | 1 à l'accueil, 0 à 3 visiteurs | 3 visiteurs si un contrat est en cours, sinon 0 |
| Fonderie, centre de données, laboratoire d'IA | 3, 2 et 3 techniciens | toujours, une fois la pièce finie |
| Salle de contrôle des satellites | 4 à 7 opérateurs | 7 si un produit est en vente, sinon 4 |
| Fondation | 1 professeur, 6 élèves plus petits | toujours, une fois la pièce finie |
| Campus monumental | 2 à 8 visiteurs | mêmes paliers de fans que le musée, avec 2 au moins |
| Grand chantier, dès les murs | 2 ouvriers casqués | aucun si le chantier est en pause |

- **Marcheurs** : un par étage, deux dès deux pièces finies, trois dès trois pièces finies.
- La moyenne sur 12 semaines évite qu'un client apparaisse et disparaisse d'une semaine à l'autre.
- Le plus rempli est l'étage Public : 27 personnes et 3 marcheurs.
- La tenue et la coiffure dépendent de la pièce et de la place : elles ne changent pas d'une semaine à l'autre.
- Le rez-de-chaussée et la halle ne changent pas.

## Modèles

Quatre parties de plus dans `postes.glb`, faites avec Blender : jambes assises sans chaise, une jambe debout, un bras le long du corps et sa main. Buste, tête, coiffures, bras au clavier et mains existent déjà. Une personne peut se tourner dans quatre directions. Un ouvrier porte la coiffure courte teintée en jaune, comme un casque.

## Mouvement

- Sur place : la tête tourne un peu et les bras bougent, chacun à son rythme, comme les employés du rez-de-chaussée.
- Marcheurs : aller et retour dans le passage central (y de 5 à 5,8), libre à tous les étages. Ils se tournent au bout ; jambes et bras se balancent.
- Tout s'arrête quand le jeu est en pause, ou quand « Réduire les animations » est actif dans le jeu ou dans le système. Le W3C demande qu'un mouvement automatique de plus de cinq secondes, affiché à côté d'autres contenus, puisse être [arrêté, mis en pause ou masqué](https://www.w3.org/WAI/WCAG22/Understanding/pause-stop-hide).
- Avec « 3D allégée », les personnes sont là mais immobiles.
- La description de la scène donne le nombre de personnes de l'étage ouvert, pour les lecteurs d'écran.

## Limites à tenir

La documentation de three.js conseille les [maillages répétés](https://threejs.org/docs/pages/InstancedMesh.html) pour réduire les appels de dessin : c'est ce que font déjà les postes de travail.

- Seul l'étage ouvert a ses personnages.
- 20 appels de dessin et 90 000 triangles de plus au maximum, à l'étage le plus rempli.
- Modèles : 0,2 Mo de plus au maximum.
- Temps de calcul par image mesuré avant et après, à l'étage Public plein.
- Le mouvement impose un rendu continu aux étages quand le jeu tourne. Aujourd'hui, un étage n'est redessiné en continu que si la halle existe et qu'elle tourne, ou qu'un produit vient de sortir, se vend ou est en promotion.

## Hors du lot

Employés recrutés qui montent dans les étages, clic sur un personnage, personnages dehors ou dans la halle, bulles de texte.

## Critères d'acceptation

- Aucune personne ne traverse un meuble, un mur ou une autre personne : vérifié par un test à partir des modèles.
- Chaque règle du tableau est testée, avec ses seuils.
- La sauvegarde et les ventes sont identiques avec et sans ce lot.
- Tests, lint et construction sans avertissement ; navigateur à 375 et 1 280 px, usine et campus, chaque étage.

## Plan

### Tâche 1 : les modèles

- [x] Tests, en échec d'abord : les parties existent, sont centrées sur leur axe et posent les pieds au sol.
- [x] `modeles.py`, `modelNames.ts`, `postes.glb` refait ; commit.

### Tâche 2 : qui est là

- [x] Tests, en échec d'abord : chaque ligne du tableau et ses seuils, chantier en pause, pièce non achetée, places stables d'une semaine à l'autre, aucune collision.
- [x] `people.ts` : fonction pure `peopleOf(partie, étage)`, avec les places de chaque pièce ; commit.

### Tâche 3 : le rendu

- [x] Tests, en échec d'abord : rotation et place de chaque partie, marcheurs dans le passage, arrêt en pause et en animations réduites, rendu continu seulement quand il faut, description de la scène.
- [x] `parts/People.tsx`, `Scene3D.tsx`, `animate.ts` ; captures relues ; commit.

### Tâche 4 : mesures et livraison

- [x] Appels de dessin, triangles et temps par image avant et après, comparés aux limites.
- [x] Navigateur à 375 et 1 280 px, usine et campus, chaque étage, avec et sans produit en développement. Aucune erreur ni avertissement.
- [x] Version 0.71.0, CHANGELOG, feuille de route, README, relecture complète, PR.

## Résultats

Étage Public du campus, 26 personnes, 1 280 px, ombres comprises.

| | Avant | Première version | Version livrée |
| --- | --- | --- | --- |
| Appels de dessin | 67 | 89 | 81 |
| Triangles | 292 280 | 431 208 | 362 864 |
| Calcul par image, médiane | 1,2 ms | 1,8 ms | 1,8 ms |

- La première version dépassait les deux limites. Correction : moins de facettes aux jambes, aux bras et aux mains, et une ombre pour le buste et les jambes seulement. L'autre idée, une silhouette simplifiée qui ne servirait qu'à l'ombre, demandait des parties et des appels de plus.
- Mesures faites sans carte graphique : elles comparent les versions, elles ne prédisent pas la fluidité sur un vrai ordinateur.
- `postes.glb` : 498 740 octets au lieu de 481 156. Total des modèles : 9,7 Mo.
- Tenues : la première version tirait la couleur au hasard, avec trop de pulls identiques côte à côte. Les couleurs se suivent maintenant dans l'ordre : deux voisins n'ont jamais la même.
