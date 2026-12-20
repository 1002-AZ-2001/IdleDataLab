# Lot 37 — Saison des fêtes et garantie (0.45.0)

## Intention
Les ventes sont identiques toute l'année et les défauts sont du tout ou rien. L'utilisateur a validé : des ventes saisonnières neutres sur l'année, et une garantie choisie à la sortie.

## Saison des fêtes
- Multiplicateur de ventes par mois : janvier ×0,8, novembre ×1,3, décembre ×1,6, les autres ×1 ; divisé par la moyenne (12,7 / 12) pour que le total annuel ne change pas. Novembre + décembre ≈ 22,8 % de l'année.
- Repère réel : ≈ 19 % des ventes de détail américaines (NRF, moyenne 5 ans), 16,7 % si les ventes étaient régulières (Statista) ; l'électronique est au-dessus.
- L'écran de sortie indique le mois et le facteur de saison.

## Garantie (choisie à la sortie, avec le prix)
| Durée | Coût par unité | Ventes | Scandale |
|---|---|---|---|
| 1 an | +0 % | +0 % | fans perdus ×1 |
| 2 ans | +2 % | +3 % | ×1 |
| 3 ans | +4 % | +6 % | ×0,5 |
- Dès 2002, 1 an n'est plus proposé (garantie légale européenne de 2 ans, directive 1999/44/CE à transposer avant le 1er janvier 2002, remplacée par la directive 2019/771). Défaut : 1 an avant 2002, 2 ans ensuite.
- `releaseProduct(s, pid, price, warranty?)` ; `Product.warranty` (1, 2 ou 3).

## Sauvegarde
v18 : `warranty` ajouté à chaque produit (1 par défaut). Vérification : entier 1 à 3.

## Non-objectifs
Service après-vente global (option écartée), réglage d'ensemble de l'économie (lot 38).
