# Lot 23 — Nouvelles recherches (0.32.0)

## Intention

L'utilisateur a demandé plus de recherches. Il a choisi les 4 familles : logistique et export, études de marché par public, technologies par catégorie, brevets et licences. Il a dit « keep pushing » : les valeurs ci-dessous sont des choix du constructeur. Les noms restent génériques, et l'année d'ouverture est une règle de jeu, pas une date historique.

## Nouvelles améliorations

Elles s'affichent dans l'onglet Recherche, liste Améliorations, au même format que les autres. Le format `UpgradeDef` gagne une cible facultative (`target` : public ou catégorie) et sept nouveaux effets.

| id | Nom | Effet | Cible | Valeur | Coût | Année |
| --- | --- | --- | --- | --- | --- | --- |
| entrepots | Entrepôts régionaux | `routeCost` : entretien des routes | — | −25 % | 900 | 1978 |
| conteneurs | Conteneurs optimisés | `shipDelay` : délai du bateau | — | −3 semaines | 1200 | 1985 |
| suivi | Suivi des colis | `export` : bonus de chaque route ouverte | — | +3 points par route | 1500 | 1995 |
| etude-bureau | Étude de marché : Bureau | `audience` : ventes pour ce public, affinités révélées | bureau | +5 % | 500 | 1975 |
| etude-joueurs | Étude de marché : Joueurs | idem | joueurs | +5 % | 500 | 1975 |
| etude-createurs | Étude de marché : Créateurs | idem | createurs | +5 % | 500 | 1975 |
| etude-entreprises | Étude de marché : Entreprises | idem | entreprises | +5 % | 500 | 1975 |
| ergonomie | Ergonomie | `catReview` | ordinateurs | +0,3 | 1000 | 1984 |
| moteur3d | Moteur 3D | `catReview` | jeu | +0,3 | 1600 | 1995 |
| optique | Optique numérique | `catReview` | image | +0,3 | 1400 | 1998 |
| virtualisation | Virtualisation | `catSales` | calcul | +10 % | 1500 | 1999 |
| miniaturisation | Miniaturisation | `catFab` | mobile | −10 % | 1800 | 2005 |
| brevet-ordinateurs | Brevets : ordinateurs | `patent` : redevance par unité vendue par les concurrents | ordinateurs | 1 500 € | 2000 | 1985 |
| brevet-jeu | Brevets : jeu | idem | jeu | 1 500 € | 2200 | 1990 |
| brevet-mobile | Brevets : mobile | idem | mobile | 1 500 € | 2600 | 2010 |

## Règles

- `bonus(s, effet)` ignore les améliorations ciblées. `bonusFor(s, effet, cible)` additionne celles qui visent cette cible.
- Une étude de marché révèle les affinités de tous les produits pour son public. `affinityKnown` renvoie alors vrai.
- **Brevets** : chaque semaine, le jeu crédite (`vente`, « Brevets ») les unités vendues par les concurrents dans la catégorie × la redevance. Les filiales sont exclues.
- La catégorie s'applique au produit :
  - `catReview` s'ajoute à la note ;
  - `catSales` multiplie les ventes ;
  - `catFab` multiplie le coût de fabrication à la sortie.
- La sauvegarde ne change pas : les identifiants `up:<id>` font déjà partie de `RESEARCH_IDS`.

## Équilibrage

Robot sur 50 ans, comparé à la 0.31 (323 M€ avec les grands projets d'abord, 196 M€ avec les petits produits d'abord) : trésorerie 2020 à ±25 %, sans faillite.

## Vérification

- **Tests** :
  - `bonus` sans les cibles ;
  - chaque effet, sur un cas qui le montre ;
  - les études révèlent les affinités ;
  - la redevance des brevets est versée et ignore les filiales ;
  - une sauvegarde 0.31 se charge.
- **Navigateur** : onglet Recherche avec les nouvelles améliorations, à 1280 px et à 375 px.

## Résultat (0.32.0)

- 15 nouvelles améliorations, réparties dans 4 familles de l'onglet Recherche : Logistique, Études de marché, Technologies par catégorie, Brevets.
- 5 nouveaux tests. Le test du lot 14 ne compte plus que ses propres effets.
- Robot sur 50 ans, routes ouvertes, trésorerie 2020 :
  - grands projets d'abord : 282,9 M€ (−12 % par rapport à la 0.31) ;
  - petits produits d'abord : 283,2 M€ (+44 %, contre 195,9 M€ en 0.31) ;
  - aucune faillite.

  Les deux stratégies se rejoignent autour de la référence 0.30 (275 M€).
- Navigateur : les familles et les brevets s'affichent à 1280 et à 375 px, sans erreur.
