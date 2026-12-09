# Lot 15 — Scène 3D low-poly (conception)

## Intention

L'utilisateur veut améliorer les graphismes « de manière significative ».

Aujourd'hui, la scène du bureau (garage, atelier, usine) est dessinée à la main en SVG isométrique dans `src/ui/game/Garage.tsx` : environ 470 lignes, aucune image, aucun moteur graphique.

Ce lot la remplace par une vraie scène 3D low-poly. Elle a des lumières, des ombres douces et des animations, et l'on peut la tourner un peu et zoomer. Les règles du jeu et les menus ne changent pas.

## Décisions de l'utilisateur

- Technologie : **react-three-fiber**.
- Ce lot passe avant « Campus et filiales », qui devient le lot 16.
- **Modèles construits en code** : primitives low-poly et couleurs plates. Aucun fichier de modèle 3D.
- **Scène 2D gardée en secours** :
  - option « Scène 3D / 2D » dans le panneau Partie ;
  - repli automatique en 2D si WebGL est absent.
- **Caméra A** : isométrique, rotation limitée à ±45° autour de la pièce, zoom limité, bouton « Recentrer ».

## Objectifs

1. Une scène 3D qui reprend **toutes** les fonctions de la scène 2D (liste ci-dessous), en plus beau.
2. Aucune régression de jeu : mêmes zones cliquables, mêmes informations.
3. Le jeu reste rapide à ouvrir : la 3D se charge à part, et la 2D s'affiche pendant ce temps.
4. Fonctionne sur le web et dans l'application de bureau (Linux, Windows, macOS), avec repli 2D si besoin.

## Hors périmètre

