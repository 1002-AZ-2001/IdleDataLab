# Lot 53 : atelier refait avec Blender (0.60.0)

Spec et plan d'exécution dans le même document.

## But

Aujourd'hui, tout le décor est fait de pavés dessinés par le code. Ce lot introduit de vrais modèles, fabriqués avec Blender : formes arrondies, ombres douces, objets reconnaissables. Il refait l'atelier en entier, et les postes de travail et les personnages dans les quatre lieux.

## Choix du joueur

- Style A, « jouet arrondi » : grosses têtes, formes rondes, grandes surfaces simples.
- Nouveaux postes et personnages partout ; pièce et décor à l'atelier seulement. Le garage, l'usine et le campus auront leur propre lot.
- Poids maximum des modèles : 3 Mo.

## Mesures faites sur une maquette

| Élément | Triangles | Poids |
| --- | --- | --- |
| Pièce de l'atelier, avec décor | 42 136 | 0,83 Mo |
| Un personnage et sa chaise | 8 448 | 0,14 Mo |
| Un poste, selon le métier | 3 052 à 4 740 | 0,06 à 0,10 Mo |

Un poste ou un personnage n'est chargé qu'une fois, puis répété. Le total attendu est d'environ 1,5 à 2 Mo.

## Approches étudiées

1. **Modèles à couleurs de sommets, sans texture (retenue).** Blender calcule l'ombre douce de chaque objet et l'inscrit dans ses couleurs. Fichiers légers, une seule matière, objets répétables.
2. Textures avec lumière cuite pour toute la pièce. Plus beau de près, mais les postes changent à chaque embauche : la lumière cuite deviendrait fausse. Fichiers plus lourds.
3. Même maquette avec la compression meshopt. Trois fois plus légère, mais son décodeur utilise WebAssembly, que la règle de sécurité de l'application (`script-src 'self'`) bloque. Assouplir cette règle pour gagner environ 1 Mo n'en vaut pas la peine.

## Ce que voit le joueur

- **Postes** : bureau à tiroirs, planche à dessin, table de labo avec microscope et fioles, poste de soudure avec oscilloscope. Trois époques d'écran, comme aujourd'hui : terminal vert, écran cathodique couleur, écran plat. Trois téléphones pour le fondateur : à cadran, à touches, smartphone.
- **Personnages** : corps arrondi, bras articulés, yeux, chaise à roulettes, trois coiffures. Couleurs de peau, de cheveux et de vêtements inchangées pour un même nom. La coiffure dépend du nom et ne change jamais.
- **Atelier** : parquet, lambris, plinthes, fenêtre avec rebord, porte, étagère garnie, établi avec tablette, tapis, cartons, plantes, et une lumière plus chaude avec des ombres plus douces.
- **Inchangé** : positions, zones cliquables, affiches des produits, prototypes, voitures, rue, animations et leur réglage, cadrage et zoom.
- **3D allégée** : mêmes modèles, sans ombres portées, comme aujourd'hui.

## Règles techniques

- `tools/blender/modeles.py` fabrique tous les modèles, avec Blender 5.3 (`bpy`). Il écrit deux fichiers dans `src/ui/game/scene/models/` : `postes.glb` et `atelier.glb`. Les fichiers sont enregistrés dans le dépôt ; la CI n'a pas besoin de Blender. Le script est relancé à la main et décrit dans `tools/blender/README.md`.
- Le script écrit lui-même des positions et des couleurs compactes (`KHR_mesh_quantization`, lu directement par three.js). Aucune dépendance ajoutée.
- Chaque partie qui change de couleur est un maillage à part, presque blanc : peau, cheveux, haut, bras, plateau de bureau (survol) et dalle d'écran (allumée ou éteinte).
- Un maillage répété par partie, quel que soit le nombre de postes. Au plus 6 000 triangles par personnage avec sa chaise et 250 000 pour les postes et personnages d'un campus complet.
- `postes.glb` est chargé avec la scène. `atelier.glb` est chargé en arrière-plan dès l'ouverture, pour que le déménagement n'affiche pas l'écran de chargement.
- Si un modèle ne se charge pas, la reprise du lot 52 s'applique. Le chargeur garde les échecs en mémoire : il faut les effacer avant chaque nouvel essai.
- La nouvelle lumière ne s'applique qu'à l'atelier. Les autres lieux gardent la leur jusqu'à leur lot.
- Moteur, équilibrage et sauvegarde inchangés (v21).

