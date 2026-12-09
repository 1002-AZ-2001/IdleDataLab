# Lot 16 — Campus et filiales (conception)

> Renuméroté : d'abord prévu en lot 15, il passe après la scène 3D (lot 15), à la demande de l'utilisateur.

## Intention

Le robot d'équilibrage (0.23, 50 ans) montre trois manques en fin de partie :
- l'équipe reste bloquée à 8 personnes de 1978 à 2020, parce que l'usine a 8 postes et 2 projets ;
- environ 150 M€ dorment en 2020 sans usage ;
- il ne se passe plus rien de neuf après l'usine.

Ce lot fait grandir l'entreprise (un 4ᵉ lieu) et donne un usage à l'argent : racheter des concurrents.

## Décisions de l'utilisateur

- Lot « Campus + rachats ».
- Un concurrent racheté devient une **filiale** :
  - il continue de sortir ses modèles ;
  - ses ventes te rapportent un revenu chaque semaine ;
  - il ne te fait plus concurrence ;
  - tu récupères une partie de ses fans.
- Proposition validée telle quelle (« valide ») :
  - Campus : 16 postes, 3 projets en parallèle, fabrication −30 %, 150 M€, 150 000 fans, loyer 1 M€ par semaine ;
  - rachat dès 20 M€ ;
  - 30 % des ventes de la filiale reversées ;
  - 20 % de ses fans récupérés ;
  - une filiale fermée historiquement cesse de rapporter.

## Correction avant le plan (2026-12-09)

Les chiffres du Campus validés plus haut (150 M€, loyer 1 M€ par semaine) sont incompatibles avec l'économie du jeu. Le robot (0.23, 50 ans) gagne environ 2 à 6 M€ par an. Sa trésorerie est de 31,7 M€ en 1990, 53,9 M€ en 2000, 86,4 M€ en 2010 et 150,3 M€ en 2020. Un loyer de 52 M€ par an ruinerait l'entreprise, et le prix ne serait atteint que vers 2020, contrairement à la cible « Campus entre 1995 et 2010 ».

Décision de l'utilisateur : « Régler au robot ». Point de départ :
- prix 30 000 000 € ;
- 200 000 fans requis ;
- loyer 20 000 € par semaine.

Ces valeurs sont ajustées au robot, dans les cibles d'équilibrage ci-dessous. Les postes (16), les projets en parallèle (3) et la fabrication (×0,7) ne changent pas. Le minimum de rachat reste de 20 M€.

## Objectifs

1. Un 4ᵉ lieu, le Campus, qui permet une équipe et une production plus grandes.
2. Racheter n'importe quel concurrent actif, au prix de sa taille actuelle.
3. Une filiale rapporte chaque semaine, ne pèse plus sur tes ventes, et apparaît dans les statistiques.

## Hors périmètre

- Revendre une filiale.
- Piloter les produits d'une filiale.
- Rachats par les concurrents.
- Bourse.
- Nouveau décor dédié au Campus : il réutilise la scène de l'usine (3D du lot 15 et 2D), avec son propre nom et ses propres chiffres.

## Anti-objectifs

- Un rachat rentable en un an, qui rendrait la partie triviale.
- Une ancienne sauvegarde qui ne se charge plus.
- Une filiale fermée qui rapporte encore.

## Approches considérées

- **Filiale (choisie)** : revenu, fin de la concurrence et fans.
- **Disparition** : plus simple, mais sans revenu.
- **Absorption du savoir-faire** : bonus permanent, plus abstrait.

## Conception

### Campus

Nouvelle entrée de `LOCATIONS` :

| Champ | Valeur |
| --- | --- |
| id | `campus` |
| Nom | « Campus » |
| Prix | 150 000 000 € |
| Fans requis | 150 000 |
| Loyer | 1 000 000 € par semaine |
| Postes | 16 |
| Projets en parallèle | 3 |
| Fabrication | ×0,7 |

- On y déménage depuis l'usine, comme on passe de l'atelier à l'usine (fonction existante).
- Les grands projets restent ouverts.
- La scène du bureau réutilise celle de l'usine, en 3D (lot 15) comme en 2D. Le nom et les chiffres affichés sont ceux du Campus.

### Filiales

- **État** : `subsidiaries: { company: string; week: number; price: number }[]` dans `GameState`. Migration : liste vide.
- **Revenu hebdomadaire d'une filiale** : `round(Σ rivalUnits(r, semaine) × SUB.margin × SUB.share)`.
  - La somme porte sur les sorties de cette entreprise.
  - `SUB.share = 0,3`. `SUB.margin` est une marge par unité en euros, réglée au robot.
  - Une seule écriture du grand livre par semaine pour toutes les filiales : `filiales:<semaine>`, libellé « Filiales ».
