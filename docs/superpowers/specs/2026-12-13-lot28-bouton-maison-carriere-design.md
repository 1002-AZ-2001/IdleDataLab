# Lot 28 — Bouton Maison retiré, Carrière lisible (0.37.0)

## Intention

Le joueur veut retirer le bouton Maison (« Recentrer la vue ») de la scène, et rendre l'onglet Carrière lisible : les jalons avec une barre de progression (« 10 M€ en caisse », « Un million de fans ») écrasent leur titre dans une colonne étroite, avec des montants longs (« 1 854 021,40 € / 10 000 000 € »).

## Objectifs

- Retirer le bouton « Recentrer la vue » de la scène 3D (et son CSS). La caméra reste orientable et zoomable ; elle n'est plus réinitialisée à la demande.
- Jalon à atteindre : titre sur sa propre ligne, puis la barre et le chiffre sur la ligne suivante, sur toute la largeur de la colonne.
- Chiffres courts : au-delà d'un million, « 1,85 M€ / 10 M€ », « 143 529 / 1 M » ; en dessous, le format actuel sans centimes pour l'argent.

## Hors périmètre

- Pas de changement des jalons eux-mêmes (seuils, récompenses) : le lot 29 les mettra à l'échelle.

## Approches

1. **Titre au-dessus, barre + chiffre en dessous, chiffres courts (retenue)** : lisible dans les 3 colonnes, sans changer la grille.
2. Passer les groupes de jalons sur 1 ou 2 colonnes : plus de place, mais l'onglet devient plus long à faire défiler.

## Décisions (constructeur)

- Formateurs purs `shortNum(n)` et `shortEur(cents)` dans `src/game/engine.ts` : < 1 000 000 → format entier actuel ; < 1 000 000 000 → « x,xx M » (2 décimales au plus, zéros retirés) ; sinon « x,xx Md ». `shortEur` ajoute « € » et ignore les centimes.
- `goalValue` utilise ces formateurs pour l'argent et les nombres.
