# Lot 51 — Tournées de présentation avant l'usine

Demande : « Attente avant l'usine », puis « Tournées payantes » et « Oui, sur la carte » pour les conseils. Version 0.58.0, sauvegarde inchangée (v21).

## Constat mesuré

Robots, 23 ou 24 parties de 11 ans par profil, de 1970 à 1980.

| Joueur | Fans manquants quand l'argent est prêt | Attente médiane | Attente la plus longue |
|---|---|---|---|
| Moyen, avec des gammes | 432 000 | 1,8 an | 3,6 ans |
| Sérieux, avec des gammes | 385 000 | 1,5 an | 2,9 ans |
| Moyen, sans gammes | 913 000 | 3,2 ans | 4,7 ans |
| Sérieux, sans gammes | 854 000 | 2,5 ans | 3,2 ans |

- L'estimation donnée au lot 50 (2,5 à 3 ans) ne valait que pour un joueur qui ne crée pas de gammes.
- Pendant l'attente, le robot ressort 10 à 20 fois le même type de produit. Une sortie notée 8 rapporte environ 19 000 fans.
- Il quitte l'atelier avec 80 à 110 M€, pour une usine à 30 M€. Correction faite pendant le lot : l'argent a déjà un usage à l'atelier, le bureau d'études à 50 M€, qui donne aussi 500 000 fans par son jalon. Mesuré sur les quatre profils, cet achat ne règle pas l'attente : 1,7 et 1,9 an avec des gammes, 2,3 et 1,7 ans sans.
- Plus de la moitié des fans viennent des jalons. Sans gammes, on rate trois jalons qui valent 1,1 million de fans.

## Approches

| Approche | Pour | Contre |
|---|---|---|
| **Tournées payantes (choisie)** | Un vrai choix entre temps et argent | Une action de plus à apprendre |
| Baisser le seuil à 2 millions | Un seul chiffre à changer | Aucun choix, et 1,4 à 2,2 ans d'attente restent sans gammes |
| Payer les fans manquants | Direct | Vide le seuil de son sens |

## 1. Tournée

- **Où** : carte « Prochain lieu » de l'onglet Entreprise, à l'atelier seulement, tant qu'il manque des fans pour l'usine.
- **Quoi** : un camion présente ton produit en vente le mieux noté, parmi ceux qui n'ont pas encore tourné. Le bouton dit tout : « Envoyer « Atlas » en tournée · 8 M€ · +128 000 fans ».
- **Gain** : note² × 2 000 fans, tout de suite. Note 6 : 72 000. Note 8 : 128 000. Note 10 : 200 000. Il faut au moins 6.
- **Prix** : 8 M€ de 1970, qui suit l'époque comme les stands de salon.
- **Limites** : une seule tournée par produit, et 8 semaines entre deux départs. Quand le bouton est grisé, la raison est écrite à côté.
- **Traces** : une écriture `tournee:<produit>` au grand livre et une ligne au journal. Le délai et les produits déjà partis se lisent dans le grand livre : aucun champ nouveau.
- À l'usine, les tournées s'arrêtent : les grands stands et les routes d'export prennent le relais.

En 1975, MITS faisait circuler un camping-car équipé d'un Altair 8800 pour des démonstrations de ville en ville ([Computer Notes, 1975](https://ia600407.us.archive.org/34/items/Computer_Notes_1975_01_02/Computer_Notes_1975_01_02.pdf)).

## 2. Conseils sur la carte

