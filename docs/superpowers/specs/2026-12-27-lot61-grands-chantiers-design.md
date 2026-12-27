# Lot 61 : les six grands chantiers dans le bâtiment (0.68.0)

Spec et plan d'exécution dans le même document. Suite du lot 60 (`2026-12-27-lot60-batiment-etages-design.md`).

## But

Les grands chantiers coûtent de 3 à 15 Md€ et durent 96 à 144 semaines, mais ce sont encore des blocs simples derrière le bâtiment. Ce lot en fait de vraies pièces, sur deux nouveaux étages, et montre leur construction étape par étape.

## Choix du joueur

- Un étage apparaît dès le lancement de son premier chantier.
- La construction se voit par étapes : sol nu et grue, puis murs, puis meubles à la fin.
- La grue est petite et se trouve dans la pièce.
- Le campus monumental est un grand hall qui occupe toute la moitié avant de l'étage Prestige.

## Ce que voit le joueur

### Les étages

| Niveau | Nom | Pièces | Bande |
| --- | --- | --- | --- |
| 1 | Recherche | inchangé | vert |
| 2 | Public | inchangé | orange |
| 3 | Technologie | Fonderie de puces, centre de données, laboratoire d'IA, satellites | violet |
| 4 | Prestige | Fondation, campus monumental | or |

- L'ordre est fixe, comme au lot 60 : si seul l'étage Prestige existe, il est le premier étage, et les autres se glissent dessous.
- Lancer un chantier ouvre son étage, comme un achat. La fin d'un chantier ne change pas l'étage ouvert : la boîte de réception l'annonce déjà.
- Une place sans chantier lancé reste un sol nu.
- Dans une partie en cours, les chantiers déjà lancés ou finis se retrouvent dans leur pièce.

### Les étapes

| Étape | Avancement payé | Dans la pièce |
| --- | --- | --- |
| 1 | Moins d'un tiers | Sol de béton, mini-grue, barrières, palettes de matériaux |
| 2 | D'un tiers à la fin | Murs et cloisons à leurs couleurs, échafaudage, pots de peinture |
| 3 | Chantier fini | La pièce meublée, sans grue ni échafaudage |

- Un chantier en pause garde son étape et montre un panneau rouge à l'avant de la pièce.
- La description de la scène dit « en chantier » ou « en pause » après le nom de la pièce.

### Les pièces

| Pièce | Taille (cases) | Contenu |
| --- | --- | --- |
| Fonderie de puces | 6 × 5 | Salle blanche à dalles claires, trois machines, une zone de lithographie sous lumière jaune, présentoir à tranches de silicium |
| Centre de données | 6 × 5 | Deux rangées d'armoires à voyants séparées par une allée froide, climatiseur, chemins de câbles |
| Laboratoire d'IA | 6 × 5 | Cœur de calcul violet sous verre au centre, postes à grands écrans, tableau de schémas |
| Satellites | 6 × 5 | Salle de contrôle : mur d'écrans avec carte du monde et orbites, deux rangées de pupitres, maquette de satellite |
| Fondation | 6 × 5 | Salle de classe : tables, tableau, bibliothèque, mur de dessins d'enfants |
| Campus monumental | 14 × 5 | Atrium avec fontaine, maquette géante du site, arbres en bac, banquettes et ton logo au sol |

Trois détails viennent de sources vérifiées :

