# Lot 11 « Générations » : successeur, soldes, retrait et cannibalisation

## Intention

Les gammes du lot 6 transmettent déjà la réputation d'un produit au suivant. Mais :
- sortir une « v2 » demande de tout ressaisir ;
- un produit en vente ne se pilote plus : il vend 20 semaines puis disparaît ;
- l'ancien modèle continue de vendre comme si la v2 n'existait pas.

Le joueur veut vivre le passage d'une génération à l'autre : lancer la suite en un clic, puis décider du sort de l'ancien modèle (le solder, le retirer ou le laisser s'éteindre).

## Décisions du joueur

- **Retenu** :
  - bouton « Successeur » ;
  - soldes et retrait ;
  - cannibalisation.
- **Écarté** : fans par gamme.
- **Successeur** : prérempli, même durée de développement qu'un produit neuf.
- **Soldes** : paliers −20 % puis −40 %, sans retour en arrière.
- **Cannibalisation** : seulement dans la même gamme.

## Existant (avant le lot 11)

- Gamme : nom libre choisi à la création ; réputation = moyenne pondérée (3, 2, 1) des 3 derniers produits sortis ; effet ventes ×0,8 à ×1,2 et hype de départ (`lineReputation`, `lineEffect`, `src/game/engine.ts`).
- Ventes : courbe fixe de 20 semaines (`SALES_CURVE`), prix fixé à la sortie (bas, juste, premium), retrait automatique à la fin de la courbe avec rapport de fin de vie.
- Fans : globaux à l'entreprise.

## Objectifs

- Depuis un produit sorti (en vente ou terminé), un bouton « Successeur » ouvre la création d'un produit déjà rempli :
  - même architecture, même clientèle, même gamme ;
  - nom numéroté.
- Aux étapes Composants et Esthétique du successeur, les choix de l'ancien modèle sont présélectionnés et restent modifiables.
- Un produit en vente peut être soldé (−20 %, puis −40 %) ou retiré du catalogue à tout moment.
- Quand un produit sort, les produits plus anciens de la même gamme encore en vente vendent moins, s'il est au moins aussi bien noté qu'eux.

## Non-objectifs

- Pas de fans par gamme.
- Pas de prix libre ni de remontée de prix.
- Pas de bonus de développement pour un successeur.
- Pas de cannibalisation entre gammes différentes.

## Anti-objectifs

- Un successeur qui contourne une règle d'un produit neuf : emplacements de projets, nom vide, architecture non disponible.
- Un composant ou une option d'esthétique présélectionné qui n'est plus valable (option cachée, plus proposée) et qui bloque la validation.
- Une partie 0.19 qui ne s'ouvre plus, ou dont les produits en vente changent de chiffres au chargement.
- Une baisse de trésorerie de plus de 10 % en 2000 pour le robot d'équilibrage.

## Approches considérées

- **Prérempli, même durée (choisie)** : moins de clics, équilibrage inchangé côté développement.
- **Prérempli + conception 25 % plus courte** : écartée, car elle accélère toute la partie et demande un rééquilibrage.

## Règles

### Successeur

- Action « Successeur » sur un produit sorti, quelle que soit son architecture (OS compris).
- Elle ouvre la fenêtre Nouveau produit, préremplie et modifiable :
  - architecture et clientèle de l'ancien modèle ;
  - gamme de l'ancien modèle ;
  - nom numéroté.
- Nom numéroté *(choix du constructeur)* :
  - un nom terminé par un chiffre romain (I à XX) passe au suivant (« CALC I » → « CALC II ») ;
  - un nom terminé par un nombre l'augmente (« Box 2 » → « Box 3 ») ;
  - sinon, « II » est ajouté (« Dream » → « Dream II ») ;
  - si le nom existe déjà, on incrémente encore.
- Le produit créé garde le lien vers son prédécesseur : nouveau champ `prev`, identifiant ou `null`.
- Fenêtre Composants : chaque emplacement présélectionne le composant de l'ancien modèle s'il est toujours disponible pour ce produit, sinon le choix par défaut actuel. L'effort reprend celui de l'ancien modèle.
- Fenêtre Esthétique : forme, finition, couleur et détail de l'ancien modèle sont présélectionnés s'ils sont encore proposés (`styleOptions`), sinon le choix par défaut actuel.
- Toutes les validations d'un produit neuf s'appliquent : emplacements de projets libres, architecture débloquée, argent.

### Soldes

- Nouveau champ produit `discount` : 0, 20 ou 40. Il vaut 0 à la sortie.
- Action « Solder » sur un produit en vente : 0 → 20, puis 20 → 40. Pas de retour en arrière, pas au-delà de 40.
- Prix de vente effectif : `unitPrice × (1 − discount / 100)`. Le coût de fabrication est inchangé.
- Demande multipliée par 1,35 (−20 %) ou 1,8 (−40 %), en plus du niveau de prix choisi à la sortie.
- Valeurs dans `src/content/hardware.ts` (constante `DISCOUNTS`).
- Une ligne de journal : « « NOM » soldé à −20 %. »

