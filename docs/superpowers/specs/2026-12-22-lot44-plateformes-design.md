# Lot 44 — Plateformes et commissions (design)

## Intention

Aujourd'hui, un OS, une console ou un mobile ne compte plus une fois ses ventes finies. Avec ce lot, tes clients forment une plateforme : d'autres studios y vendent leurs jeux et applications, et tu touches une commission. Le joueur règle cette commission. Basse, le catalogue grandit et ses appareils se vendent mieux. Haute, il gagne plus tout de suite, mais les studios partent.

## Objectifs

- Trois plateformes par famille : Jeu, Ordinateurs, Mobile.
- Une seule décision par plateforme : la commission, 10, 20 ou 30 %.
- Un vrai dilemme : aucune commission n'est la meilleure dans toutes les situations.
- Un rôle pour l'OS : son catalogue aide à vendre les ordinateurs.

## Hors sujet

- Pas d'exclusivités, de studios à financer, ni d'abonnements. Un lot suivant pourra les ajouter.
- Pas de plateformes pour les concurrents ni pour les filiales.
- Pas de nouveau succès, jalon ou recherche.

## À éviter (échec même si « ça marche »)

- Un revenu si gros que la trésorerie 2020 sort de la cible de 10 à 40 Md€.
- Un réglage évident, toujours le même, qu'on ne touche plus jamais.
- Une vieille partie qui reçoit d'un coup des années de commissions.

## Approches