- Sous les barres Fans et Trésorerie, s'il manque des fans : « Jalons proches qui rapportent des fans », trois lignes au plus.
- Chaque ligne donne le nom, ce qu'il faut faire, l'avancement et le gain : « Une dynastie · Sortir 5 produits dans une même gamme · 3 / 5 · +500 000 fans ».
- Triés du plus avancé au moins avancé. Les jalons impossibles dans le lieu actuel (l'usine elle-même, 8 employés avec 4 postes, chantiers) n'apparaissent pas. Le premier investissement apparaît dès l'atelier, classé selon la caisse.
- Une ligne est réservée à « Une dynastie » tant qu'elle n'est pas atteinte. Sans cela, le robot qui ne crée pas de gammes ne la voyait jamais, alors que c'est le conseil qui lui manque.
- Visible aussi au garage et à l'usine, avec la même règle.

## Mesures du prototype

| Joueur, 24 parties | Attente aujourd'hui | Avec tournées | Tournées par partie |
|---|---|---|---|
| Moyen, avec des gammes | 1,8 an | 0,7 an | 2,3 |
| Sérieux, avec des gammes | 1,5 an | 0,7 an | 1,8 |
| Moyen, sans gammes | 3,2 ans | 1,7 an | 4,2 |
| Sérieux, sans gammes | 2,5 ans | 1,0 an | 3,2 |

- Dépenser en tournées dès que possible, sans garder de quoi payer l'usine, ne fait pas arriver plus tôt : 1974,2 contre 1974,1.
- Trois prix testés (5, 8 et 12 M€, gain proportionnel) donnent la même attente à 0,2 an près. 8 M€ est gardé : deux à quatre tournées, sans clics répétés.
- **Effet sur 2020 incertain.** Robot de référence, 20 départs : 23,0 Md€ en moyenne contre 29,4 sans tournées. L'écart est de −6,4 Md€, avec une erreur type de 4,5, et une partie sur deux finit plus riche. Ce n'est donc pas prouvé, mais les tournées n'enrichissent pas la fin de partie : 2 parties sur 20 dépassent 40 Md€, contre 3. Raison possible : le robot arrive à l'usine avec 42 M€ au lieu de 100.

## Mesures finales, avec le vrai moteur

| Joueur, 24 parties | Attente médiane | La plus longue | Tournées par partie |
|---|---|---|---|
| Moyen, avec des gammes | 0,8 an | 1,5 an | 2,2 |
| Sérieux, avec des gammes | 0,8 an | 3,4 ans | 1,7 |
| Moyen, sans gammes | 2,0 ans | 4,0 ans | 3,5 |
| Sérieux, sans gammes | 1,2 an | 2,8 ans | 2,9 |

- 2020, 20 départs avec tournées : 26,4 Md€ en moyenne contre 29,4 sans, 3 parties au-dessus de 40, aucune anomalie. La partie la plus pauvre finit à 2,3 Md€, contre 5,1 sans tournées.
- Sans tournées, les 10 parties de référence sont identiques à la 0.57.

## Hors périmètre

Seuil de l'usine, gains des jalons, tournées à l'usine ou au campus, animation du camion dans la scène.

# Plan

## Tâche 1 — Moteur

- `src/content/business.ts` : `TOUR = { location: 'atelier', cost: 8_000_000 * SCALE, perScore2: 2_000, minScore: 6, every: 8 }`.
- `src/game/engine.ts` : `tourOffer(s): { product: Product; cost: number; fans: number } | null`, `tourLock(s): string | null`, `startTour(s): Result`, `fanMilestones(s): { def: MilestoneDef; value: number; target: number }[]`.

- [x] `tests/tour.test.ts`, d'abord en échec : produit le mieux noté choisi ; gain et prix exacts ; refus au garage, à l'usine, fans suffisants, sans produit noté 6, produit déjà parti, moins de 8 semaines, caisse trop basse ; caisse égale au grand livre ; `validateSave` accepte la partie, y compris après l'archivage du grand livre et un redressement.
- [x] `fanMilestones` : ordre, trois au plus, aucun jalon atteint, impossible ou sans fans.
- [x] Implémenter, suite complète verte, commit.

## Tâche 2 — Interface

- [x] `tests/tour-ui.test.ts`, d'abord en échec : bouton et texte exacts, raison du refus, conseils, rien au campus, rien d'actif en lecture seule.
- [x] `src/ui/game/office/NextPlace.tsx` (nouveau) : la carte « Prochain lieu » sort de `Company.tsx`, avec la tournée et les conseils. Commit.

## Tâche 3 — Mesures, documentation, version

- [x] Quatre profils avec le vrai moteur. Cibles : attente médiane d'un an au plus avec des gammes, de deux ans au plus sans.
- [x] Robot de référence avec tournées, 20 départs : moyenne 2020 entre 18 et 35 Md€, 3 parties au plus au-dessus de 40, aucune anomalie. Sans tournées : résultats identiques à la 0.57.
- [x] Navigateur à 375 et 1280 px. CHANGELOG, feuille de route, README, version 0.58.0, vérifications complètes, relecture, PR.

## Points à surveiller

- Une tournée juste avant une semaine creuse peut déclencher l'alerte « Argent à court » : c'est voulu, elle dit vrai.
- L'identifiant `tournee:<produit>` ne doit pas être compté comme une dépense de développement du produit.
- Le guide des premiers pas utilise le bouton « Déménager » de cette carte : son repère `data-guide` doit rester.
