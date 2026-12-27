# Lot 58 : une carte à l'échelle 1:1, reliée par des couloirs (0.65.0)

Spec et plan d'exécution dans le même document.

## But

En 0.64, les pièces sont posées séparément sur l'herbe et les véhicules sont des jouets : un avion est à peine plus long qu'un bureau et sa chaise. Ce lot fait de la carte un vrai site : un seul bâtiment relié par des couloirs, une usine à la bonne taille, une rue, un parking, un port et un aéroport, tous à la même échelle.

## Choix du joueur

- Échelle exacte 1:1 pour les véhicules, l'usine et l'aéroport.
- Toutes les pièces reliées par des couloirs.
- La tour du siège est retirée.
- Carte agrandie autant que nécessaire, avec des routes, des rues et un quai.
- L'usine gagne un élément par achat : c'est le lot 59, qui remplit la grande halle construite ici.

## Échelle

Une porte du jeu mesure 1,86 case. Pour une porte de 2,04 m, une case vaut donc 1,10 m, soit 0,91 case par mètre.

| Élément | Taille réelle | Taille en jeu | Aujourd'hui |
| --- | --- | --- | --- |
| Voiture (Golf de 1979) | 3,71 × 1,61 m | 3,4 × 1,5 cases | 1,5 × 0,9 |
| Place de parking | 5 × 2,30 m | 4,6 × 2,1 cases | 1,2 de large |
| Semi-remorque | 16,50 × 2,55 × 4 m au plus | 15 × 2,3 × 3,6 cases | 2,8 × 1 |
| Conteneur de 20 pieds | 6,06 × 2,44 × 2,59 m | 5,5 × 2,2 × 2,4 cases | 1,6 × 0,7 |
| Péniche Freycinet | 38,50 × 5,05 m | 35 × 4,6 cases | absente |
| Avion-cargo ATR 72-600F | 27,17 × 27,05 × 7,65 m | 24,8 × 24,7 × 7 cases | 3,4 × 2,6 |
| Halle de production | 22 × 14 m | 20 × 13 cases | 8 × 6 et 9 × 7 |

