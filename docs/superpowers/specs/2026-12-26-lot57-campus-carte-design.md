# Lot 57 : campus refait et grande carte à pièces ouvertes (0.64.0)

Spec et plan d'exécution dans le même document.

## But

Le campus est le dernier lieu encore en blocs simples. Autour des bureaux, les investissements sont de petits bâtiments fermés, serrés contre les murs. Ce lot refait le campus et agrandit la carte. Chaque investissement devient une pièce ouverte, meublée, qu'on voit de l'intérieur comme les bureaux et l'usine.

## Choix du joueur

- Campus en style A : verre et bois clair.
- Carte agrandie, avec plus d'éléments quand on débloque quelque chose.
- Les petits bâtiments sont remplacés par des pièces ouvertes, comme l'usine ou les bureaux.
- Le siège reste une tour, refaite avec Blender, avec le logo en haut. C'est le seul bâtiment fermé.
- Ordre des lots : campus et pièces (ce lot) ; véhicules à l'échelle et usine qui s'enrichit (lot 58) ; six grands chantiers en pièces ouvertes (lot 59).

## Mesures faites sur les maquettes, dans le vrai jeu, à 1 280 px

| Scène | Appels de dessin | Triangles, ombres comprises |
| --- | --- | --- |
| Campus actuel (0.63) | 298 | 321 334 |
| Campus en style A, petits bâtiments gardés | 191 | 446 814 |
| Grande carte, toutes les pièces, véhicules agrandis | 135 | 696 446 |

La troisième ligne contient les grands véhicules du lot 58 et des modèles non optimisés. Elle ne dessine pas les grands chantiers.

## Approches étudiées

1. **Un fichier `annexes.glb`, une partie par pièce, posées sur des places fixes (retenue).** Une pièce = un appel de dessin. Les mêmes pièces servent à l'atelier, à l'usine et au campus. Chacune apparaît seule quand on l'achète.
2. Une carte entière par lieu, dans un seul modèle. Moins d'appels, mais impossible de montrer seulement ce qui est débloqué.
3. Des pièces assemblées par le jeu, meuble par meuble. Plus souple, mais beaucoup d'appels de dessin et de code pour un résultat identique.

## Ce que voit le joueur

- **Bureaux du campus** : murs blancs, lattes de bois derrière les affiches, grande baie vitrée, moquette bleu-gris sous les postes, meuble bas avec café et trophée, écran mural, mur végétal avec banquette, table ronde, canapé.
- **Bâtiment de production du campus** : mêmes murs, longue verrière, rayonnages, chariots autonomes, palettes, bacs de tri.
- **Pièces ouvertes**, visibles seulement une fois débloquées :

| Pièce | Débloquée par | Contenu |
| --- | --- | --- |
| Bureau d'études | investissement | plans bleus au mur, tables à dessin, prototype |
| Laboratoire R&D | investissement | paillasses, fioles, cuves, microscope |
| Centre de design | investissement | nuancier, table de maquettes, canapé |
| Musée de l'informatique | investissement | ordinateurs de chaque époque sur socle, cordons, borne d'arcade |
| Boutique | réseau de boutiques | étagères de produits, tables de démonstration, caisse |
| Salle de réunion | campus | grande table, chaises, écran |
| Cafétéria | campus | comptoir, ardoise, tables rondes |

- **Tour du siège** : vitrée, logo de l'entreprise en haut des deux faces visibles.
- **Extérieur** : allées dallées entre les pièces, arbres, bancs et lampadaires.
- **Zoom sur une pièce** : la molette ou le pincement zoome vers l'endroit visé, plus près qu'aujourd'hui. Clic droit ou deux doigts pour déplacer la vue, sans sortir de la carte. « Ensemble », « Bureaux » et « Usine » remettent la vue en place, même si le bouton est déjà actif.
- **Lecteur d'écran** : la description de la scène cite les pièces présentes.

Les pièces ne sont pas cliquables et n'ont pas de personnages : les employés de la partie restent dans les bureaux.

## Places sur la carte

- Les pièces mesurent 6 × 5 cases, 8 × 5 pour le musée et 5,4 × 4 pour la boutique. Leurs murs font 2,25 cases de haut, contre 3,1 pour les bureaux.
- Un mur cache le sol derrière lui sur environ 1,2 fois sa hauteur, dans chaque direction. Les pièces sont donc écartées des bureaux de 3 cases environ, au lieu de 0,6.
- Colonne de gauche : laboratoire, bureau d'études, centre de design. Derrière les bureaux : réunion et cafétéria au campus, tour et musée à l'usine. Au campus, la tour passe derrière le centre de design et le musée derrière la production. La boutique est devant la production.
- Les grands chantiers gardent leurs blocs et passent derrière cette rangée. Leur refonte est au lot 59.
- Voitures, camions, conteneurs et avion ne changent pas de taille dans ce lot.
- Le cadrage part de ce qui est réellement affiché, hauteur comprise. La tour ne peut plus être coupée, et la vue d'une partie peu avancée ne rétrécit pas.

