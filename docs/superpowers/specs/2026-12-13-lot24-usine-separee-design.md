# Lot 24 — Usine séparée et véhicules (0.33.0)

## Intention

L'utilisateur a demandé de séparer l'usine des bureaux pour obtenir une scène plus esthétique, adaptée à chaque étape (dessin de référence : un bâtiment « USINE » à droite des bureaux). Il veut aussi voir la logistique dans la scène. Il a dit « keep pushing » : les choix ci-dessous sont ceux du constructeur.

## Ce qui change

Selon l'étape :

- **Garage et atelier** : rien ne change. Une seule pièce, pas de fabrication.
- **Usine et campus** :
  - La fabrication quitte la pièce principale et s'installe dans un **bâtiment séparé**, derrière à droite des bureaux (x à 1,2 case après eux, y entièrement derrière leur mur du fond) : elle ne cache jamais l'intérieur des bureaux. Il garde ses murs, sa réception, sa chaîne, son banc de test, son emballage et son quai. Le camion de livraison se gare à sa droite.
  - La pièce principale garde les bureaux, l'établi et le mur des produits.
  - Taille du bâtiment séparé : 8 × 6 cases à l'usine, 9 × 7 au campus.

Logistique visible devant l'usine :

| Route ouverte | Ce qu'on voit |
| --- | --- |
| Camion (lot 22) | Un semi-remorque bleu |
| Bateau | Une pile de conteneurs colorés |
| Avion | Un avion-cargo garé sur un tarmac |

Le kiosque du réseau de boutiques se place lui aussi devant l'usine.

## Modèle

Le modèle de scène gagne trois éléments :

- `factory: { x, y, w, d, h } | null` : position du bâtiment dans le monde.
- `outside.vehicles: { kind: 'semi' | 'containers' | 'plane', x, y, w, d }[]` : véhicules visibles, selon `world.routes`.
- `flow` : ses coordonnées deviennent **locales au bâtiment d'usine**. Les dessins traduisent le groupe.

Le cadrage (`view`) couvre l'usine, son camion et ses véhicules.

## Non-objectifs

- Aucune règle ni sauvegarde ne change.
- Aucune nouvelle cible cliquable.

## Vérification

- **Tests** :
  - pas d'usine au garage ni à l'atelier ;
  - à l'usine et au campus, le bâtiment est séparé de la pièce, sans chevauchement ;
  - les postes du flux tiennent dans l'usine ;
  - le camion est dehors ;
  - les véhicules apparaissent selon les routes et ne chevauchent ni bâtiment, ni voiture, ni camion ;
  - le cadrage contient tout ;
  - les tests des lots 19 et 20 sont adaptés au nouveau repère.
- **Navigateur** : captures 3D et 2D de l'usine et du campus, routes ouvertes et fermées, à 1280 et 375 px.
