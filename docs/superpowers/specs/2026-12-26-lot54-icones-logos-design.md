# Lot 54 : icônes en couleur et logos (0.61.0)

Spec et plan d'exécution dans le même document.

## But

L'interface est propre mais terne à côté du nouvel atelier. Toutes les icônes sont au trait, d'une seule couleur, et les entreprises n'ont qu'un nom. Ce lot ajoute de vraies icônes en couleur, un logo pour chaque concurrent et un logo que le joueur choisit pour son entreprise.

## Choix du joueur

- Icônes A : petits dessins en plusieurs couleurs.
- Logo de l'entreprise : forme et couleur au choix, avec un logo proposé d'office selon le nom.
- Logos visibles dans les menus et dans la scène 3D.

## État actuel

- `src/ui/common/Icon.tsx` contient 63 icônes ; 47 sont utilisées.
- 11 concurrents, affichés par leur nom seul. En 3D, un drapeau d'une seule couleur par filiale.
- Le « logo » de l'en-tête est un cube, le même pour tout le monde.

## Approches étudiées

1. **Dessins SVG faits pour le jeu, dans le code (retenue).** Même style partout, nets à toutes les tailles, aucune dépendance. Les logos servent aussi de texture 3D.
2. Bibliothèque d'icônes toute faite. Plus rapide, mais le matériel ancien du jeu y manque, le style ne suivrait pas l'atelier et une licence serait à gérer.
3. Images fabriquées avec Blender. Jolies en grand, illisibles à 16 px et plus lourdes.

## Ce que voit le joueur

### Icônes

- 40 icônes deviennent des dessins en couleur : onglets, en-tête, 14 types de produit, composants, recherche, statistiques, succès.
- 7 icônes restent au trait, dans la couleur du texte : coche, cadenas, alerte, crayon, lecture, pause, avance. Ce sont des signes de commande ou d'état ; ils doivent suivre la couleur du bouton ou du message.
- Les 16 icônes jamais utilisées sont supprimées.

### Logos des concurrents

- 11 dessins originaux, un par entreprise.
- Aucun ne reprend le dessin ni l'association de couleurs d'une vraie marque. En France, le droit des marques n'a pas d'exception de parodie comparable à celle du droit d'auteur. Quatre logos de la planche sont trop proches et changent : IBN, Microdur, Compac et Samsong.
- Visibles devant le nom : parts de marché, rachat et sa confirmation, sorties annoncées, dernières sorties, filiales, avertissement de sortie concurrente.

### Logo du joueur

- 8 formes : hexagone et rond avec l'initiale, éclair, étoile, puce, fusée, onde, montagne. 8 couleurs.
- Sans choix, le jeu fabrique un logo stable à partir du nom. Il change donc avec le nom tant que le joueur n'a rien choisi.
- Le choix se fait dans la fenêtre qui renomme l'entreprise, avec un aperçu, et dans celle d'une nouvelle partie. Un bouton « Automatique » revient au logo proposé. C'est gratuit.
- Visible dans l'en-tête à la place du cube, dans l'onglet Partie et dans les parts de marché.

### Scène 3D

- Une enseigne avec le logo et le nom, posée en haut du mur du fond, dans les quatre lieux.
- Le logo sur la tour du siège, si elle est construite.
- Les drapeaux des filiales, un peu plus grands, portent le logo de l'entreprise rachetée.

## Règles techniques

- `Icon` garde son appel actuel (`name`, `size`, `className`). Les dessins vont dans `src/ui/common/iconArt.tsx`, avec une palette commune nommée.
- La forme principale de chaque dessin a un contraste d'au moins 3:1 avec le fond des panneaux (`#fffaf1`), seuil du W3C pour les éléments graphiques utiles. Un test le vérifie.
- Une icône reste décorative : le texte voisin ou l'`aria-label` garde le sens. Un bouton désactivé atténue son icône.
- `src/ui/common/logos.tsx` contient les logos. Un seul composant sert aux menus et à la 3D ; la texture 3D reprend la méthode des affiches (`data:` URL, permise par la règle de sécurité de l'application).
- État : `logo: { shape, color } | null`, où `null` veut dire « automatique ». Sauvegarde v22. Une partie v21 reçoit `null`. Une forme ou une couleur inconnue est refusée à l'import.
- `renameCompany` devient `setIdentity(state, name, logo)`. Le journal n'annonce que ce qui change.
- Équilibrage inchangé.

## Hors du lot

- Icône de l'application elle-même (raccourci Windows et Linux, onglet du navigateur).
- Logos des studios et des titres exclusifs.
- Logo du joueur imprimé sur ses produits.
- Pièces du garage, de l'usine et du campus : lot suivant avec Blender.

## Points à surveiller

- Icônes lisibles à 12–16 px, et sur un bouton coloré ou sélectionné.
- Un nom d'entreprise de 30 caractères doit tenir sur l'enseigne ; une initiale accentuée, un chiffre ou un emoji doit s'afficher.
- L'enseigne ne doit pas couvrir les affiches ni sortir du cadre.
- À 375 px, les lignes du marché avec logo ne doivent pas déborder.
- Un changement de logo pendant la partie doit mettre à jour la 3D sans recréer la scène.

## Plan

### Tâche 1 : icônes

- [x] `tests/icons.test.tsx`, en échec d'abord : 47 icônes exactement, 40 en couleur et 7 au trait, chaque nom cité dans le contenu existe, contraste de la forme principale d'au moins 3:1.
- [x] `iconArt.tsx`, `Icon.tsx`, ajustements de `game.css` ; planche relue à 14, 18 et 48 px ; commit.

### Tâche 2 : logos et sauvegarde

- [x] Tests en échec d'abord : un logo par concurrent, logo automatique stable, `setIdentity` (nom seul, logo seul, valeurs refusées), migration v21 vers v22, import refusé si la forme est inconnue.
- [x] `logos.tsx`, moteur, sauvegarde ; commit.

### Tâche 3 : menus

- [x] Tests d'interface en échec d'abord : choix à la souris et au clavier, retour à « Automatique », annulation sans effet, nouvelle partie avec logo, logos présents dans le marché.
- [x] Fenêtre du nom et du logo, en-tête, Partie, Marché, Statistiques, avertissements ; commit.

### Tâche 4 : scène 3D

- [x] Tests en échec d'abord : enseigne dans le cadre des quatre lieux et sans recouvrement des affiches, un drapeau à logo par filiale.
- [x] Enseigne, tour du siège, drapeaux ; commit.

### Tâche 5 : contrôles et livraison

- [x] Navigateur à 375 et 1280 px : menus, quatre lieux, changement de logo en jeu, 3D allégée, coupure et reprise de la 3D, règle de sécurité de l'application, aucune erreur.
- [x] Appels de dessin comparés à la 0.60.
- [x] README, journal, feuille de route, version 0.61.0, relecture, PR.

## Écarts à l'exécution

- 50 icônes au lieu de 47 : 43 en couleur et 7 au trait. Console et carte graphique, micro-ordinateur et noyau partageaient une icône ; en couleur, c'était trompeur. La console, le micro-ordinateur, le noyau et le système ont leur dessin.
- Les logos sont dans `src/content/logos.ts` (choix), `src/ui/common/logoArt.ts` (dessins) et `src/ui/common/Logo.tsx` (menus), au lieu d'un seul `logos.tsx`. Les tests sont en `.ts`, seul format lu par Vitest ici.
- L'enseigne est 1,6 fois plus grande à l'usine et au campus, vus de plus loin.
