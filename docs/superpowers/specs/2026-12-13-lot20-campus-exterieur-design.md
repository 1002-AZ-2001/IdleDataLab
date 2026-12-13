# Lot 20 — Campus et extérieur (0.29.0)

## Intention

Deuxième moitié de la refonte de la carte (lot 19 : l'intérieur). L'entreprise doit grandir à l'écran au-delà de la pièce. L'utilisateur a retenu ces idées :

- un campus en plusieurs bâtiments ;
- une cour et un parking qui se remplit avec l'équipe ;
- des investissements visibles ;
- les drapeaux des filiales.

L'utilisateur a demandé de continuer sans nouvelle question (« keep pushing »). Les détails ci-dessous sont donc des choix du constructeur, à corriger au besoin.

## Ce qui change

Le modèle `sceneOf` gagne `outside`, qui décrit l'extérieur de la pièce, et `view`, qui donne les bornes de cadrage. La 3D le dessine en détail et la 2D en blocs simples (décision du lot 19).

1. **Terrain** autour de la pièce :
   - de l'herbe ;
   - une bande goudronnée devant (cour et parking) ;
   - une bande sur la droite (accès au quai).
2. **Parking** devant la pièce :
   - une voiture pour le fondateur et une par employé, dans la limite des places ;
   - couleurs tirées du nom, comme les sweats.
3. **Drapeaux des filiales** : un mât par filiale (lot 16), dans la cour, à la couleur de l'entreprise rachetée.
4. **Investissements visibles** (lot 7) :

   | Investissement | Ce qu'on voit | Où |
   | --- | --- | --- |
   | Bureau d'études | annexe | derrière le mur gauche |
   | Laboratoire R&D | annexe | derrière le mur gauche |
   | Centre de design | annexe | derrière le mur gauche |
   | Siège emblématique | tour vitrée qui dépasse au-dessus du mur du fond | derrière le mur droit |
   | Musée de l'informatique | bâtiment à colonnes | derrière le mur droit |
   | Réseau de boutiques | kiosque à auvent rayé | sur la bande de droite |
   | Usine automatisée | deux bras robotisés de plus sur la chaîne | à l'intérieur |

5. **Campus en plusieurs bâtiments** : au campus, deux bâtiments s'ajoutent toujours, des bureaux et une cafétéria, derrière les murs du fond. Le campus a ainsi l'air d'un site, pas d'une grande salle.

Les bâtiments vont derrière les murs, côté opposé à la caméra : ils ne cachent jamais l'intérieur, et seuls leurs toits dépassent. Devant, on ne met que des objets bas : voitures, mâts fins, kiosque.

## Non-objectifs

- Aucune règle, aucun équilibrage ni aucune sauvegarde ne change (`GAME_VERSION` 11).
- Pas de bâtiment cliquable en plus : les 3 cibles restent les mêmes.
- Pas de météo ni de cycle jour/nuit.

## Anti-objectifs

- Rien ne doit masquer les 3 cibles ni le flux de l'usine.
- Le rendu reste à la demande quand rien ne bouge. Les drapeaux sont immobiles.

## Approches

- **A. Étendre `sceneOf`** avec `outside` et `view` (retenu : même modèle testé pour la 3D et la 2D).
- **B. Des scènes séparées par lieu.** Écarté : le code serait dupliqué.

## Vérification

- **Tests du modèle**
  - Voitures : 1 + nombre d'employés, plafonné au nombre de places.
  - Un drapeau par filiale.
  - Bâtiments présents seulement pour les investissements actifs.
  - Au campus, bureaux et cafétéria présents ; ailleurs, absents.
  - Bâtiments hors de la pièce, derrière les murs (`x + w <= -0.5` ou `y + d <= -0.5`).
  - Objets de devant hors de la pièce et du camion, sans chevauchement.
  - `view` contient la pièce, le terrain devant et le camion.
- **Navigateur** : captures 3D et 2D à 1280 px.
  - Usine avec 2 filiales et 3 investissements.
  - Campus avec tous les investissements.
  - À 375 px : aucun débordement et aucune erreur console.

## Résultat (0.29.0)

- Modèle : 6 tests.
  - Voitures, avec plafond.
  - Drapeaux, même pour une entreprise fermée.
  - Bâtiments selon les investissements, et annexes au campus.
  - Bâtiments derrière les murs et objets de devant hors de la pièce et du camion, sans chevauchement.
  - Cadrage.
- Cadrage :
  - la pièce, le devant et le camion entrent dans le cadre ;
  - la hauteur suit le plus haut bâtiment, pour que la tour du siège ne soit plus coupée ;
  - l'extérieur lointain (au-delà de 1,5 case à gauche et au fond) n'entre pas dans le zoom.
- Navigateur : 3 parties de test ; 3D et 2D à 1280 px, 3D à 375 px ; 3 cibles, aucun débordement, aucune erreur.
