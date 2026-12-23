# Lot 47 — Coût de développement selon l'époque (design et plan)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement the tasks below, test first.

## Intention

La fin de partie est trop riche : 47,9 Md€ en moyenne en 2020 pour la stratégie des gros produits, pour une cible de 10 à 40. Les ventes sont multipliées par 8 entre 1990 et 2019, mais développer un produit coûte toujours la même somme. Ce lot fait monter ce coût avec l'époque, pour que chaque lancement redevienne un choix.

## Diagnostic (robot, 10 départs, gros produits)

| M€ par an en moyenne | 1995-2004 | 2005-2009 | 2010-2014 | 2015-2019 |
|---|---|---|---|---|
| Ventes | 1 221 | 3 495 | 6 879 | 9 431 |
| Développement | 152 | 941 (dont le campus) | 168 | 38 |
| Trésorerie en fin de période | 6 072 | 5 298 | 21 375 | 46 426 |

Les filiales rapportent 2,2 Md€ par an à la fin, mais le robot les a payées environ 15 Md€ : elles ne sont pas la cause principale.

## Approches mesurées

Trésorerie moyenne en 2020, 10 départs par case (0 à 27 semaines) :

| Réglage | Gros produits | Petits produits |
|---|---|---|
| Aujourd'hui | 47,9 Md€ | 17,3 Md€ |
| **Développement ×25 en 2015 (choisi par l'utilisateur)** | **30,7 Md€** | **16,5 Md€** |
| Développement ×40 | 24,1 Md€ | 14,0 Md€ |
| Développement ×80 | 8,2 Md€ | non mesuré |
| Frais généraux de 10 % des ventes | 32,5 Md€ | 13,9 Md€ |

Repère réel : en 2019, la recherche et développement d'Apple représentait 6 % de ses ventes, et ses frais commerciaux et administratifs 7 % (rapport annuel). Avec ×25, le développement du robot pèse environ 13 % des ventes de 2015 à 2019, contre 0,4 % aujourd'hui.

## Règle

`coût = coût de base × 25 ^ ((année − 1985) / 30)`, avec un exposant borné entre 0 et 1, arrondi à deux chiffres significatifs. Le coût change au 1er janvier du calendrier du jeu.

| | jusqu'en 1985 | 2000 | 2007 | dès 2015 |
|---|---|---|---|---|
| Facteur | 1 | 5 | 10,6 | 25 |
| Micro-ordinateur | 0,3 M€ | 1,5 M€ | 3,2 M€ | 7,5 M€ |
| Console | 2 M€ | 10 M€ | 21 M€ | 50 M€ |
| Smartphone | | | 27 M€ | 63 M€ |
| Casque VR | | | | 75 M€ |

- Les modules d'un OS, le marketing, les salaires et les autres dépenses ne changent pas.
- Un produit déjà lancé garde le coût payé.
- La faillite se juge avec le coût de l'année.
- **Parties en cours :** elles gardent leur argent. Seuls les prochains lancements coûtent plus cher. Sauvegarde inchangée (v21), le coût se calcule.

## Interface

- « Nouveau produit » affiche partout le coût de l'année : liste des architectures, résumé et argent manquant.
- Sous le coût, une phrase courte tant qu'il monte : « Développer coûte plus cher chaque année, jusqu'en 2015. »

## Hors sujet

- Filiales, tailles de marché, chantiers et exclusivités.
- Resserrer l'écart entre les parties : une partie isolée peut encore dépasser 40 Md€ (51,9 dans les essais).

## Conséquences acceptées

- Le campus arrive environ 2 ans plus tard pour les gros produits : 2006 à 2016 selon la partie, au lieu de 2000 à 2014.

## Critères

Robot, 10 départs × 2 stratégies, avec les exclusivités signées, comme un joueur :

1. Moyenne de 2020 entre 10 et 40 Md€ pour chaque stratégie.
2. Au plus 2 parties sur 10 au-dessus de 40 Md€ pour les gros produits.
3. Aucune anomalie, et aucune trésorerie annuelle sous 500 M€ après 2000.

Si un critère échoue, seul le facteur 25 peut être ajusté, entre 20 et 35. Au-delà, retour vers l'utilisateur.

## Tâches

### Task 1: Moteur

**Files:** `src/content/hardware.ts`, `src/game/engine.ts`, `tests/dev-cost.test.ts`

- Produces: `DEV_COST = { from: 1985, to: 2015, max: 25 }` dans `hardware.ts` ; `devCostAt(arch: ArchDef, year: number): number` et `launchCost(s: GameState, id: ArchId): number` dans `engine.ts`.
- [x] Tests d'abord : facteur 1 en 1970 et 1985, 5 en 2000, 25 en 2015 et en 2060 ; arrondi à deux chiffres ; jamais décroissant ; `startProduct` paie le coût de l'année, refuse avec le montant manquant, écrit une seule écriture `:dev` ; `bankrupt` suit le coût de l'année ; un produit lancé avant garde son coût.
- [x] Implémenter, `npx vitest run`, commit `feat(développement): le coût suit l'époque`.

### Task 2: Interface

**Files:** `src/ui/game/Dialogs.tsx`, `tests/product-dialog.test.ts`

- [x] Tests d'abord : en 2015, la liste et le résumé affichent 7,5 M€ pour un micro-ordinateur ; le bouton est bloqué et le manque affiché sous ce montant ; la phrase apparaît en 2000 et pas en 2016.
- [x] Implémenter, tests, `npm run lint`, commit `feat(développement): coût de l'année dans Nouveau produit`.

### Task 3: Robot, navigateur, docs, version

- [x] Robot : critères 1 à 3, mesures notées ici.
- [x] Navigateur à 375 et 1280 px : « Nouveau produit » en 1970 et en 2011, sans débordement.
- [x] CHANGELOG `## [0.55.0]`, feuille de route, README, version 0.55.0 ; `npm test`, `npm run lint`, `npm run build`, `node scripts/check-version.mjs`.

## Mesures finales (robot, 10 départs × 2 stratégies, exclusivités signées)

| | Gros produits | Petits produits |
|---|---|---|
| Trésorerie 2020, moyenne | 31,1 Md€ | 15,9 Md€ |
| Plus basse / plus haute | 5,1 / 47,1 Md€ | 2,1 / 22,5 Md€ |
| Parties au-dessus de 40 Md€ | 2 sur 10 | 0 sur 10 |
| Trésorerie annuelle la plus basse après 2000 | 2,0 Md€ | 2,1 Md€ |
| Campus | 2006 à 2016 | 2006 à 2014 |

- 0 anomalie. Les trois critères sont tenus, le facteur reste à 25.
- **Une entreprise en difficulté souffre davantage.** Le départ 21 est le plus faible des deux stratégies : avec les gros produits, il finit à 5,1 Md€ (17,6 avant ce lot, sans exclusivités) et le développement y pèse 39 % des ventes de 2015 à 2019, contre 9 à 13 % dans les neuf autres parties.
