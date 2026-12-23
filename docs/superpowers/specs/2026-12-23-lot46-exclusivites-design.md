# Lot 46 — Exclusivités de studios (design)

## Intention

Les plateformes du lot 44 rapportent, mais n'offrent qu'une décision par an. Avec ce lot, des studios proposent un titre à réserver à une plateforme. Le joueur parie : il paie maintenant, et ses appareils se vendent mieux pendant deux ans si le titre est bon. Choisir le bon studio et le bon moment doit compter.

## Objectifs

- Un pari équilibré : en moyenne, le joueur récupère à peu près sa mise.
- Un choix lisible entre un petit studio risqué et bon marché, et un grand studio sûr et cher.
- Un bonus au bon moment : signer avant de sortir un nouvel appareil rapporte plus que signer sur une gamme en fin de vie.
- Un enjeu à la taille de l'époque, de quelques dizaines de millions en 1990 à plusieurs centaines en 2010.

## Hors sujet

- Réduire la trésorerie de fin de partie. Un pari équilibré ne le fait pas ; ce sera un autre réglage si l'utilisateur le veut.
- Créer soi-même des jeux, racheter un studio, négocier le prix.
- Effet sur le catalogue de la plateforme, succès, jalons et recherches.
- Exclusivités des concurrents qui feraient baisser les ventes du joueur.

## À éviter

- Une offre toujours bonne à prendre, ou jamais.
- Un message qui arrête le temps pour chaque offre.
- Un résultat dont le joueur ne sait pas s'il a gagné ou perdu.

## Approches

