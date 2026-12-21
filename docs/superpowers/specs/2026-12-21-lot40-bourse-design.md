# Lot 40 — Introduction en bourse (0.48.0)

## Intention
Donner un défi neuf à la fin de partie : de l'argent tout de suite contre des objectifs de croissance, sans fin de partie (choix de l'utilisateur : « pression douce »).

## Règles (valeurs de départ, réglées au robot)
- **Entrée** : dès 1980 (ajouté au lot 42) et l'usine, si le chiffre d'affaires des 48 dernières semaines (écritures de recettes) atteint 500 M€. Capitalisation = 3 × chiffre d'affaires × cours / 100. On vend 25 % du capital ; cours de départ 100.
- **Chaque nouvelle année** : objectif = chiffre d'affaires au moment de l'objectif × 1,10.
  - Atteint : cours × (1 + 2 × (croissance − 10 %)), borné entre ×1 et ×1,6 ; levées de nouveau possibles.
  - Raté : cours × 0,8, fans −5 %, levées bloquées jusqu'au prochain objectif atteint.
- **Levée** : 10 % du capital au cours du moment, au plus une fois tous les 2 ans, jamais sous 51 % détenus.
- **Rachat** : 10 % ou tout le reste, au cours du moment + 20 %. Détenir 100 % = sortie de la bourse, plus d'objectifs.
- Jamais de fin de partie. Écritures : `bourse:entree`, `bourse:levee:<année>`, `bourse:rachat:<semaine>` (genre `investissement`).

## Repère réel
Apple, 12 décembre 1980 : 4,6 M d'actions à 22 $, environ 100 M$ levés (TechCrunch, Computer History Museum).

## Sauvegarde
v19 : `bourse: { listed, stake (en %), price (cours × 100), target, blocked, lastRaise, history[] } | null` ; anciennes parties : `null`.

## Interface
Section « Bourse » dans l'onglet Entreprise : part détenue, cours et historique, objectif et avancement, boutons Entrer en bourse / Lever / Racheter. Nouvelle annuelle du résultat.