## Règles techniques

- `tools/blender/modeles.py` écrit deux fichiers de plus :
  - `campus.glb` : `piece` (14 × 11), `production` (9 × 7) et `etabli` (2,4 cases de large) ;
  - `annexes.glb` : les sept pièces, `siege`, `allee`, `arbre`, `lampadaire` et `banc`.
- Un nouveau fichier pur `scene/map.ts` reprend `outsideOf` et place tout l'extérieur ; `sceneModel.ts` garde la pièce et les postes. `parts/Outside.tsx` dessine cette liste, sans calcul de place.
- Les quatre lieux sont maintenant des modèles : `Room.tsx`, `Bench.tsx`, les couleurs de murs de `LAYOUT` et les petits bâtiments de `Outside.tsx` disparaissent.
- `annexes.glb` est attendu avant l'affichage si la partie montre au moins une pièce ; sinon il se charge en arrière-plan. Si un modèle attendu manque, la reprise du lot 52 s'applique.
- Ombres : leur cadre suit la carte affichée. Finesse de 2 048, ou 4 096 quand la carte dépasse 20 cases de demi-largeur.
- Plafonds : 20 Mo pour tous les modèles ; 45 000 triangles pour les bureaux, 20 000 pour la production, 12 000 par pièce annexe, 80 000 pour toutes les annexes ; 620 000 triangles affichés au campus avec tout débloqué, hors chantiers.
- Moteur, équilibrage et sauvegarde inchangés (v22). Aucune dépendance ajoutée.

## Hors du lot

Taille des véhicules, nouvelles machines de l'usine automatisée, grands chantiers, personnages dans les annexes, pièces cliquables.

## Points à surveiller

- Aucune pièce ne touche une autre pièce, un chantier, un véhicule, une voiture ou un drapeau, dans chaque lieu et avec tout débloqué.
- Une pièce achetée agrandit la carte et recadre la vue. En dehors de ce moment, le zoom et le déplacement choisis par le joueur sont gardés d'une semaine à l'autre.
- Un déplacement de la vue ne doit pas déclencher un clic sur le bureau, l'établi ou les affiches.
- Sur téléphone, faire défiler la page et pincer la scène doivent rester possibles.
- La charge monte : jusqu'à 1,9 fois les triangles de la 0.63 au campus complet. La 3D allégée coupe les ombres, donc environ la moitié. La fluidité sur une vraie carte graphique n'est pas mesurable ici.
- Une sauvegarde avec des annexes attend un fichier de plus à l'ouverture.

## Plan

### Tâche 1 : campus

- [ ] `tests/models.test.ts`, en échec d'abord : `campus.glb`, ses trois parties, dimensions, plafonds, aucun décor dans la place des 16 postes, du fondateur, de l'établi ou des affiches.
- [ ] `campus()`, `production_campus()` et l'établi long dans `modeles.py` ; images relues.
- [ ] Campus modelé dans `sceneModel.ts` et `models.ts`, lumière chaude ; retrait de `Room.tsx`, `Bench.tsx` et des couleurs inutiles ; tests, commit.

### Tâche 2 : grande carte

- [ ] `tests/map.test.ts`, en échec d'abord : places sans chevauchement dans les trois lieux, avec toutes les combinaisons utiles ; une pièce par déblocage ; cadrage qui contient chaque élément, tour comprise ; partie sans annexe cadrée comme avant.
- [ ] `scene/map.ts`, cadrage et ombres d'après la carte ; commit.

### Tâche 3 : pièces ouvertes

- [ ] Tests de modèles en échec d'abord : parties d'`annexes.glb`, dimensions, plafonds.
- [ ] Sept pièces, tour, allée, arbre, lampadaire et banc dans `modeles.py` ; images relues.
- [ ] `parts/Outside.tsx`, chargement d'`annexes.glb`, description pour lecteur d'écran ; tests, commit.

### Tâche 4 : zoom et déplacement

- [ ] Tests en échec d'abord sur les limites de la vue et la remise en place par les boutons.
- [ ] Zoom vers le pointeur, déplacement borné, remise en place ; contrôle à la souris et au toucher, commit.

### Tâche 5 : vérifications et livraison

- [ ] Navigateur, sous la règle de sécurité de l'application, à 375 et 1 280 px : quatre lieux, campus et usine avec tout débloqué et les six chantiers, achat d'une annexe en jeu, clics, 3D allégée, animation et pause, déménagements, nouvelle partie, modèle absent puis relance.
- [ ] Relevé des appels de dessin et des triangles, comparé à la 0.63.
- [ ] Version 0.64.0, CHANGELOG, feuille de route, README, relecture complète, PR.
