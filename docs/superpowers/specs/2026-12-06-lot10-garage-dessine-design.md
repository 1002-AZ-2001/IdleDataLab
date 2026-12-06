# Lot 10 « Garage dessiné » : le produit visible dans la pièce

## Intention

Depuis le lot 9, chaque produit a son esthétique (formes, finitions, détails) et son dessin dans la fenêtre Esthétique. Dans la pièce (garage, atelier, usine), le produit reste pourtant un cube coloré d'environ 25 px sur l'établi, et les affiches des produits sortis ne montrent que la note. Le joueur veut voir ses produits tels qu'il les a conçus, dans la pièce elle-même.

## Décisions du joueur

- **Où** : sur l'établi (prototype en développement) et sur les affiches du mur (produits sortis).
- **Comment** : approche « volumes + affiches élargies ».
  - Établi : le produit est construit en volumes isométriques, comme le reste de la pièce, à sa couleur et avec sa finition.
  - Affiches : environ deux fois plus larges, avec le dessin de la fenêtre Esthétique posé sur le mur au-dessus de la note.

## Mesures de départ (navigateur, build 0.18.0)

- Prototype sur l'établi : environ 25 px de large à 1280 px.
- Affiche : 25 × 75 px à 1280 px, 16 × 49 px à 375 px.
- Les petits détails (logo, LED) ne seront pas lisibles sur l'établi ; ils le sont à peine sur les affiches élargies. C'est accepté.

## Objectifs

- Sur l'établi, on reconnaît le type de produit et sa forme au premier coup d'œil : calculatrice à plat avec écran, console avec manette, baie haute, téléphone debout, portable ouvert…
- La couleur et la finition choisies se voient sur l'établi.
- Sur chaque affiche, le dessin complet du produit (celui de la fenêtre Esthétique), plaqué sur le mur.
- Aucun changement de règle de jeu, d'équilibrage ni de sauvegarde.

## Non-objectifs

- Pas de nouveaux dessins pour la fenêtre Esthétique : les affiches réutilisent ceux du lot 9.
- L'OS garde sa boîte actuelle sur l'établi (son esthétique n'a pas changé au lot 9).
- Pas d'animation nouvelle.

## Anti-objectifs

- Une pièce plus chargée au point de gêner la lecture sur téléphone (375 px).
- Une affiche qui déborde du mur ou chevauche la fenêtre, l'étagère ou la chaîne de montage.
- Un prototype qui dépasse de l'établi ou passe sous un autre objet.
- Un ralentissement visible de l'animation de la pièce.

## Approches considérées

- **Volumes + affiches élargies (choisie)** : cohérent avec la pièce isométrique ; dessins existants réutilisés sur les affiches.
- **Dessin plat partout** : plus rapide, mais un dessin de face collé sur l'établi détonne dans une pièce en 3D.
- **Volumes détaillés pour chaque forme** : le plus fidèle, le plus long ; à 25 px, la plupart des détails ne se verraient pas.

## Règles

### Établi

- Chaque forme visible de chaque architecture matérielle (catalogues du lot 9) a sa recette de volumes : une à quatre boîtes isométriques, plus au besoin une ou deux marques peintes sur une face (écran, rangée de touches, manette).
- Les formes cachées (options 0.17) gardent le boîtier générique actuel, dimensionné comme aujourd'hui.
- Le prototype tient sur le plateau de l'établi (1,6 × 1,1 case), y compris quand deux prototypes sont posés côte à côte (usine).
- Avant le choix de l'esthétique, le prototype a la forme de base de son architecture (forme `compact`), en gris carton, avec l'étiquette « prototype » comme aujourd'hui. *(Choix du constructeur.)*
- Finition sur les volumes, par teinte des faces *(choix du constructeur)* :
  - plastique : teinte unie ;
  - métal, aluminium, verre : dessus plus clair et reflet ;
  - translucide : faces semi-transparentes ;
  - carbone : teinte assombrie ;
  - bois, cuir, grille, panneaux : teinte de la finition sur une face ou une bande.
- Les détails ne sont pas dessinés sur l'établi (trop petits). *(Choix du constructeur.)*

### Affiches

- Largeur portée de 0,68 à environ 1,3 case. Les 3 emplacements restent sur le mur droit, sans chevaucher la fenêtre, l'étagère ou la chaîne de montage de l'usine.
- Haut de l'affiche : le dessin Esthétique du produit, projeté sur le plan du mur (même perspective que l'affiche). Dessous : la note, comme aujourd'hui.
- Pour un OS, l'affiche montre sa boîte, comme dans la fenêtre Esthétique.
- Confettis, pièce « € » et emplacements vides en pointillés : inchangés, recalés sur les nouvelles affiches.

## Interface et accessibilité

- Le libellé de l'établi nomme le produit et sa forme (« prototype de « CALC II », calculatrice de poche »).
- Le libellé du mur des produits nomme chaque produit affiché.
- Rien de nouveau n'est cliquable : l'établi ouvre toujours la fenêtre de l'établi, le mur ouvre toujours les statistiques.

## Réutilisation technique (choix du constructeur)

- Le dessin Esthétique est sorti de `Preview` en un groupe SVG réutilisable, sans son propre `<svg>`. `Preview` l'enveloppe et les affiches le placent avec une matrice de projection sur le plan du mur.
- Les recettes de volumes de l'établi sont une fonction pure (architecture, forme) → liste de boîtes en unités de case, testable sans navigateur.

## Vérifications attendues

- Tests :
  - chaque forme visible de chaque architecture a une recette qui tient sur l'établi ;
  - deux formes d'une même architecture donnent des volumes différents ;
  - les formes cachées tombent sur le boîtier générique.
- Navigateur à 1280 et 375 px, au garage, à l'atelier et à l'usine :
  - prototype de chaque architecture sur l'établi ;
  - trois affiches de produits différents ;
  - aucun chevauchement ni débordement.
- Robot d'équilibrage inchangé (aucune règle touchée).

## Laissé au constructeur

- Dimensions exactes de chaque recette de volumes et des affiches, dans les règles ci-dessus.
- Teintes exactes des finitions sur les faces.

## Résultat (après construction)

- `src/ui/game/protoVolumes.ts` : 40 recettes de volumes (une par forme visible), teintes des finitions ; formes cachées et OS sur le boîtier générique. `src/ui/game/iso.ts` : projection et matrice du mur.
- Choix du constructeur : téléphones agrandis au-delà des proportions réelles (sinon un simple trait noir à 25 px) ; caisse à outils de l'établi masquée quand deux prototypes sont posés.
- Affiches : 1,3 case de large, dessin `PreviewArt` projeté sur le mur, note dessous. Vérifié au garage, à l'atelier et à l'usine, à 1280 et 375 px : pas de chevauchement, pas de débordement de page.
- Tests : 6 nouveaux (recettes dans l’emprise, formes distinctes, boîtier générique, teintes, projection sur le mur, rendu de `PreviewArt` OS compris). 121 tests au total.
- Aucun changement dans `src/game/` ni `src/content/`.
