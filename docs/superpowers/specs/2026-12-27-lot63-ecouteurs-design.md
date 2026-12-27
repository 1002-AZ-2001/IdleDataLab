# Lot 63 : écouteurs sans fil (0.70.0)

Statut : en attente de validation. Suite du lot 62.

## But

Un quinzième produit, daté de 2016 : les écouteurs sans fil. Il redonne vie à la catégorie « Image et son », dont les deux marchés baissent après 2010, et récompense une gamme complète.

## Choix du joueur

- Les écouteurs se vendent mieux si l'entreprise vend aussi des smartphones. L'inverse n'est pas vrai.
- Catégorie « Image et son ».
- À l'établi, le prototype est un boîtier de charge ouvert, avec les deux écouteurs dedans.

## Le produit

| Réglage | Valeur | Raison |
| --- | --- | --- |
| Année | 2016 | [AirPods en vente le 13 décembre 2016](https://www.apple.com/newsroom/2016/12/apple-airpods-are-now-available/). Les premiers modèles datent de [fin 2015](https://soundguys.com/true-wireless-earbuds-turn-ten-a-decade-of-development-109189), mais restent confidentiels |
| Lieu | Atelier | Comme le baladeur et la montre |
| Fans requis, recherche | 3 000 000 ; 150 points | Comme la montre |
| Coût de développement | 400 000 € | Entre le baladeur (350 000 €) et la montre (500 000 €) |
| Taille du marché | 6 | Mesurée, voir « Équilibre » |
| Vie du marché | Monte pendant 5 ans, puis reste plein | [Environ 300 millions d'unités en 2021](https://www.phonearena.com/news/apple-airpods-lost-market-share-samsung-galaxy-buds-2021_id138951), [334 millions en 2025](https://www.phonearena.com/news/q1-2026-global-wireless-earbuds-market-report-apple-supremacy-more-impressive_id181024) |
| Clientèles | Bureau 3, Joueurs 2, Créateurs 2, Entreprises 1 | Comme le baladeur, avec un peu d'usage professionnel |
| Composants | Processeur, mémoire, carte mère, son, batterie, connectique | Une [puce audio Bluetooth, de la mémoire, des micros et une batterie](https://electronics360.globalspec.com/article/21158/techinsights-teardown-sennheiser-momentum-true-wireless-2) par écouteur ; pas d'écran |

### Style

- **Formes** : À tige, Bouton, Contour d'oreille, puis Intra-auriculaires et Ouverts.
- **Finitions** : plastique, métal, aluminium, céramique.
- **Détails** : aucun, étui coloré, logo, boîtier à charge sans fil.

Chaque forme a son dessin et son volume à l'établi. Le boîtier est toujours ouvert, couvercle levé, deux écouteurs visibles et un voyant.

### Lien avec les smartphones

- Bonus de ventes = 30 % × S ÷ (S + 1 000 000), où S est le nombre de smartphones que l'entreprise a vendus depuis 3 ans.
- Il ne dépasse donc jamais 30 %. Sans smartphone, il vaut 0 : aucun malus.
- Il est recalculé chaque semaine à partir des ventes déjà enregistrées. Rien de plus dans la sauvegarde.
- La fenêtre de sortie l'affiche pour les écouteurs : « Tes smartphones : ventes +16 % », ou « Vends aussi des smartphones pour gagner jusqu'à +30 % de ventes ».
- L'idée vient d'un fait : aux États-Unis, en 2025, [59 % des propriétaires d'iPhone qui ont des écouteurs Bluetooth utilisent des AirPods](https://macrumors.com/2025/07/16/airpods-pro-3-to-turn-around-sales-flatline). Le chiffre de 30 % est un réglage du jeu, pas une mesure.

### Concurrents

| Marque | Modèle | Année | Source |
| --- | --- | --- | --- |
| Pomme | jePods | 2016 | [13 décembre 2016](https://www.apple.com/newsroom/2016/12/apple-airpods-are-now-available/) |
| Sonix | Sonix Bulle | 2017 | [Premier modèle montré à l'IFA 2017, vendu en octobre](https://hearinghealthmatters.org/hearing-technologies/2017/sony-unveils-wf-1000x-hearable-wireless-airpods/) |
| Samsong | Galaxie Boutons | 2019 | [8 mars 2019](https://www.wikipedia.org/wiki/Galaxy_Buds) |

## Équilibre

Prototype jetable, hors du dépôt. Même partie de fin 2019, dix ans de jeu, une sortie par trimestre en alternance avec un smartphone :

| Second produit | Marge moyenne par produit | Gain sur 10 ans |
| --- | --- | --- |
| Appareil photo | 73 M€ | 5,7 Md€ |
| Montre | 221 M€ | 8,6 Md€ |
| Tablette | 302 M€ | 10,1 Md€ |
| **Écouteurs, sans bonus** | 300 M€ | 10,4 Md€ |
| **Écouteurs, avec bonus** | 337 M€ | 11,1 Md€ |
| Smartphones seuls, pour comparer | 618 M€ | 18,9 Md€ |

- Les écouteurs deviennent le meilleur second produit, de peu. Le smartphone reste loin devant.
- Seuls, sans aucun smartphone, ils rapportent 7,7 Md€ en dix ans : jouable, sans dominer.
- Une taille de marché de 12 a été essayée et écartée : 515 M€ par produit sans bonus, plus qu'un smartphone vendu en alternance (468 M€).
- Un seul robot et une seule partie de départ. À mesurer de nouveau avec le vrai code.

## Approches étudiées

1. **Bonus calculé depuis les ventes enregistrées (retenue).** Même principe que les clients des plateformes. Rien à enregistrer, et le bonus baisse tout seul si le joueur arrête les smartphones.
2. Ajouter les écouteurs à la plateforme Mobile. Presque gratuit à coder, mais le bonus dépendrait des applications, pas des smartphones, et l'aide resterait à 8 %.
3. Un bonus fixe dès qu'un smartphone est en vente. Plus simple à comprendre, mais un seul mauvais smartphone suffirait.

## Règles techniques

- `hardware.ts` : identifiant `earbuds`, à ajouter dans `ArchId`, `ARCHS`, `ARCH_SLOTS` et les styles.
- Nouvelle règle dans `src/content/companion.ts` (valeurs) et `src/game/companion.ts` (`companionBase`, `companionSales`), pures. `engine.ts` les ajoute au facteur de ventes, à côté du catalogue de plateforme.
- `Preview.tsx`, `protoVolumes.ts` et `iconArt.tsx` : dessin, volumes et icône. Volumes simples déjà utilisés, aucun fichier 3D ajouté.
- Sauvegarde inchangée (v22). Une sauvegarde qui contient des écouteurs ne s'ouvre pas dans une version plus ancienne.
- Le succès « Touche-à-tout » demande un produit de plus. S'il est déjà débloqué, il reste acquis.

## Hors du lot

- Réduction de bruit ou traduction comme recherches à part.
- Un effet des écouteurs sur les smartphones.
- Les personnages à l'étage, l'icône de l'application, le découpage de `engine.ts`.

## Points à surveiller

- Le bonus vaut 0 sans smartphone, ne dépasse jamais 30 %, et baisse trois ans après l'arrêt des smartphones.
- Les smartphones des concurrents et des filiales ne comptent pas.
- Une partie déjà après 2016 voit les écouteurs tout de suite à rechercher.
- À 375 px, la fenêtre « Nouveau produit » et la phrase du bonus ne débordent pas.
- Le calcul d'une semaine ne s'allonge pas de plus de 5 %, même en 2090.

## Plan

### Tâche 1 : le produit

- [x] Tests, en échec d'abord : année, lieu, composants, catégorie, vie du marché, verrou avant 2016 ; trois concurrents à leur date ; produit créé, enregistré puis rechargé. Étendre les listes de produits de `game`, `preview` et `garage`.
- [x] `hardware.ts`, `rivals.ts` ; commit.

### Tâche 2 : le dessin

- [x] Tests, en échec d'abord : cinq formes différentes, en dessin et en volumes, dans les limites de l'établi ; deux écouteurs et un couvercle dans chaque volume.
- [x] `Preview.tsx`, `protoVolumes.ts`, `iconArt.tsx` ; captures relues ; commit.

### Tâche 3 : le lien avec les smartphones

- [x] Tests, en échec d'abord : 0 sans smartphone, 15 % pour un million d'unités, jamais plus de 30 %, fenêtre de trois ans, aucun effet sur les autres produits, phrase affichée à la sortie.
- [x] `companion.ts` (contenu et moteur), `engine.ts`, `Dialogs.tsx` ; commit.

### Tâche 4 : équilibre et livraison

- [x] Mêmes mesures avec le vrai code. Cible : au-dessus de la montre et sous le smartphone, avec et sans bonus. Temps de calcul comparé à la 0.69.
- [x] Navigateur à 375 et 1 280 px, partie en 2015, 2016 et 2026 : Nouveau produit, Composants, Esthétique, Sortie, établi, Marché. Aucune erreur ni avertissement.
- [x] Version 0.70.0, CHANGELOG, feuille de route, README, relecture complète, PR.

## Résultats avec le vrai code

Dix ans de jeu depuis 2019, en alternance avec un smartphone ; marge moyenne par produit.

| Second produit | Marge | Smartphone de la même partie |
| --- | --- | --- |
| Appareil photo | 70 M€ | 485 M€ |
| Montre | 206 M€ | 481 M€ |
| Tablette | 321 M€ | 469 M€ |
| **Écouteurs, avec bonus** | **328 M€** | 497 M€ |

- Écouteurs seuls : 290 M€ par produit, sans bonus. Smartphone seul : 621 M€.
- Coût du bonus : 0,084 ms par modèle en vente en 2090 dans la première version, soit 8 % d'une semaine de jeu. Lecture depuis la dernière vente : 0,012 ms, environ 1 %.
- Deux défauts d'affichage plus anciens, trouvés aux captures et corrigés :
  - Fenêtre Esthétique : le prix d'une option ne pouvait pas passer à la ligne. La coupure entre deux groupes insécables dépend de leur élément parent ([CSS Text](https://www.w3.org/TR/css-text-3/)) : l'espace est maintenant entre les deux.
  - Onglet Marché : colonne des pourcentages trop étroite. La [sous-grille CSS](https://web.dev/articles/css-subgrid) demanderait d'imbriquer des listes séparées ; une colonne plus large suffit.