- **Prix de rachat** : `max(SUB.min, revenu estimé sur 48 semaines × SUB.payback)`.
  - `SUB.min = 20 000 000 €`. `SUB.payback` vaut environ 6 ans, à régler.
  - Le revenu est estimé avec les ventes des 48 dernières semaines.
  - Le prix est fixé au moment du rachat et conservé dans `price`.
- **Conditions de rachat** :
  - l'entreprise est active (`from ≤ année ≤ to`) ;
  - elle n'est pas déjà rachetée ;
  - la trésorerie couvre le prix ;
  - le joueur est au moins à l'usine.
- **Écritures et messages au rachat** :
  - écriture `acq:<entreprise>`, libellé « Rachat · Nom » ;
  - fans +`round(SUB.fans × unités vendues sur 48 semaines)`, réglé pour viser environ 20 % du public de l'entreprise ;
  - un message dans le journal.
- **Fin de la concurrence** : `rivalPressure` ignore les sorties d'une filiale parues après la date de rachat. Les sorties continuent : leurs nouvelles restent, avec la mention « (filiale) ».
- **Fermeture historique** : quand l'entreprise atteint son année `to`, elle ne sort plus rien et son revenu tombe à 0. La filiale reste dans la liste, marquée « Fermée en AAAA ».
- **Parts de marché** : `companyShares` compte les unités des filiales avec les tiennes, sous le nom de ton entreprise.

### Interface

- **Onglet Marché**, section « Concurrents » :
  - chaque entreprise active a un bouton « Racheter · X € » ;
  - le bouton est désactivé, avec la raison, si l'argent manque ou si le joueur n'est pas encore à l'usine ;
  - un clic ouvre une confirmation nommée (règle des actions coûteuses) : « Racheter Nom pour X € ? Elle te reversera environ Y € par semaine. »
- **Onglet Statistiques** :
  - nouvelle ligne « Filiales » dans les revenus ;
  - liste des filiales : nom, date de rachat, revenu des 12 dernières semaines, ou « Fermée en AAAA ».
- **Onglet Entreprise** : le Campus apparaît comme prochain lieu après l'usine, avec ses conditions.

### Sauvegardes

- `GAME_VERSION` passe à 11. La migration 10 → 11 ajoute `subsidiaries: []`.
- La validation contrôle chaque filiale :
  - entreprise connue et sans doublon ;
  - `week` entier, compris entre 1 et la semaine en cours ;
  - `price` entier ≥ 0.
- Le lieu `campus` est accepté.

### Équilibrage (robot, 50 ans)

Le robot :
- déménage au Campus dès qu'il le peut ;
- rachète une entreprise quand sa trésorerie dépasse 2 fois le prix.

Cibles :
- Campus atteint entre 1995 et 2010 ;
- au moins 2 filiales avant 2020 ;
- un rachat remboursé en 5 à 10 ans ;
- trésorerie 2020 qui ne dépasse pas celle de 0.23 de plus de 50 %.

### Version

0.25.0 (après le lot 15, en 0.24.0).

## Vérification

- Tests unitaires :
  - Campus : déménagement et conditions ;
  - prix et conditions de rachat ;
  - revenu hebdomadaire ;
  - fin de la pression concurrentielle ;
  - fermeture historique ;
  - parts de marché ;
  - migration 10 → 11 ;
  - validation des filiales.
- Robot d'équilibrage : avant et après.
- Navigateur à 1280 px et 375 px : rachat depuis l'onglet Marché, statistiques, Campus.

## Laissé au constructeur

- Les valeurs exactes de `SUB.margin`, `SUB.payback` et `SUB.fans`, dans les cibles.
- Les textes des confirmations et des messages.
- La présentation de la liste des filiales.

## Résultat (0.25.0)

- Le robot a montré que deux cibles se contredisent : remboursement en 5 à 10 ans et trésorerie 2020 au plus +50 %. Choix validé : campus 45 M€, 250 000 fans, 60 000 €/sem ; `SUB.margin` 6 000 000 (60 000 € par unité), `SUB.payback` 8, `SUB.fans` 0,02, `SUB.min` 20 M€ inchangé.
- Robot (50 ans, rachats une fois au campus) : campus en 2002, 7 filiales de 2008 à 2015, revenu 14 à 18 M€ par an après 2015, remboursement 8 à 10 ans, trésorerie 2020 243,4 M€ (+62 % contre 0.24), creux 2010 à 33,7 M€, pas de faillite.