- **A. Une plateforme par famille (choisie par l'utilisateur).** Trois réglages au plus, un rôle pour l'OS.
- B. Un seul écosystème : plus petit, mais une montre ferait grandir le catalogue des consoles. Écartée.
- C. Une plateforme par produit : des dizaines de réglages par partie. Écartée.

## Choix de l'utilisateur

- Rôle du joueur : une commission à régler (ni automatique, ni exclusivités).
- Découpage : approche A, Jeu et Ordinateurs dès 1984, Mobile dès 2008.

## Plateformes

| id | Nom | Dès | Base de clients (produits comptés) | Produits aidés |
|---|---|---|---|---|
| `jeu` | Jeu | 1984 | `console`, `handheld`, `vr` | les mêmes |
| `ordinateurs` | Ordinateurs | 1984 | `os` | `os`, `pc`, `portable` |
| `mobile` | Mobile | 2008 | `mobile`, `tablet`, `watch` | les mêmes |

Une plateforme ouvre la première semaine où l'année est atteinte et où le joueur a déjà sorti un produit de sa base. Elle reste ouverte ensuite. Elle ouvre à 20 %, catalogue 0, avec une nouvelle dans le journal et la boîte de réception.

## Règles (valeurs finales, dans `src/content/platforms.ts`)

- **Base de clients** : unités vendues pendant les 144 dernières semaines (3 ans) par les produits comptés. Elle se calcule depuis `Product.history` et n'est pas sauvegardée.
- **Catalogue** : indice de 0 à 100. Chaque semaine, il fait 1/48 du chemin vers sa cible.
- **Cible** : `100 × base / (base + demi) × attrait`.
  - `demi` est la base qui donne la moitié du catalogue : 1 million pour Jeu, 150 000 pour Ordinateurs, 4 millions pour Mobile.
  - `attrait` vaut 1 à 10 %, 0,8 à 20 % et 0,5 à 30 %.
- **Commission de la semaine** : `base × 200 € / 48 × catalogue / 100 × commission`. Les 200 € par client et par an sont une valeur de jeu, pas un chiffre historique.
- **Aide aux ventes** : jusqu'à +8 % sur les produits aidés, en proportion du catalogue. Les achats des fans ne sont pas concernés.
- **Changer la commission** : une fois par an (48 semaines) et par plateforme. Le premier choix après l'ouverture est libre.

Effet attendu à catalogue stable : 30 % rapporte un peu moins que 20 % (0,30 × 0,5 contre 0,20 × 0,8) et aide moins les ventes. Mais juste après une hausse, le catalogue baisse lentement alors que la commission monte tout de suite. Monter à 30 % sert donc à récolter une plateforme en fin de vie, 10 % à la lancer.

## Argent et statistiques

- Une écriture par semaine pour toutes les plateformes, `plateformes:<semaine>`, genre `vente`, libellé « Commissions ». Rien si le total est nul.
- Elle compte dans le chiffre d'affaires (bourse comprise), comme les brevets.
- Statistiques, « Origine des recettes » : nouvelle ligne « Commissions ».
- Archivage du grand livre : regroupée sous `archive:plateformes`, comme les brevets et les filiales.

## Interface

Section « Plateformes » dans l'onglet Marché, une carte par plateforme :

```
Jeu                                  1,7 M clients
Catalogue ▰▰▰▱▱ 50/100, stable
Ventes de tes consoles +4 %
34 M€ de commissions par an
Commission  [10 %] (20 %) [30 %]
Prochain changement possible : 1985 · M3
```

- Une plateforme fermée s'affiche en une ligne avec sa condition : « Mobile : dès 2008, avec un premier smartphone, une tablette ou une montre. »
- Avant de changer, chaque choix montre ce qu'il vise : catalogue visé et commission par an à terme.
- Boutons inactifs en lecture seule et pendant l'attente d'un an.

## Sauvegarde

Version 20. `GameState.platforms` : pour chaque id, `{ openWeek: number | null, fee: 10 | 20 | 30, feeWeek: number | null, catalogue: number }`. Les parties v1 à v19 reçoivent trois plateformes fermées. Dans une partie avancée, elles ouvrent à la semaine suivante avec un catalogue 0 : pas de commissions rétroactives.

## Équilibrage à vérifier au robot

Mesures de départ, une partie de robot : 1,7 M de consoles en 3 ans vers 1979, 7,6 M de mobiles, tablettes et montres vers 2019, environ 7 Md€ de chiffre d'affaires en 2019. Le robot ne lance pas d'OS aux années relevées, il faut donc aussi une série où il en vend.

Sur 10 parties (5 départs × 2 stratégies) :

1. Trésorerie moyenne en 2020 entre 10 et 40 Md€ pour chaque stratégie.
2. Commissions de 2019 entre 2 et 6 % du chiffre d'affaires, à 20 %, pour la stratégie des gros produits.
3. Aucune anomalie d'invariant.

Sur des simulations simples d'une plateforme :

4. Sur 10 ans de base qui grandit, 10 ou 20 % rapporte plus que 30 % (commissions + ventes en plus).
5. Sur les 2 ans qui suivent la fin des ventes, passer à 30 % rapporte plus que rester à 10 ou 20 %.

Première estimation avec les valeurs de départ, 250 € et +15 % (calcul simple hors moteur, 2 000 € par appareil et 40 % de marge, valeurs supposées) :

| Situation | 10 % | 20 % | 30 % |
|---|---|---|---|
| Croissance, 10 ans : commissions + ventes en plus | 323 M€ | 358 M€ | 286 M€ |
| Fin de vie, 2 ans : commissions | 38 M€ | 68 M€ | 84 M€ |

Mobile en 2019, à 20 % : environ 199 M€ par an, soit 2,9 % du chiffre d'affaires. 

### Mesures au robot

| Série (5 départs chacune) | Trésorerie 2020 moyenne | Commissions 2019 |
|---|---|---|
| Gros produits, sans plateformes | 32,2 Md€ | 0 |
| Gros produits, valeurs de départ (250 €, +15 %) | 47,3 Md€, hors cible | 2,5 à 3,6 % |
| Gros produits, valeurs finales, 10 % | 37,4 Md€ | 1,4 à 1,8 % |
| **Gros produits, valeurs finales, 20 %** | **37,8 Md€** | **2,1 à 3,1 %** |
| Gros produits, valeurs finales, 30 % | 33,1 Md€ | 1,8 à 2,5 % |
| Petits produits, sans plateformes | 15,6 Md€ | 0 |
| **Petits produits, valeurs finales, 20 %** | **19,5 Md€** | **0,2 à 0,4 %** |
| Gros produits + un OS tous les 3 ans, sans plateformes | 41,0 Md€ | 0 |
| Gros produits + un OS tous les 3 ans, valeurs finales | 51,3 Md€ | 2,3 à 3,2 % |

- Aucune anomalie d'invariant. Les séries à 10 et 30 % ont été mesurées avec un `demi` d'1 million pour Ordinateurs, sans effet ici : ce robot ne vend pas d'OS.
- Le robot ne vend que 0,08 à 0,18 million d'OS sur 3 ans. Avec un `demi` d'1 million, le catalogue restait sous 13 ; à 150 000, il monte entre 29 et 45.
- Les parties d'une même série varient beaucoup (18,7 à 64,0 Md€ pour les gros produits). Les moyennes sont donc indicatives.
- Le robot qui vend aussi des OS dépassait déjà 40 Md€ sans les plateformes. Cette série était un contrôle, pas un critère.

Si un critère échoue, les valeurs changent dans `platforms.ts`. Si les valeurs seules ne suffisent pas, je reviens vers l'utilisateur avant de changer une règle.

## Repères réels et simplifications

- **1984, Jeu** : Hudson et Namco auraient versé 30 % à Nintendo, dont 10 % de licence et 20 % de fabrication des cartouches (Wikipédia, source secondaire).
- **2008, Mobile** : l'App Store ouvre le 10 juillet avec 500 applications (Apple) et laisse 70 % aux développeurs.
- **1984, Ordinateurs : simplification assumée.** La boutique équivalente d'Apple pour ordinateurs, le Mac App Store, date du 6 janvier 2011 (Apple). Attendre 2011 laisserait l'OS sans rôle pendant l'essentiel de la partie.

## Tests

- Moteur : ouverture (année et produit), base sur 3 ans, catalogue vers sa cible, commission de la semaine, aide aux ventes, changement une fois par an, écriture unique, archivage, origine des recettes.
- Sauvegarde : migration v19 vers v20, valeurs invalides refusées (commission hors liste, catalogue hors 0–100).
- Interface : carte ouverte, carte fermée, boutons bloqués, lecture seule.
- Navigateur à 375 et 1280 px.

## Livraison

Version 0.52.0, CHANGELOG, feuille de route (lot 44), README.

## Laissé au constructeur

- Style des cartes, dans les jetons CSS existants.
- Textes exacts, au tutoiement.
- Arrondi du catalogue sauvegardé, tant que le calcul reste déterministe.
