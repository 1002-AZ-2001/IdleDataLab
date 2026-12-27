# Lot 70 : rue vivante à l'usine et au campus (0.76.0)

Statut : validé et réalisé. Suite du lot 67, qui a animé la rue du garage et de l'atelier.

## But

Dès l'usine, la rue se vide : ni passant, ni voiture, ni visiteur. L'entreprise paraît moins vivante au moment où elle grandit. Ce lot y ramène du monde et des véhicules, selon la partie. La version emporte aussi le nettoyage du lot 69.

## Choix de l'utilisateur

- **L'activité décide**, comme au garage, en plus grand, avec des employés en pause dans le passage dallé.
- **Voitures et camions** : un camion au logo de l'entreprise quand un produit se vend, une semi-remorque quand la route d'export par camion est ouverte. Aucun nouveau modèle.
- **Un peu plus vivant** : un véhicule toutes les 8 secondes, au lieu de 12.

## Approches

1. **Étendre la rue du lot 67 (retenue).** `street.ts` calcule déjà les personnes et les voitures à partir de la partie ; il apprend deux lieux et deux véhicules de plus. Une seule règle pour les quatre lieux, les mêmes tests.
2. Un module à part pour l'usine et le campus. Le garage ne risque rien, mais deux règles presque pareilles à tenir d'accord.
3. De vrais trajets : le camion quitte le quai, la semi-remorque sort de la cour. Plus beau, mais il faut des manœuvres entre les conteneurs, et vider le quai à chaque départ. Possible plus tard, sur la même base.

## Qui est là

Les mêmes règles à l'usine et au campus.

| Élément | Quand | Où |
| --- | --- | --- |
| 6 passants | toujours | 2 sur le trottoir de l'entreprise, 4 sur celui d'en face, dans la partie visible de la vue « Ensemble » |
| 1 à 7 curieux | un produit est en vente | trottoir, devant les bureaux |
| 2 visiteurs | un contrat est en cours | passage dallé, côté rue ; ils discutent |
| Employés en pause : 3, ou 1 pendant un développement | toujours | passage dallé, près du banc, debout |

- **Curieux** : la règle du garage continue. Un dès qu'un produit est en vente, puis un de plus à 50 000, 200 000, 1, 5, 20 et 50 millions de fans. L'usine demande 2,5 millions de fans et le campus 5 millions : on y arrive donc avec 4 ou 5 curieux. Le garage et l'atelier restent à 4 au plus.
- Le fond du passage est caché par le mur de la halle : personne n'y est placé.
- Le banc est plus bas qu'une chaise de bureau : un personnage assis flotterait. Les employés restent donc debout.
- Tenues et places ne changent pas d'une semaine à l'autre. Ouvrir un étage ne change rien dehors.

## Véhicules

| Rang | Véhicule |
| --- | --- |
| 1, 3 et 5 | voiture, d'une couleur différente à chaque fois |
| 2 | camion au logo si un produit est en vente, sinon voiture |
| 4 | semi-remorque si la route par camion est ouverte, sinon voiture |

- La série recommence après cinq véhicules, un sens puis l'autre. Cinq est impair : chaque camion passe donc une fois vers la droite, une fois vers la gauche.
- Vitesse du lot 67 : 4 cases par seconde, soit 16 km/h. La rue mesure de 52 à 76 cases, donc deux véhicules s'y trouvent souvent en même temps, trois au plus. Ils ont tous la même vitesse : aucun ne rattrape l'autre.
- La semi-remorque fait 2,3 cases de large et une voie 2,75 : elle y tient. Chaque véhicule grandit au bord du terrain et rapetisse à l'autre bout, comme au garage.
- Le camion porte le logo sur ses deux flancs : on voit l'un ou l'autre selon le sens.
- Le camion au quai et la semi-remorque de la cour restent garés.

## Mouvement et accès

Rien de nouveau par rapport au lot 67. Le jeu en pause fige la rue. Avec les animations réduites ou la « 3D allégée », les personnes sont immobiles et aucun véhicule ne roule. C'est ce que demande le W3C pour un [mouvement automatique de plus de cinq secondes](https://www.w3.org/WAI/WCAG22/Understanding/pause-stop-hide). La description pour les lecteurs d'écran dit qui est là.

## Coût

Mesures d'aujourd'hui, vue des bureaux, parties très avancées, ombres comprises : 131 appels de dessin et 363 000 triangles à l'usine, 126 et 517 000 au campus.

