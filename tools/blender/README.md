# Modèles 3D

`modeles.py` fabrique les modèles du jeu avec Blender et les écrit dans `src/ui/game/scene/models/` :

- `postes.glb` : objets communs à plusieurs lieux (bureaux, écrans, téléphones, personnages, établi, voiture, fourgonnette) ;
- `atelier.glb` et `garage.glb` : une pièce chacun, avec son décor fixe ;
- `usine.glb` : les bureaux (`piece`) et le bâtiment de production (`production`), une halle logistique, sans les machines ;
- `campus.glb` : comme `usine.glb`, avec le long établi (`etabli`) ;
- `annexes.glb` : étage du bâtiment et ses quatorze pièces, les murs seuls des six grands chantiers, le décor de chantier et le panneau de pause, façades, dalle du passage, arbre, lampadaire, banc et plante ;
- `machines.glb` : tapis roulant, robots, cartons, banc de test, quai, camion, et un élément par achat d'usine (rayonnages, cabine de mesure, machine de pose, petit train, portique, cellule de test, robots mobiles), communs à l'usine et au campus ;
- `transports.glb` : semi-remorque, conteneurs, péniche, portique, avion et mât d'éclairage, à l'échelle.

Les fichiers `.glb` sont enregistrés dans le dépôt. Relance le script seulement après l'avoir modifié : le calcul des ombres varie un peu, donc les fichiers changent à chaque fois. La CI n'a pas besoin de Blender ; `tests/models.test.ts` contrôle les fichiers.

## Relancer

Il faut Python 3.13 et le module `bpy` 5.3 (Blender sans fenêtre, environ 1 Go) :

```bash
python3.13 -m venv .venv-blender
```

```bash
.venv-blender/bin/pip install bpy==5.3.1 numpy
```

```bash
.venv-blender/bin/python tools/blender/modeles.py
```

Pour refaire seulement certains fichiers, donne leurs noms :

```bash
.venv-blender/bin/python tools/blender/modeles.py usine machines
```

## Règles à garder

- Pas de texture : la couleur et l'ombre douce sont dans les sommets.
- Une partie blanche est teintée par le jeu (vêtements, peau, cheveux, bois du bureau, carrosserie).
- Un poste part du coin arrière de son bureau. Les écrans sont centrés sur leur largeur, le jeu les place selon le métier.
- 20 Mo au plus pour l'ensemble et 45 000 triangles au plus par pièce (12 000 pour une annexe), sans compression qui demande un décodeur : la règle de sécurité de l'application bloque WebAssembly.
- Une nouvelle partie s'ajoute aussi dans `src/ui/game/scene/parts/modelNames.ts`.