- **A. Le gain passe par les ventes (choisie par l'utilisateur).** Le moment et les produits comptent. Le gain n'est pas connu d'avance, l'offre donne une fourchette.
- B. Versements fixes selon la note : lisible, mais un pari pur, sans lien avec les produits. Écartée.
- C. Commander un jeu (genre, budget, équipe) : un deuxième jeu de création. Écartée.

## Choix de l'utilisateur

- Un pari équilibré, plutôt qu'une dépense de prestige ou un investissement rentable.
- Approche A.

## Règles (valeurs finales, dans `src/content/exclusives.ts`)

**Offre**
- Une offre au plus par plateforme ouverte. Une nouvelle arrive toutes les 24 semaines si aucune exclusivité n'est signée ou en cours sur la plateforme. Elle reste 12 semaines.
- Elle montre le studio, ses étoiles (1 à 5), le titre, le prix, la durée et une fourchette de gain. Studios et titres sont inventés.
- Laissée passer ou expirée, elle part chez un concurrent : une ligne au journal, sans pénalité.

**Calendrier** : le titre sort 24 semaines après la signature, puis reste exclusif 96 semaines (2 ans).

**Note** : tirée de façon déterministe, cachée jusqu'à la sortie. Moyenne `4,4 + 0,7 × étoiles`, écart maximal de 3,4 points en plus ou en moins, le milieu étant plus probable, arrondie au demi-point.

**Aide aux ventes** : `25 % × (note − 3) / 7`, entre 2,5 et 25 %, sur les produits aidés de la plateforme. Elle s'ajoute à l'aide du catalogue. Les achats des fans ne sont pas concernés.

**Prix** : `marge annuelle × 2 ans × aide moyenne du studio`. La marge annuelle est celle des produits aidés (ventes moins fabrication), sans la part achetée par les fans, que l'exclusivité n'augmente pas : la plus haute entre les 48 dernières semaines et la moyenne des 3 dernières années. Ce choix empêche de signer pour presque rien après une année sans produit. Pas d'offre sous 1 M€.

**Fans** : un titre noté 8 ou plus rapporte 1 % de fans en plus à sa sortie.

| Étoiles | Note moyenne | Flop (< 5) | Succès (≥ 8) | Aide moyenne | Prix, Jeu en 1990 | Prix, Mobile en 2010 |
|---|---|---|---|---|---|---|
| 1 | 5,1 | 40 % | 2 % | 7,9 % | 50 M€ | 404 M€ |
| 2 | 5,8 | 23 % | 9 % | 10,1 % | 64 M€ | 517 M€ |
| 3 | 6,5 | 11 % | 20 % | 12,5 % | 79 M€ | 639 M€ |
| 4 | 7,2 | 3 % | 34 % | 15,0 % | 95 M€ | 765 M€ |
| 5 | 7,9 | < 1 % | 54 % | 17,4 % | 110 M€ | 889 M€ |

Calcul hors moteur, pour une marge hors achats des fans de 318 M€ (Jeu en 1990) et de 2 555 M€ (Mobile en 2010). À ventes constantes, un flop rend 31 à 46 % de la mise, et un succès 121 % (5 étoiles) à 228 % (1 étoile).

La plateforme Ordinateurs a une marge de quelques millions par an chez ce robot : ses offres seront rares et petites. Un joueur qui mise sur les ordinateurs en verra davantage.

## Argent

- Une écriture à la signature, `exclu:<id>`, genre `investissement`, libellé « Exclusivité · <titre> ». Aucune autre écriture : le gain passe par les ventes.
- Le jeu compte à part la marge apportée par l'exclusivité (unités en plus × marge unitaire), pour dire au joueur ce qu'elle a rapporté. Ce compteur n'entre pas dans la trésorerie.

## Interface

Dans la fiche de chaque plateforme (onglet Marché), en tête, car une offre est limitée dans le temps :

```
Offre · encore 9 semaines
Course spatiale — Studio Étoile Filante ★★★★☆
95 M€ · sort dans 6 mois, exclusif 2 ans
Avec tes ventes actuelles, rapporterait 35 à 160 M€
[Signer · 95 M€]   [Laisser passer]
```

```
En cours · Course spatiale, 8,5/10
Ventes +19,6 % jusqu'en 1993 · M4 · S2
A rapporté 48 M€ sur 95 M€ payés
```

- Le titre replié de la plateforme signale une offre en attente (« offre »), pour ne pas la cacher.
- Une offre, une sortie et une fin d'exclusivité sont des actualités, sans arrêter le temps. La fin donne le bilan : « a rapporté 128 M€ pour 95 M€ ».
- Juste après, un pli « Tes exclusivités » liste les anciennes avec note, prix et bilan.
- « Signer » est inactif sans trésorerie suffisante, avec le montant manquant, et en lecture seule.

## Sauvegarde

Version 21. `GameState.exclusives` (signées, avec studio, titre, prix, semaines de signature, de sortie et de fin, note une fois connue, marge apportée, qui peut être négative si un produit est bradé sous son coût) et `GameState.exclusiveOffers` (une offre ou `null` par plateforme). Les parties v1 à v20 reçoivent une liste vide et aucune offre.

## Équilibrage à vérifier au robot

Un robot qui signe toute offre payable, sur 10 parties (5 départs × 2 stratégies), comparé au même robot sans exclusivités :

1. Trésorerie moyenne en 2020 entre 10 et 40 Md€ par stratégie, et à 15 % au plus de la même série sans exclusivités.
2. Total rapporté sur total payé entre 0,85 et 1,15.
3. Titres notés 8 ou plus : plus de 1,2 fois la mise. Titres notés moins de 5 : moins de 0,6 fois.
4. Aucune anomalie d'invariant.

Sur une simulation simple :

5. Signer 24 semaines avant la sortie d'un nouvel appareil rapporte au moins 1,25 fois plus que signer sur une gamme dont les ventes finissent.

Si les valeurs ne suffisent pas, je reviens vers l'utilisateur avant de changer une règle. Les parties d'une même série varient beaucoup : les critères 2 et 3 portent sur l'ensemble des titres signés, pas sur une partie.

### Mesures au robot

10 départs par ligne (0 à 27 semaines), le robot signe toute offre qu'il peut payer avec la moitié de sa trésorerie.

| Stratégie | Trésorerie 2020 sans | avec |
|---|---|---|
| Gros produits | 47,9 Md€ | 50,1 Md€ (+5 %) |
| Petits produits | 17,3 Md€ | 19,0 Md€ (+10 %) |

| 268 titres finis | Rapporté sur payé |
|---|---|
| Tous | 0,96 (1,11 en moyenne par titre) |
| Notés 8 ou plus | 1,43 |
| Notés moins de 5 | 0,39 |

- 42 % des titres rapportent plus que leur prix, pour un robot qui ne choisit ni le studio ni le moment.
- Première version corrigée : le prix et la fourchette comptaient les achats des fans. Seuls 37 % des titres étaient alors gagnants, et l'offre promettait trop.
- Les critères 2, 3 et 4 passent, et l'écart de trésorerie reste sous 15 %.
- **La cible de 10 à 40 Md€ n'est pas tenue pour les gros produits, mais elle ne l'était déjà pas sans ce lot.** Le lot 44 avait mesuré 37,8 Md€ sur 5 départs seulement. Avec 10 départs, la même stratégie donne 47,9 Md€, de 17,6 à 78,5 selon la partie. Le rééquilibrage de fin de partie est laissé à un lot à part, après accord de l'utilisateur.
- Un départ retardé de 36 semaines ruine le robot avant son premier produit. Il est écarté : dans le jeu, le temps attend le premier projet.

## Tests

- Moteur : arrivée, expiration et refus d'une offre ; prix et fourchette ; signature refusée sans argent ou avec une exclusivité en cours ; note cachée puis révélée ; aide aux ventes seulement pendant l'exclusivité ; compteur de marge ; fans ; déterminisme ; trésorerie juste.
- Sauvegarde : migration v20 vers v21, aller-retour, valeurs invalides refusées.
- Interface : offre, exclusivité en attente de sortie, en cours, finie ; boutons bloqués ; signal dans le titre replié.
- Navigateur à 375 et 1280 px. L'onglet Marché reste à 6 écrans au plus au téléphone sur la partie de robot de 2011.

## Livraison

Version 0.54.0, CHANGELOG, feuille de route (lot 46), README.

## Repère réel

En 2007, Take-Two a annoncé 50 M$ pour deux épisodes de GTA IV réservés à la Xbox 360. La presse a attribué ce paiement à Microsoft, que Take-Two n'a pas confirmé (Engadget).

## Laissé au constructeur

- Noms des studios et des titres, inventés, sans parodie d'une œuvre précise.
- Style, dans les jetons CSS et les plis existants.