- Scène 3D pour le Campus (lot 16 : il réutilisera la scène de l'usine).
- Aperçus de produits en 3D : la fenêtre de conception garde ses dessins SVG (`Preview.tsx`).
- Caméra libre, première personne, personnages qui marchent dans la pièce.
- Modèles téléchargés (Kenney ou autres).

## Anti-objectifs

- Une scène 3D jolie, mais où l'on ne trouve plus le bureau, l'établi ou le mur.
- Un jeu qui ne s'affiche plus sur une machine sans WebGL.
- Une scène qui fait chauffer le portable quand le jeu est en pause ou caché.
- Un écran d'accueil ralenti par le chargement de la 3D.

## Approches considérées

Caméra :
- **A. Isométrique avec un peu de liberté (choisie)**. Rien n'est caché, ça marche au doigt, les cibles restent faciles à trouver.
- **B. Caméra libre** : plus spectaculaire, mais on peut se perdre ; difficile sur mobile.
- **Rendu 3D figé** : écarté, il perd l'intérêt de la 3D.

Moteur :
- react-three-fiber (choix de l'utilisateur), plutôt que three.js seul, pour rester en React comme le reste de l'interface.
- Changer de moteur (Godot) a été écarté : il faudrait tout réécrire.

## Conception

### Dépendances

- `three` 0.187, `@react-three/fiber` 9.8, `@react-three/drei` 10.7, `@types/three` 0.187 en développement. Versions exactes au moment du lot.
- `@react-three/fiber` 9.8 accepte React 19.0 à 19.3, et le projet utilise 19.3.
- La scène 3D est chargée en **import dynamique** (`React.lazy`). Le reste du jeu ne charge pas three.js.

### Ce que la scène 3D doit montrer (parité avec `Garage.tsx`)

| Élément | Comportement attendu |
| --- | --- |
| Pièce | Garage, atelier ou usine. Dimensions de `LAYOUT` (w × d en cases, hauteur des murs), couleurs du sol et des murs de chaque lieu. Fenêtre, porte, étagère, cartons. |
| Chaîne de montage | Seulement à l'usine. Tapis animé tant qu'un produit est en vente ou en développement. |
| Bureau du fondateur | Cliquable : ouvre « desk ». Dossier posé dessus si un contrat est en cours. |
| Bureaux des employés | Un par employé, positions de `LAYOUT.seats`. Écran vert avant 1984, coloré ensuite. Personnage assis aux couleurs de `lookOf(name)`, ou blouse claire pour un chercheur. |
| Établi | Cliquable : ouvre « bench ». Jusqu'à 2 prototypes en volumes, couleurs du style (`protoVolumes`, `faceColors`). |
| Mur des produits | Cliquable : ouvre « wall ». Les 3 derniers produits sortis en affiches, avec leur dessin (`PreviewArt`) et la note /10. Cadre pointillé vide quand il n'y en a pas. |
| Sortie d'un produit | Confettis devant l'affiche la semaine de la sortie. |
| Ventes | Pièce « € » qui monte de l'affiche pendant une semaine de ventes. |
| Promotion | Mégaphone sur l'établi pendant une campagne ou un salon. |
| Bulles | T (bleue), D (orange), R (violette) au-dessus de l'écran de chaque poste, chaque semaine de développement, au même rythme que la vitesse de jeu. |
| Travail | Personnages et écrans animés seulement quand le temps avance (`working`). |
| Accessibilité | Description de la scène pour lecteur d'écran (le texte `desc` actuel). Les 3 cibles restent accessibles au clavier : boutons HTML invisibles par-dessus le canvas, au même libellé que la 2D. |

### Caméra et commandes

- Caméra **orthographique**, angle isométrique par défaut (même cadrage que la 2D).
- Rotation horizontale limitée à ±45° autour du centre de la pièce, à la souris ou au doigt.
- Zoom limité de ×0,8 à ×1,6.
- Aucun déplacement latéral.
- Bouton « Recentrer » (icône) en coin de scène, qui revient à la vue par défaut.
- Un clic sur une cible ouvre la même fenêtre qu'en 2D. Survol : surbrillance légère et curseur main.
- Le canvas suit la taille de la scène actuelle, plein écran derrière les panneaux, de 375 px à 1 280 px et au-delà.

### Rendu

- Style low-poly en couleurs plates : `MeshStandardMaterial` ou `MeshLambertMaterial` avec `flatShading`, et les palettes actuelles de `LAYOUT` et de `C`.
- Éclairage :
  - une lumière ambiante ;
  - une lumière directionnelle qui projette des ombres (petite carte d'ombres) ;
  - une lumière douce bleutée par la fenêtre.
- Affiches : le SVG de `PreviewArt` est transformé en texture (image en `data:` URL, puis `CanvasTexture`). Autorisé par la CSP actuelle (`img-src 'self' data:`), sans `blob:`.
- Performance :
  - rendu à la demande ou en pause quand l'onglet est caché, quand le jeu est en pause et que rien ne bouge, ou quand la scène est sous une fenêtre plein écran ;
  - densité de pixels plafonnée à 2 ;
  - cibles : 60 images/s sur un ordinateur de bureau et 30 sur un téléphone récent.
- `prefers-reduced-motion` : pas de confettis ni de pièces animées, bulles fixes, rotation instantanée.

### Organisation du code

- `src/ui/game/scene/sceneModel.ts` (pur, testé) : `sceneOf(world, opts): SceneModel`. Il décrit ce qu'il faut dessiner, sans aucun three.js :
  - pièce ;
  - liste des bureaux avec position, personne et écran rétro ;
  - établi avec ses prototypes ;
  - affiches ;
  - effets (confettis, pièce, mégaphone) ;
  - description pour lecteur d'écran.

  `Garage.tsx` et la scène 3D s'en servent tous deux, ce qui garantit la parité. Le constructeur choisit s'il fait migrer `Garage.tsx` vers ce modèle.
- `src/ui/game/scene/Scene3D.tsx` : canvas react-three-fiber (chargé en différé).
- `src/ui/game/scene/parts/*.tsx` : meubles low-poly en primitives (bureau, chaise, personnage, écran, établi, étagère, cartons, chaîne de montage, affiche).
- `src/ui/game/scene/webgl.ts` : `webglAvailable(): boolean`, qui tente de créer un contexte.
- `GameApp.tsx` : choisit `Scene3D` ou `Garage` selon l'option et `webglAvailable()`. Pendant le chargement de la 3D, `Garage` s'affiche.

### Option « Scène 3D / 2D »

- Dans le panneau Partie, section Affichage : « Scène en 3D » (case à cocher, cochée par défaut).
- Stockage local, comme les autres réglages (`localStorage`, avec repli si indisponible).
- Si WebGL est absent : case désactivée, avec le texte « Ton système n'affiche pas la 3D : scène en 2D ».
- Si le contexte WebGL est perdu en cours de partie : retour automatique en 2D, avec une note dans le journal de la session (pas dans la sauvegarde).

### Sauvegardes

Aucun changement : `GAME_VERSION` reste 10. La scène ne lit que l'état du jeu.

### Version

0.24.0.

## Vérification

- Tests unitaires de `sceneModel` :
  - pour chaque lieu : nombre de bureaux selon le personnel, chaîne de montage seulement à l'usine ;
  - écran rétro avant 1984 ;
  - 0 à 3 affiches ;
  - confettis la semaine de la sortie ;
  - pièce € les semaines de vente ;
  - mégaphone la semaine d'une campagne ;
  - prototypes limités à 2 ;
  - description identique au texte actuel.
- Tests du choix 2D/3D : WebGL absent, option décochée, perte de contexte.
- Navigateur (Playwright Chromium, WebGL logiciel), à 1 280 px et 375 px :
  - garage, atelier, usine ;
  - clic sur le bureau, l'établi et le mur ;
  - rotation, puis « Recentrer » ;
  - repli 2D ;
  - aucune erreur dans la console ;
  - captures avant et après.
- Build : la taille du code principal (hors 3D) ne doit pas augmenter de plus de 5 %. La part 3D est mesurée et notée.
- CI : la construction Windows, macOS et Linux reste verte.
- Limite assumée : la 3D n'est vérifiée qu'en rendu logiciel dans cette session. Le rendu réel par la carte graphique sera vu chez l'utilisateur.

## Laissé au constructeur

- Les formes exactes des meubles et des personnages, leurs proportions et leurs animations, dans le style low-poly.
- Le réglage des lumières et des ombres.
- L'implémentation des bulles : sprites 3D ou petits éléments HTML ancrés dans la scène.
- Le choix de faire migrer `Garage.tsx` vers `sceneModel` ou de dupliquer seulement les règles, du moment que les tests couvrent la parité.

## Résultat (0.24.0)

- **Parité** : un modèle `sceneOf(world)` alimente la 2D et la 3D. Il est testé : bureaux, chaîne, écrans rétro, affiches, confettis, ventes, prototypes, mégaphone, description et libellés des cibles. Les captures de la scène 2D avant et après la refonte sont identiques au pixel (garage, atelier, usine, à 1 280 et 375 px).
- **Navigateur** : Chromium avec WebGL logiciel, à 1 280 et 375 px.
  - garage, atelier (1983) et usine (1995) ;
  - Tab puis Entrée sur « Bureau » ouvre le bureau ;
  - rotation puis « Recentrer » donne une image identique ;
  - affiches texturées, confettis, pièce, mégaphone, bulles et prototype ;
  - perte du contexte WebGL : retour en 2D, case désactivée avec le message ;
  - aucun débordement, aucune erreur dans la console.
- **Poids** :
  - code principal : 438 849 → 442 395 octets (+0,8 %), compressé 136 412 → 137 798 ;
  - morceau 3D à part : 949 837 octets (248 036 compressés).
- **Écarts au plan**, tous notés :
  - libellés des cibles intégrés au modèle ;
  - inertie de la caméra désactivée : avec le rendu à la demande, l'élan revenait après « Recentrer » ;
  - texture d'affiche construite à partir du dessin rendu par React, plutôt qu'avec `react-dom/server`, qui ajoutait environ 200 Ko ;
  - textes des bulles dessinés sur canvas, sans police téléchargée ;
  - prop `running` ajoutée, pour ne pas animer la scène pendant une pause.
- **Limite** : rendu vérifié en logiciel seulement. Le rendu réel par la carte graphique se vérifie chez l'utilisateur.