- La lumière jaune protège la résine photosensible des courtes longueurs d'onde ([Intel, visite d'une usine](https://ark.Intel.com/content/www/us/en/newsroom/tech101/manufacturing-101-how-semiconductor-factory-works.html)).
- Les armoires se font face de part et d'autre d'une allée froide ([Energy Star](https://www.energystar.gov/products/data_center_equipment/16-more-ways-cut-energy-waste-data-center/move-hot-aislecold-aisle-layout)).
- Une salle de contrôle réunit un mur d'écrans et des postes de travail, par exemple 15 écrans et 25 postes à l'[université d'Arizona](https://space.arizona.edu/node/176). Il n'existe pas de plan type.

### Autour du bâtiment

- Les blocs de chantier derrière le bâtiment disparaissent. Des arbres prennent leur place.
- Le bâtiment complet a cinq niveaux, soit 13,5 cases de haut (environ 15 m).

### Effet sur la vue « Ensemble »

Mesuré avec le calcul de cadrage du jeu, port et aéroport ouverts, largeur × profondeur en cases :

| Lieu | 0.67, tous les chantiers lancés | Trois niveaux, sans chantier | Cinq niveaux |
| --- | --- | --- | --- |
| Usine | 77 × 78,4 | 77 × 78,4 | 77 × 91,6 |
| Campus | 87 × 85 | 87 × 77,4 | 87 × 90,6 |

Quand la hauteur de l'écran limite la vue, une partie complète est donc affichée environ 14 % plus petit à l'usine et 6 % plus petit au campus. Sans chantier lancé, la vue ne change pas à l'usine et devient un peu plus serrée au campus dès que les blocs partent. Les vues « Bâtiment » et « Usine » gardent leur taille.

Quand l'étage 4 est ouvert, le bâtiment cache aussi une partie de quelques conteneurs du port : 38 % au plus à l'usine, 15 % au campus. La péniche, le portique, l'avion et la halle restent entiers.

## Approches étudiées

1. **Un modèle « murs seuls » par pièce, et un décor de chantier commun (retenue).** Les murs montent avec leurs vraies couleurs, et le même script Blender produit les deux versions.
2. Un seul modèle de murs neutres pour toutes les pièces. Plus léger, mais les murs changeraient de couleur à la fin du chantier.
3. Faire monter les murs peu à peu selon l'avancement. Plus fluide, mais les cloisons sont basses : le progrès se verrait à peine.

## Règles techniques

- `map.ts` : `ROOMS` et `LEVELS` gagnent les six pièces ; `levelsOf` lit aussi `megaprojects`. `SceneRoom` porte l'étape (`terrain`, `murs`, `fini`) et la pause. `SceneSite`, `sitesOf`, `siteBoxes.ts` et leurs places dehors disparaissent.
- `useLevel` ne change pas de règle : une seule pièce en plus ouvre son étage.
- `annexes.glb` : six pièces, six versions « murs », un décor `chantier` et un panneau de pause.
- Plafonds : 12 000 triangles par pièce de 6 × 5, 18 000 pour le hall, 3 000 par version « murs » et pour le décor de chantier, 20 Mo pour tous les modèles (7,8 aujourd'hui).
- À 1 280 px, campus complet : « Ensemble » ne dépasse à aucun étage la 0.67 (607 426 triangles et 186 appels de dessin).
- Moteur, prix, durées, effets et sauvegarde inchangés (v22). Aucune dépendance ajoutée.

## Hors du lot

- Des personnages dans les étages, des pièces cliquables, une grue animée.
- Une fusée ou des satellites dans le ciel.

## Points à surveiller

- Un chantier lancé, mis en pause, repris puis fini change d'étape sans recharger la scène.
- Un versement chaque semaine ne doit ni recadrer la vue ni recréer les pièces.
- Aucune pièce ne touche une autre pièce ni ne sort de l'étage, avec n'importe quels chantiers.
- L'étage Prestige seul, sans Recherche ni Public, s'affiche au bon niveau.
- À 375 px, les flèches et le nom de l'étage tiennent toujours dans la scène.

## Plan

### Tâche 1 : étages et étapes

- [ ] `tests/map.test.ts` et `tests/levels-ui.test.ts`, en échec d'abord : étages selon les chantiers, étapes à 0, un tiers et la fin, pause, places, cadres, conteneurs cachés à 40 % au plus, description. `tests/sites.test.ts` est réécrit pour les pièces.
- [ ] `map.ts` et `sceneModel.ts` ; retrait des chantiers dehors ; arbres.

### Tâche 2 : modèles et dessin

- [ ] `tests/models.test.ts`, en échec d'abord : tailles, cloisons basses, plafonds, versions « murs ».
- [ ] `modeles.py` : six pièces, leurs murs, le décor de chantier et le panneau ; images relues.
- [ ] `Outside.tsx` : étape de chaque pièce, logo du hall ; commit.

### Tâche 3 : vérifications et livraison

- [ ] Navigateur, à 375 et 1 280 px : chaque étape et chaque étage à l'usine et au campus, chantier lancé, en pause, repris et fini en jeu, clavier, 3D allégée, modèle absent puis relance.
- [ ] Relevé des appels de dessin et des triangles, comparé à la 0.67.
- [ ] Version 0.68.0, CHANGELOG, feuille de route, README, relecture complète, PR.
