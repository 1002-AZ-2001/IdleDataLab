# Lot 45 — Onglets plus courts (design)

## Intention

Au téléphone, les onglets Recherche, Statistiques et Marché sont devenus trop longs : le joueur fait défiler des listes déjà traitées pour trouver ce qui demande une action. Ce lot montre d'abord l'utile et replie le reste, sans rien changer de place.

## Mesures de départ

Panneau du bureau à 375×812, partie de robot de 2011 (385 produits, 57 gammes). Une partie de joueur est plus courte, mais les mêmes listes s'allongent avec les années.

| Onglet | Écrans | Ce qui l'allonge |
|---|---|---|
| Recherche | 25,1 | 68 lignes affichées pour 20 recherches possibles ; Formation, environ 2 090 px |
| Statistiques | 19,8 | 17 fiches produit de 400 à 470 px |
| Marché | 15,3 | 57 gammes (3 125 px), Plateformes (1 351 px), 10 dernières sorties (792 px) |

## Objectifs

- Même partie, à 375 px : Statistiques et Marché à 6 écrans au plus, Recherche à 8 au plus. Recherche garde ses 20 recherches possibles visibles, d'où un objectif moins serré.
- Toute information d'aujourd'hui reste accessible en un appui de plus au maximum.
- Les zones à déplier ajoutées ou modifiées font au moins 44 px de haut.

## Hors sujet

- Carrière (10,7 écrans), Entreprise et Journal : à revoir après ce lot si l'approche plaît.
- Moteur, économie et sauvegarde : aucun changement (reste v20).
- Sous-onglets, recherche globale, nouveau tri du catalogue.

## À éviter

- Cacher une action urgente derrière un pli sans l'annoncer dans le titre.
- Un pli qui se referme tout seul après une action.
- Un onglet qui paraît vide dans une partie neuve.

## Approches

- **A. Raccourcir sur place (choisie par l'utilisateur).** Rien ne change de place, les listes longues se replient.
- B. Sous-onglets : un sujet par page, mais un appui de plus partout, et les longues listes restent longues. Écartée.

## Recherche

```
[À rechercher 20] [Tout] [Processeur 1] [Connectique 1] …
Processeur                         1 à rechercher
  Core i7 · 2008 · Technique 210     [Rechercher · 220 pts]
  ▸ 15 autres : 12 acquises, 3 à venir
▸ Formation · 16 employés
```

- Dans chaque famille, les recherches possibles d'abord. Les acquises et les verrouillées vont dans un pli dont le titre donne les deux nombres.
- Une famille sans recherche possible (filtre « Tout » ou famille choisie) montre directement ses lignes, comme aujourd'hui.
- Les étiquettes de filtre ne gardent que « À rechercher », « Tout », les familles avec une recherche possible, et la famille choisie.
- Formation devient un pli fermé. Sans équipe, son message actuel reste visible.
- Le texte d'explication passe à une phrase : « Le développement et tes chercheurs rapportent des points chaque semaine. »

## Statistiques

```
▾ P385 · 7,3/10        362/sem    +2,63 M€
   [Comparer] [Successeur] [Solder −20 %] [Retirer]
   Vendus … Recettes … Bénéfice …
▸ P384 · 7/10          231/sem    +212 M€
▸ P370 · 6,8/10        terminé    +41 M€
▸ Filiales · 6         9,7 M€/sem
```

- Chaque fiche produit devient un pli. Titre : icône, nom, note, ventes de la dernière semaine (ou « terminé »), bénéfice.
- Un scandale, un rappel ou un produit remplacé s'affiche aussi dans le titre.
- La fiche la plus récente en vente est ouverte, les autres fermées. S'il n'y a qu'un produit, il est ouvert.
- Filiales devient un pli fermé, avec leur nombre et leur total par semaine.
- Le filtre et la pagination du catalogue ne changent pas.

## Marché

```
▸ Jeu · 20 %      catalogue 53 ↘      38 M€/an
▸ Mobile · 20 %   catalogue 32 ↗      49 M€/an
Tes gammes · les 5 mieux notées
  …
  [Voir les 57 gammes]
```

- Chaque plateforme ouverte devient un pli : commission, catalogue avec tendance, commissions par an. Elle est ouverte si c'est la seule.
- Tes gammes : triées par réputation, sans réputation en dernier. 5 lignes, puis « Voir les 57 gammes », et « Réduire ».
- Dernières sorties : 5 lignes, puis « Voir les 10 sorties ».

## Comportement commun

- Plis natifs (`<details>`), utilisables au clavier, avec le contour de focus existant.
- L'état d'un pli tient tant que l'onglet reste affiché. Il n'est pas gardé ensuite (choix du constructeur).
- Un bouton « Voir tout » garde le focus et annonce son état (`aria-expanded`).
- Les plis s'ouvrent sans animation.

## Tests et vérification

- Interface (jsdom) : recherches possibles visibles et autres dans le pli ; famille sans recherche possible ; fiche récente ouverte et autres fermées ; alerte visible dans un titre fermé ; plateforme seule ouverte ; 5 gammes puis toutes ; état gardé après une action.
- Navigateur à 375 et 1280 px : longueurs mesurées contre les objectifs, hauteur des zones à toucher, pas de défilement horizontal, partie neuve lisible, aucune erreur du jeu.

## Livraison

Version 0.53.0, CHANGELOG, feuille de route (lot 45), README si une description d'écran change.

## Laissé au constructeur

- Style des plis, dans les jetons CSS existants.
- Découpage du code : un composant de pli et une liste limitée partagés, plutôt que trois versions.
