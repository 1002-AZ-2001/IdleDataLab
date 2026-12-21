# Lot 38 — Équilibrage d'ensemble (0.46.0)

## Intention
Après les lots 34 à 37, l'économie s'emballait et dépendait du hasard : la date du campus (seuil de 22 M de fans) variait de 1988 à 2018 selon un « tube » sorti tôt ou non, et décidait presque toute la fortune de 2020.

## Cibles (validées par l'utilisateur)
1. Campus entre 2000 et 2008 pour un bon joueur, plus de date « par chance ».
2. Trésorerie 2020 entre 10 et 40 Md€.
3. ~~Stratégies à moins de 30 % l'une de l'autre~~ — abandonnée par l'utilisateur (marchés de tailles réalistes).
4. Perf malin au plus +20 % par rapport à tout Normal.

## Méthode
- A (validée) : régler les chiffres, mesurés sur 10 parties de robot (5 dates de départ × 2 stratégies).
- A ne suffisant pas pour le campus, nouvelle règle validée par l'utilisateur : campus dès 1995, 5 M de fans, la date dépend surtout de la trésorerie (`LocationDef.year`).

## Valeurs retenues
- `MARKET.boost` 1,38 → 1,2 ; campus 4,5 → 6,5 Md€, 22 → 5 M de fans, dès 1995.
- `TUNE` : Éco coût ×0,8 → ×0,9 ; Perf Technique ×1,25 → ×1,15 ; bonus de note par composant clé 0,15 → 0,05.

## Résultats et écarts assumés
Voir `docs/feuille-de-route.md` (lot 38). Campus un peu tard (6/10 dans la cible) ; Perf sur composants clés +30 % en moyenne, dans le bruit du robot.