- Limite : 32 appels et 70 000 triangles de plus, avec tout le monde et trois véhicules.
- Fichiers de modèles inchangés.
- L'usine et le campus sont déjà redessinés en continu pendant un développement ou une vente. Ils le seront aussi le reste du temps, sauf en pause.
- Temps de calcul par image mesuré avant et après.

## Hors du lot

Camions qui manœuvrent dans la cour, bus et abribus, avion ou péniche qui bougent, piétons qui traversent, clic sur une personne, sons, effet sur les ventes ou les fans.

## Critères d'acceptation

- Personne ne touche un mur, un véhicule, un arbre, un lampadaire, un banc, une plante, un drapeau, le colis d'une première vente ou une autre personne : vérifié par des tests à partir des modèles et des trajets, routes d'export fermées puis toutes ouvertes.
- Personne ne cache le visage d'un membre de l'équipe, et personne n'est caché par le mur de la halle.
- Chaque ligne des deux tableaux est testée, avec ses paliers.
- Aucun véhicule n'en touche un autre, ne sort de sa voie ou du terrain.
- Garage et atelier : mêmes personnes, mêmes voitures, mêmes images qu'avant.
- Sauvegardes (v23) et équilibre inchangés.
- Tests, lint et construction sans avertissement ; navigateur à 375 et 1 280 px, usine et campus, avec et sans routes, vues « Ensemble », « Carte » et « Bâtiment », rez-de-chaussée et étage ouvert.

## Plan

### Tâche 1 : qui est là

- [x] Tests, en échec d'abord (`tests/street.test.ts`) : tableau des personnes, paliers, places stables, collisions, visages, mur de la halle, description. Le test « usine et campus : rien ne change » laisse sa place à ceux-ci.
- [x] `street.ts` : `streetOf` accepte les quatre lieux ; places de l'usine et du campus ; paliers de fans prolongés ; `streetText` complété ; commit.

### Tâche 2 : les véhicules

- [x] Tests, en échec d'abord : ordre de la série, sens, voies, bords, aucun contact, trois au plus à la fois ; garage et atelier identiques à avant.
- [x] `street.ts` : `traffic(rue, t)` donne tous les véhicules présents, avec leur sorte ; le rythme et la série font partie de la rue ; commit.

### Tâche 3 : le rendu

- [x] `parts/Street.tsx` : un groupe par véhicule possible, camion et semi-remorque pris dans les fichiers déjà chargés, logo sur les deux flancs ; `Scene3D.tsx` ; captures relues ; commit.

### Tâche 4 : mesures et livraison

- [x] Appels de dessin, triangles et temps par image, avant et après, comparés aux limites.
- [x] Navigateur : lieux, tailles et vues des critères ; garage et atelier comparés à avant.
- [x] Version 0.76.0, CHANGELOG (avec le lot 69), feuille de route, README, relecture complète.
- [x] Résultat montré à l'utilisateur, puis PR.

## Résultats

Vue « Ensemble », parties très avancées avec un contrat en plus, ombres comprises, pendant que le jeu tourne.

| | Usine avant | Usine après | Campus avant | Campus après |
| --- | --- | --- | --- | --- |
| Appels de dessin | 194 | 208 | 164 | 176 |
| Triangles | 430 762 | 484 666 | 606 562 | 652 658 |

- Pire cas calculé à partir des modèles, avec tout le monde et le plus de véhicules possible : 22 appels et 63 612 triangles de plus. Les limites étaient 32 et 70 000.
- Calcul par image, médiane : 1,9 ms au lieu de 1,8 à l'usine, 1,8 au lieu de 1,5 au campus (partie sans contrat). Mesures faites sans carte graphique : elles comparent les versions, elles ne prédisent pas la fluidité sur un vrai ordinateur.
- Garage et atelier : images identiques au pixel près ; mêmes personnes, voitures et descriptions sur 60 parties, avec 85 740 comparaisons de la rue au fil du temps.
- Fichiers de modèles inchangés.
- Navigateur à 375 et 1 280 px : aucune erreur.

## Écarts avec le plan

- **Trottoir d'en face.** Les quatre passants marchent sur deux lignes, de part et d'autre des lampadaires. Sur une seule, chacun n'aurait eu que deux cases pour marcher à l'usine.
- **Un véhicule ne change pas en route.** Une vente qui commence aurait transformé une voiture en camion au milieu de la rue. Chaque véhicule garde sa sorte jusqu'au bout ; un test le vérifie.
- **Personne n'en cache une autre.** Au premier essai, un employé en pause en cachait un autre. Un test le vérifie maintenant pour toutes les personnes immobiles.