Sources : [directive 96/53/CE](https://eur-lex.europa.eu/eli/dir/1996/53/eng) pour les camions, [fiche ATR](https://www.atr-aircraft.com/aircraft-services/aircraft-family/atr-72-600f-freighter/) et [brochure ATR 72](https://www.atr-aircraft.com/wp-content/uploads/2020/07/2018_06_atr_72_marketing_booklet_153.pdf) pour l'avion, [ISO 668](https://en.wikipedia.org/wiki/ISO_668) pour les conteneurs, [gabarit Freycinet](https://en.wikipedia.org/wiki/Freycinet_gauge) pour la péniche, [CarsGuide](https://www.carsguide.com.au/volkswagen/golf/car-dimensions/1979?id=PhVT) pour la voiture, [Zenpark](https://zenpark.com/blog/legislations/normes-parkings) pour les places de parking (la norme NF P91-100 elle-même est payante et n'a pas été lue). La taille de la halle est un choix.

Deux limites assumées : une piste d'aéroport dépasse 1 km, donc la carte montre seulement l'aire de stationnement ; un porte-conteneurs de haute mer dépasse 100 m, donc le quai accueille une péniche qui emmène les conteneurs vers le port maritime.

## Mesures faites sur la maquette, dans le vrai jeu, à 1 280 px

| Campus avec toutes les pièces | Appels de dessin | Triangles, ombres comprises |
| --- | --- | --- |
| 0.64 | 195 | 615 230 |
| Maquette à l'échelle, tout dans un seul modèle | 115 | 794 746 |

La maquette n'est pas optimisée et ne dessine pas les grands chantiers. À 375 px, la carte entière tient à l'écran et la vue du site reste lisible.

## Approches étudiées

1. **Une carte par zones, chacune dans son fichier (retenue).** Le bâtiment, la rue, le port et l'aéroport apparaissent selon la partie. Une zone = un ou quelques appels de dessin.
2. Une carte entière par lieu dans un seul modèle, comme la maquette. Le plus rapide à dessiner, mais impossible de montrer seulement ce qui est débloqué.
3. Garder la carte de la 0.64 et grossir seulement les véhicules. Le plus court, mais un avion de 25 cases ne tient nulle part et les pièces restent séparées.

## Ce que voit le joueur

- **Un seul bâtiment** à l'atelier, à l'usine et au campus : une galerie dallée longe les bureaux derrière, à gauche et à droite. Chaque pièce achetée s'ouvre sur elle, et la galerie s'allonge avec les achats. Au bout, elle rejoint l'usine. Bancs et plantes dans les passages.
- **Siège emblématique** : la tour devient un hall d'accueil ouvert, relié à la galerie, avec le logo au mur, un comptoir et un salon. Prix, entretien et effet inchangés ; seul le texte change (« Un grand hall à ton nom »).
- **Halle de production** de 20 × 13 cases, la même à l'usine et au campus, dans le style de chaque lieu : longue ligne, rayonnages en îlots, allées marquées, quai de chargement.
- **Rue** devant les quatre lieux : trottoirs, chaussée à deux voies, lampadaires, arbres. Parking en bataille devant les bureaux, une voiture par membre de l'équipe ; au garage, la voiture est dans l'allée.
- **Cour des camions** à droite de la halle : le camion au logo de l'entreprise quand des produits se vendent, et le semi-remorque quand la route par camion est ouverte.
- **Port**, à gauche, quand la route par bateau est ouverte : canal, quai, péniche, piles de conteneurs et portique.
- **Aéroport**, derrière à droite, quand le fret aérien est ouvert : aire de stationnement marquée, avion, mâts d'éclairage, route d'accès.
- **Vues** : « Ensemble » cadre le bâtiment, la rue et la cour, et reste la vue de départ. Un nouveau bouton « Carte » montre tout, port et aéroport compris. « Bureaux » et « Usine » ne changent pas. Au garage et à l'atelier, « Recadrer » suffit.
- La boutique et le musée sont devant la halle, tournés vers la rue.

## Règles techniques

- `scene/map.ts` reste pur et décide de tout : places, galeries calculées d'après les pièces présentes, zones, terrain et cadrages. Le terrain devient une liste de rectangles, pour ne pas dessiner d'herbe vide aux coins.
- Galeries, rues, trottoirs et marquages : dalles répétées, en un appel de dessin par sorte.
- `tools/blender/modeles.py` : nouvelle halle dans `usine.glb` et `campus.glb`, hall d'accueil et mobilier de galerie dans `annexes.glb`, voiture refaite à l'échelle dans `postes.glb`, camion et quai dans `machines.glb`, et un nouveau fichier `transports.glb` (semi-remorque, conteneur, péniche, portique, avion, mât).
- `transports.glb` est attendu seulement si une route d'export est ouverte ; sinon il se charge en arrière-plan.
- Les couleurs unies du port et de l'aéroport passent par les modèles existants : aucune texture, aucun décodeur.
- Ombres : leur cadre suit la vue choisie, et non plus toute la carte, pour rester nettes sur le bâtiment.
- Plafonds : 20 Mo pour tous les modèles ; 30 000 triangles pour la halle, 40 000 pour les transports ; 850 000 triangles affichés au campus avec tout débloqué, hors chantiers. La vue « Ensemble » doit en dessiner moins que « Carte ».
  - Constaté à la livraison : cette dernière règle n'est pas tenue quand le port et l'aéroport sont ouverts. Un bout de chacun reste visible dans « Ensemble », donc les deux vues dessinent autant : 739 000 triangles au campus complet, sous le plafond. Tous les véhicules réunis en pèsent environ 5 %.
- Moteur, équilibrage et sauvegarde inchangés (v22). Aucune dépendance ajoutée.

## Hors du lot

- Lot 59 : un élément d'usine par achat (contrôle qualité, pose de composants en surface, juste-à-temps, robots de test, usine automatisée, usine autonome).
- Lot 60 : les six grands chantiers en pièces ouvertes à l'échelle. D'ici là, ils gardent leur dessin et passent derrière le bâtiment.
- Véhicules qui roulent, passants, pièces cliquables.

## Points à surveiller

- Rien ne se touche, dans chaque lieu et avec tout débloqué : pièces, galeries, véhicules, chantiers, arbres.
- Un camion est plus haut que les murs : il ne doit cacher ni la ligne de production ni une pièce.
- Chaque pièce achetée touche la galerie, même achetée seule ou en dernier.
- La carte a presque trois fois la surface d'aujourd'hui : zoom assez fort depuis « Carte » pour revoir un poste de travail de près.
- La charge monte d'environ 30 % au campus complet. La fluidité sur une vraie carte graphique n'est pas mesurable ici ; « 3D allégée » coupe les ombres, donc environ la moitié.
- Une partie en cours retrouve ses achats aux nouvelles places, sans perte.

## Plan

### Tâche 1 : plan de la carte

- [x] `tests/map.test.ts`, en échec d'abord : tailles du tableau d'échelle, aucune collision dans les quatre lieux avec les combinaisons utiles, chaque pièce touche une galerie reliée aux bureaux et à la halle, port et aéroport selon les routes, cadrages « Ensemble » et « Carte ».
- [x] `scene/map.ts` : galeries, rue, parking, cour, port, aéroport, terrain par zones ; commit.

### Tâche 2 : bâtiment

- [x] Tests de modèles en échec d'abord : halles, hall d'accueil, plafonds, place libre devant les machines.
- [x] Halles, hall d'accueil et mobilier de galerie dans `modeles.py` ; disposition des machines dans la nouvelle halle ; galeries dans `Outside.tsx` ; retrait de la tour ; texte du siège ; images relues, commit.

### Tâche 3 : rue, véhicules, port et aéroport

- [x] Tests en échec d'abord : dimensions réelles de chaque véhicule, chargement de `transports.glb` selon les routes.
- [x] Voiture, camion, semi-remorque, conteneurs, péniche, portique et avion ; rue, parking et marquages ; images relues, commit.

### Tâche 4 : vues et ombres

- [x] Tests en échec d'abord : bouton « Carte », cadre des ombres selon la vue, limites du zoom.
- [x] Vues, ombres, disposition des boutons à 375 px ; commit.

### Tâche 5 : vérifications et livraison

- [x] Navigateur, sous la règle de sécurité de l'application, à 375 et 1 280 px : quatre lieux, campus et usine avec tout débloqué et les six chantiers, achat d'une pièce et ouverture d'une route en jeu, clics, zoom, déplacement, pincement, 3D allégée, animation et pause, déménagements, nouvelle partie, modèle absent puis relance.
- [x] Relevé des appels de dessin et des triangles, comparé à la 0.64.
- [x] Version 0.65.0, CHANGELOG, feuille de route, README, relecture complète, PR.
