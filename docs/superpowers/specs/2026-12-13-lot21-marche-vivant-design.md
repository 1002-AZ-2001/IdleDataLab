# Lot 21 — Marché vivant (0.30.0)

## Intention

L'utilisateur veut trois choses :

- des catégories pour trier les produits ;
- une part de marché qui évolue selon les années ;
- des ventes qui dépendent du public visé, avec une hype plus forte.

Conception validée le 2026-12-13 (« Valide, go natif »).

## Ce qui change

1. **Catégories** (`CATEGORIES`, `ArchDef.category`). La fenêtre « Nouveau produit » est groupée par catégorie, et l'onglet Marché affiche les marchés de l'année par catégorie.
   - Calcul et pro : calculatrice, serveur, supercalculateur.
   - Ordinateurs : micro-ordinateur, portable, OS.
   - Jeu : console, console portable, casque VR.
   - Mobile : smartphone, tablette, montre.
   - Image et son : appareil photo, baladeur.
2. **Courbe de vie** (`ArchDef.life = { rise, peak?, fall, floor }`). `marketCurve(arch, année)` donne un coefficient :
   - 0,4 l'année où le produit apparaît ;
   - 1 au bout de `rise` années ;
   - stable jusqu'au `peak` ;
   - ensuite, baisse de `fall` par an, sans descendre sous `floor`.

   Les ventes sont multipliées par ce coefficient. « Marché : X % » devient la part de l'année : `marketShare × courbe`, rapportée aux produits déjà apparus. Une flèche indique la tendance (↗, ↘ ou →).

   Pics calés sur des chiffres réels :
   - Micro-ordinateur 2011 ([Statista](https://www.statista.com/chart/amp/5241/global-pc-shipments-since-2008)).
   - Smartphone 2016 ([Statista](https://www.statista.com/chart/amp/12798/global-smartphone-shipments)).
   - Appareil photo 2010 ([Imaging Resource](https://imaging-resource.com/NEWS/1297728975.html)).
   - Baladeur 2008 ([Statista](https://www.statista.com/statistics/276307/global-apple-ipod-sales-since-fiscal-year-2006)).
   - Tablette 2014, premier recul ([Business Wire / IDC](https://businesswire.com/news/home/20150202005241/en/Worldwide-Tablet-Shipments-Experience-First-Year-Over-Year-Decline-in-the-Fourth-Quarter-While-Full-Year-Shipments-Show-Modest-Growth-According-to-IDC)).

   Choix du constructeur pour les autres :
   - calculatrice : pic en 1985 ;
   - console : stable ;
   - serveur, supercalculateur, montre et casque VR : en hausse ;
   - OS : suit le micro-ordinateur ;
   - portable : pic en 2015 ;
   - console portable : pic en 2005.
3. **Taille du public** : `audienceSize(arch, public)` vaut 0,5, 0,75, 1 ou 1,25 selon l'affinité de 0 à 3. Elle multiplie les ventes et s'affiche dans la fenêtre (« public très petit, petit, moyen ou grand »), avec la mention « ? » tant que l'affinité est inconnue.
4. **Hype plus forte** : `hypeBoost = 1 + (hype / 100) × HYPE.power × (1 − âge / (HYPE.weeks × HYPE.length))`. Valeurs de départ : `power` 2, `length` 1,5.

## Non-objectifs

- Pas de changement de sauvegarde (`GAME_VERSION` 11).
- Pas de logistique (lot 22) ni de recherche (lot 23).

## Équilibrage

Robot sur 50 ans : trésorerie 2020 à ±25 % de la 0.29, sans faillite. Le robot peut régler `marketShare`/`market`, la courbe et `HYPE.power`.

## Vérification

- Tests :
  - toutes les architectures ont une catégorie ;
  - `marketCurve` : 0,4 à l'apparition, 1 au pic, plancher atteint ensuite ;
  - pics sourcés : courbe(pic) ≥ courbe(pic ± 4) ;
  - la somme des parts de l'année vaut 1 ;
  - `audienceSize` suit l'affinité ;
  - la hype plus forte vend plus la 1re semaine ;
  - une partie 0.29 se charge.
- Navigateur : fenêtre Nouveau produit groupée, part et flèche, taille du public ; onglet Marché ; 1280 et 375 px.

## Résultat (0.30.0)

- **Implémentation** : catégories, courbes, part de l'année, tendance, taille du public, hype. 6 tests ; 2 anciens tests mis à jour (hype).
- **Écarts réglés au robot** :
  - courbe d'un marché neuf à 0,85 au départ, au lieu de 0,4 ; un marché déjà là en 1970 démarre à 1 ;
  - taille du public de 0,4 à 1, au lieu de 0,5 à 1,25 ;
  - facteur global des ventes ×1,45 (`MARKET`).
- **Correctif** (relecture Codex) : la formule des ventes recevait l'année de jeu (1, 2, 3…) au lieu de l'année du calendrier, donc la courbe ne changeait rien aux ventes. Corrigé avec `calYear(n)`, et couvert par un test : un micro-ordinateur vend deux fois moins en 2030 qu'en 2011.
- **Équilibrage**, après le correctif, avec ventes ×1,45 : trésorerie 2020 de +9 % (grands projets d'abord) et +6 % (petits produits d'abord), sans faillite.
- **Navigateur** :
  - catégories dans « Nouveau produit », avec la part et la flèche ;
  - taille du public, ou « ? » si inconnue ;
  - « Marchés de l'année » dans l'onglet Marché ;
  - à 1280 et 375 px : aucun débordement ni erreur.