### Retrait

- Action « Retirer du catalogue » sur un produit en vente, avec une confirmation qui nomme le produit.
- Le produit passe en `retired` à la semaine en cours, avec le même rapport de fin de vie qu'un retrait naturel.
- Plus aucune vente ni coût de fabrication ensuite.

### Cannibalisation

- Un produit A en vente est cannibalisé si un produit B de la même gamme (nom de gamme sans tenir compte de la casse) :
  - est sorti après A (semaine de sortie plus récente) et a déjà commencé à vendre ;
  - est encore en vente ;
  - a une note au moins égale à celle de A.
- Effet sur A : ventes multipliées par 0,6 (constante `CANNIBAL`). Un seul effet, même s'il y a plusieurs successeurs.
- Le multiplicateur s'ajoute aux autres (gamme, concurrents, hype, prix, soldes).
- À la sortie de B, une nouvelle dans la boîte de réception, pour chaque A touché : « « A » vend moins depuis la sortie de « B ». Tu peux le solder ou le retirer. ».

## Interface

- **Bureau, onglet Statistiques**, sur la fiche de chaque produit :
  - « Successeur » pour un produit sorti ;
  - « Solder −20 % », puis « Solder −40 % », pour un produit en vente ;
  - « Retirer » pour un produit en vente.
- La fiche affiche aussi :
  - le prix soldé (prix barré puis nouveau prix) ;
  - une étiquette « Remplacé par « B » » quand le produit est cannibalisé.
- **Cartes produits** (à droite de la pièce) : une petite étiquette « −20 % » ou « −40 % » sur un produit soldé.
- Les actions sont désactivées en lecture seule (comme les autres).

## Sauvegarde

- Version 9. Une partie v8 migre : `discount = 0` et `prev = null` pour tous les produits. Ventes, notes et argent sont inchangés.
- La validation accepte `discount` ∈ {0, 20, 40} et `prev` = `null` ou l'identifiant d'un produit existant.

## Équilibrage

- Le robot (40 ans) garde ses gammes (une par architecture). Il subit donc la cannibalisation, sans solder ni retirer.
- Mesure attendue : trésorerie en 2000 dans les 10 % de la 0.19 (55,3 M€ sans investissement).
- Au-delà, `CANNIBAL` est relevé, par exemple à 0,75, et la valeur retenue est notée. *(Choix du constructeur.)*

## Vérifications attendues

- Tests moteur :
  - nom numéroté (I → II, XX, nombre, sans numéro, doublon) ;
  - successeur (gamme, clientèle, `prev`) ;
  - présélection des composants et de l'esthétique, y compris les options devenues indisponibles ;
  - paliers de soldes et refus au-delà ;
  - prix et demande soldés ;
  - retrait (statut, rapport, plus de ventes) ;
  - cannibalisation : même gamme seulement, note au moins égale, B pas encore sorti, plusieurs B ;
  - migration v8 → v9.
- Navigateur à 1280 et 375 px : les actions de l'onglet Statistiques, la confirmation de retrait, l'étiquette de solde.
- Robot d'équilibrage, comme ci-dessus.

## Laissé au constructeur

- Disposition exacte des boutons dans la fiche produit.
- Libellés des journaux et des nouvelles, dans le ton du jeu.

## Résultat (après construction)

- Moteur (`src/game/engine.ts`) : `successorName`, `prefillHardware`, `prefillStyle`, `startProduct(…, prev)`, `discountProduct`, `retireProduct`, `salePrice`, `cannibalizedBy`. Fin de vie commune (`retire`) pour le retrait naturel et manuel.
- Valeurs : `DISCOUNTS` (`src/content/hardware.ts`) 0/20/40 % → demande ×1 / ×1,35 / ×1,8 ; `CANNIBAL` (`src/content/rivals.ts`) = 0,6, gardé tel quel.
- Sauvegarde v9 : `discount` et `prev` ; une partie v8 migre sans changement de chiffres.
- Interface : boutons Successeur, Solder et Retirer dans les fiches de l'onglet Statistiques, prix barré, étiquette « Remplacé par », étiquette de solde sur les cartes produits, confirmation nommée pour le retrait. Vérifié à 1280 et 375 px, sans débordement.
- Choix du constructeur :
  - le lien de succession est abandonné si le joueur change d'architecture ou de gamme dans la fenêtre préremplie ;
  - le retrait manuel ouvre le rapport de fin de vie, comme un retrait naturel ;
  - les fenêtres de confirmation du jeu, qui n'avaient pas de marge (défaut antérieur), sont recadrées.
- Robot 40 ans (une gamme par architecture, sans solder ni retirer) : 53,0 M€ en 2000 contre 55,3 M€ en 0.19 (−4 %) ; 58,9 M€ contre 59,6 M€ avec les investissements productifs (−1 %).
- Tests : 11 nouveaux, 132 au total.