## Hors du lot

Pièces du garage, de l'usine et du campus, voitures, camion, chaîne de production, icônes et logos (lot 54).

## Points à surveiller

- Un déménagement ou une embauche pendant le chargement ne doit rien casser.
- Mains et clavier doivent rester alignés pour les trois époques d'écran.
- Campus complet : le nombre d'appels de dessin ne doit pas augmenter par rapport à la 0.59.
- Les prototypes doivent rester posés sur le nouvel établi, et les affiches rester devant les lambris.
- Fluidité non mesurable ici sur une vraie carte graphique : triangles et appels de dessin servent de mesure.

## Plan

### Tâche 1 : modèles

- [x] `tests/models.test.ts`, en échec d'abord : les deux fichiers existent, pèsent 3 Mo au plus ensemble, contiennent les noms attendus, ont des couleurs, ne demandent aucun décodeur ; chaque poste tient dans 0,95 × 1,6 case ; personnage de 6 000 triangles au plus.
- [x] `tools/blender/modeles.py` et son README ; fabriquer et relire les images des modèles.
- [x] Tests verts, commit.

### Tâche 2 : postes et personnages partout

- [x] Adapter `tests/garage.test.ts`, en échec d'abord : pour les trois époques, bonnes pièces au bon endroit, tenues et coiffures stables, survol limité au fondateur, écrans allumés seulement au travail.
- [x] `parts/models.ts` (chargement, effacement après échec), `parts/workstations.ts` (placement pur), `parts/Desk.tsx` (affichage et animation).
- [x] Contrôle au navigateur dans les quatre lieux, commit.

### Tâche 3 : pièce de l'atelier

- [x] Test en échec d'abord : l'atelier utilise son modèle et sa lumière, les trois autres lieux gardent les leurs.
- [x] `parts/Workshop.tsx`, lumière par lieu, établi, chargement en arrière-plan, commit.

### Tâche 4 : contrôles et livraison

- [x] Navigateur à 375 et 1280 px, quatre lieux, trois époques : images relues, zones cliquables, coupure et reprise de la 3D, échec de chargement d'un modèle puis relance, 3D allégée, aucune erreur.
- [x] Appels de dessin et triangles comparés à la 0.59, à l'atelier et au campus complet.
- [x] Essai du site construit avec la règle de sécurité de l'application.
- [x] README, journal, feuille de route, version 0.60.0, relecture, PR.

## Écarts et résultats

- Poids final : 1,1 Mo pour les deux fichiers.
- Deux exécutions du script ne donnent pas des fichiers identiques à l'octet : le calcul de l'ombre douce contient du hasard. C'est écrit dans le README de l'outil.
- Si le joueur déménage avant la fin du chargement de l'atelier, l'ancienne pièce s'affiche en attendant.
- Un tableau blanc et un meuble bas ont été ajoutés à l'atelier.
- Trouvé pendant les contrôles et corrigé : jusqu'à 1080 px de large, la carte « Premiers pas » pouvait couvrir le bouton « Relancer la 3D ».

| Lieu (1280 px) | Appels de dessin 0.59 | 0.60 | Triangles 0.59 | 0.60 |
| --- | --- | --- | --- | --- |
| Garage | 96 | 101 | 1 646 | 15 308 |
| Atelier | 136 | 90 | 4 798 | 144 586 |
| Usine | 290 | 298 | 6 720 | 73 822 |
| Campus | 426 | 399 | 17 744 | 248 370 |

Ces valeurs comptent aussi le rendu des ombres. La fluidité sur une vraie carte graphique n'a pas été mesurée.
