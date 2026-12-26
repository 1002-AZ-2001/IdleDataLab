# Lot 55 : garage et voitures refaits avec Blender (0.62.0)

Spec et plan d'exécution dans le même document.

## But

Le garage est la première image du jeu, et la pièce la plus vide : murs unis, une armoire en pavé, une table et trois cartons. Rien ne dit que c'est un garage. Ce lot refait la pièce avec Blender, dans le style de l'atelier (lot 53), et remplace les voitures en pavés dans les quatre lieux.

## Choix du joueur

- Style A : bardage bleu-vert, bois et tapis. La couleur actuelle du garage est gardée.
- Les voitures font partie du lot.

## Mesures faites sur la maquette, dans le vrai jeu

| Élément | Triangles | Poids |
| --- | --- | --- |
| Pièce du garage, avec décor | 43 426 | environ 0,95 Mo |
| Modèles actuels (postes et atelier) | sans changement | 1,09 Mo |

Total attendu : environ 2,1 Mo, pour un maximum de 3 Mo.

## Approches étudiées

1. **Un fichier par pièce, objets communs dans `postes.glb` (retenue).** `garage.glb` contient seulement la pièce. L'établi, ses outils et la voiture rejoignent `postes.glb`, toujours chargé. Aucun modèle en double.
2. Un fichier complet par lieu, établi compris. Plus simple, mais l'établi serait enregistré deux fois, et la voiture quatre fois.
3. Un seul fichier pour tout le jeu. Le premier affichage attendrait des pièces que le joueur ne voit pas encore, et ce serait pire à chaque lot.

## Ce que voit le joueur

- **Garage** : murs en planches, plinthes, dalle de béton, bande jaune et noire au seuil, porte rouge, fenêtre avec rebord, étagère garnie, vélo, servante à outils, pneus, plan de travail avec radio, bocaux et étau, panneau perforé avec ses outils, tapis sous le bureau, plante et cartons. Même lumière chaude et ombres douces qu'à l'atelier.
- **Établi** : le même qu'à l'atelier, avec sa caisse à outils quand il est libre.
- **Voitures** : carrosserie arrondie, toit, vitres, roues, phares et feux. Mêmes couleurs, mêmes places et même nombre qu'aujourd'hui, dans les quatre lieux.
- **Inchangé** : positions, zones cliquables, affiches, enseigne, prototypes, cadrage, zoom, animations et 3D allégée (mêmes modèles, sans ombres portées).

## Règles techniques

- `tools/blender/modeles.py` gagne la pièce du garage et la voiture. Il écrit trois fichiers : `postes.glb`, `atelier.glb` et `garage.glb`.
- La voiture a deux parties : `voiture-caisse`, blanche et teintée par le jeu, et `voiture-details` (vitres, roues, phares). Deux maillages répétés, quel que soit le nombre de voitures. Au plus 2 500 triangles par voiture, dans la place actuelle (0,9 × 1,5 case).
- `LAYOUT.modeled` nomme la pièce à charger : le garage et l'atelier ont une pièce modelée, l'usine et le campus gardent leurs pavés jusqu'à leur lot.
- La pièce du lieu actuel est attendue avant l'affichage. L'autre se charge en arrière-plan : un déménagement ou une nouvelle partie n'affiche pas l'écran de chargement. Si un modèle manque, la reprise du lot 52 s'applique, comme aujourd'hui.
- La lumière du garage devient celle de l'atelier, avec un cadre d'ombres à sa taille.
- Moteur, équilibrage et sauvegarde inchangés (v22). Aucune dépendance ajoutée.

## Hors du lot

Pièces de l'usine et du campus, établi de ces deux lieux, route, herbe, camion, conteneurs, avion, annexes et kiosque.

## Points à surveiller

- Les affiches doivent rester devant les planches, et le panneau perforé ne pas toucher la troisième affiche.
- Le vélo et la servante passent sous les affiches, sans gêner le clic sur elles.
- Les joints du sol ne doivent pas laisser voir l'herbe (défaut vu sur la maquette), et l'angle des murs ne doit pas montrer de raccord.
- Une voiture blanche ou noire doit rester lisible sur le goudron.
- Appels de dessin à 1 280 px : pas plus qu'en 0.61 (garage 105, atelier 94, usine 302, campus 384), à deux près.
- La fluidité sur une vraie carte graphique n'est pas mesurable ici : triangles et appels de dessin servent de mesure.

## Résultat mesuré

| Lieu, à 1 280 px | Appels de dessin (0.61 → 0.62) | Triangles (0.61 → 0.62) |
| --- | --- | --- |
| Garage | 105 → 59 | 15 336 → 105 402 |
| Atelier | 94 → 96 | 144 614 → 162 174 |
| Usine | 302 → 304 | 73 850 → 93 370 |
| Campus | 384 → 386 | 248 412 → 299 164 |

Modèles : 2,01 Mo. Voiture : 2 024 triangles, sans rétroviseurs, qui semblaient flotter à cette taille.

## Plan

### Tâche 1 : modèles

- [x] `tests/models.test.ts`, en échec d'abord : trois fichiers, 3 Mo au plus ensemble, parties attendues dans chacun ; voiture dans 0,9 × 1,5 case, posée au sol, 2 500 triangles au plus ; pièce du garage de 45 000 triangles au plus, avec un sol de 7 × 6 cases.
- [x] `tools/blender/modeles.py`, son README et `parts/modelNames.ts` ; fabriquer et relire les images.
- [x] Tests verts, commit.

### Tâche 2 : voitures partout

- [x] Test en échec d'abord : une voiture par place, à sa position et dans sa couleur ; les détails ne sont pas teintés.
- [x] `parked` dans `parts/workstations.ts`, affiché comme les postes, retrait des pavés de `parts/Outside.tsx`, contrôle dans les quatre lieux, commit.

### Tâche 3 : pièce du garage

- [x] `tests/garage.test.ts`, en échec d'abord : garage et atelier modelés, usine et campus inchangés, lumière par lieu.
- [x] `parts/models.ts` (une pièce par lieu, autre pièce en arrière-plan), `parts/Workshop.tsx`, `sceneModel.ts` ; retrait du code devenu inutile, commit.

### Tâche 4 : vérifications et livraison

- [x] Navigateur, sous la règle de sécurité de l'application, à 375 et 1 280 px : quatre lieux, clics, 3D allégée, déménagement garage vers atelier, nouvelle partie depuis le campus, modèle absent puis relance.
- [x] Relevé des appels de dessin et des triangles, comparé à la 0.61.
- [x] Version 0.62.0, CHANGELOG, feuille de route, README, relecture complète, PR.
