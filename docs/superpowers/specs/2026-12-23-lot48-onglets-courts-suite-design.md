# Lot 48 — Carrière, Entreprise et Journal plus courts (design et plan)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement the tasks below, test first.

## Intention

Le lot 45 a raccourci Recherche, Statistiques et Marché. Trois onglets restent longs au téléphone. Ce lot leur applique la même présentation : ce qui demande une action d'abord, le reste dans un pli dont le titre dit ce qu'il contient.

## Mesures de départ et objectifs (375×812)

| Onglet | Partie de 2011 | Partie neuve | Ce qui l'allonge | Objectif |
|---|---|---|---|---|
| Carrière | 10,6 écrans | 9,8 | 30 jalons, 7 investissements, 6 chantiers, 12 succès | 3,5 au plus |
| Entreprise | 7 | 2,9 | 16 employés : 4,6 écrans | 3 au plus |
| Journal | 8 | 1 | 60 entrées : 6,9 écrans | 2,5 au plus |

Une partie neuve ne doit pas devenir plus longue qu'aujourd'hui.

## Approches

- **A. Raccourcir sur place, comme au lot 45 (choisie par l'utilisateur).** Rien ne change de place.
- B. Sous-onglets : écartée au lot 45, un appui de plus partout.

## Règle commune

Dans une liste d'achats, une ligne reste visible si elle demande une action : elle est achetable ou en cours. Les lignes acquises et verrouillées vont dans un pli : « 4 ouvertes, 1 à venir ». Un achat possible mais trop cher reste visible, bouton grisé, comme aujourd'hui.

## Carrière

```
▸ Défi · Nouveaux publics                    Réussi
Jalons · 24 sur 30
  Prochain : 10 Md€ en caisse   ▓▓▓▓░░  6,2 / 10 Md€
  ▸ 5 autres à atteindre
  ▸ 24 atteints
Investissements
  Siège social · bonus …              [Investir]
  (3 premiers)            [Voir les 7 investissements]
Grands chantiers · 1 sur 2 en cours
  Usine géante  ▓▓░░                 [Mettre en pause]
  ▸ 3 terminés, 2 à venir
▸ Succès · 6 sur 12
▸ Récapitulatif de la partie
```

- Défi : pli fermé une fois réussi, ouvert et complet sinon.
- Jalons : le prochain reste visible. Les autres à atteindre et ceux déjà atteints vont dans deux plis, groupés par thème comme aujourd'hui.
- Investissements : 3 achetables, puis « Voir les 7 investissements ». Les actifs vont dans un pli, avec leur bouton « Arrêter ». L'entretien total reste visible.
- Grands chantiers : en cours, en pause et lançables visibles. En pause est aussi écrit dans la ligne, donc jamais caché.
- Succès et Récapitulatif : plis fermés.

## Entreprise

```
Équipe · 16 sur 16 postes · 480 000 €/sem
  ▸ Ada Martin · Ingénieure    T 62 · D 40    30 000 €/sem
  (5 premiers)                     [Voir les 16 employés]
```

- Équipe : une ligne par employé avec nom, rôle, points et salaire. L'ouvrir montre ses barres et « Licencier ». 5 lignes, puis « Voir les 16 employés ». L'ordre ne change pas.
- Le texte d'aide passe à une phrase : « Les ingénieurs renforcent tes produits, les chercheurs rapportent des points de recherche. »
- Logistique : routes à ouvrir visibles, ouvertes et verrouillées dans un pli, avec « Fermer » à l'intérieur. L'entretien reste visible.
- Lieu, prochain lieu, Bourse et Candidats : inchangés. Le bouton éclairé par le guide « Premiers pas » n'est jamais dans un pli.

## Journal

- Journal : 10 entrées, puis « Voir les 60 entrées ».
- Dernières écritures : 6, puis « Voir les 16 écritures ».
- Actualités : 5, puis « Voir les 12 actualités ». « Tout marquer comme lu » ne change pas.

## Hors sujet

- Moteur, équilibre et sauvegarde : aucun changement (reste v21).
- Contrats (1,9 écran) et Partie (2,6) : assez courts.
- Découpage de `Office.tsx` : proposé comme lot séparé.

## Contraintes

- Réutiliser `Fold` et `ShortList` (`src/ui/game/Fold.tsx`). L'état d'un pli tient après une action.
- Zones à toucher ajoutées ou modifiées : 44 px de haut au moins.
- Aucune information d'aujourd'hui supprimée, sauf le texte d'aide de l'équipe, raccourci. Au plus deux appuis pour l'atteindre (« Voir les 16 employés », puis la ligne).

## Tâches

### Task 1: Carrière

**Files:** `src/ui/game/Office.tsx`, `src/ui/game/game.css`, `tests/career-ui.test.ts`, `tests/megaprojects-ui.test.ts`, `tests/achievements-ui.test.ts`

- [x] Tests d'abord : prochain jalon hors de tout pli, les autres dans deux plis avec le bon nombre ; investissement actif dans le pli, achetable visible, 3 lignes puis toutes ; chantier en pause visible, terminé dans le pli ; défi réussi fermé, non réussi visible ; Succès fermé avec « 6 sur 12 » dans le titre.
- [x] Implémenter, tests, commit `feat(carrière): l'utile d'abord, le reste se déplie`.

### Task 2: Entreprise

**Files:** `src/ui/game/Office.tsx`, `src/ui/game/game.css`, `tests/company-ui.test.ts`

- [x] Tests d'abord : 5 employés puis 16 ; « Licencier » dans la ligne ouverte, avec sa confirmation ; route à ouvrir visible, route ouverte dans le pli ; boutons du guide (`data-guide`) hors de tout pli ; équipe vide inchangée.
- [x] Implémenter, tests, commit `feat(entreprise): une ligne par employé`.

### Task 3: Journal

**Files:** `src/ui/game/Office.tsx`, `tests/journal-ui.test.ts`

- [x] Tests d'abord : 10 entrées puis 60, 6 écritures puis 16, 5 actualités puis toutes ; ordre du plus récent au plus ancien gardé ; pas de bouton quand la liste est courte.
- [x] Implémenter, tests, commit `feat(journal): les dernières entrées d'abord`.

### Task 4: Navigateur, docs, version

- [x] À 375 et 1280 px, partie de 2011 et partie neuve : longueurs mesurées contre les objectifs, zones à toucher, aucun débordement, aucune erreur. Mesures notées ici.
- [x] CHANGELOG `## [0.56.0]`, feuille de route (lot 48), README si une description d'écran change, version 0.56.0 ; `npm test`, `npm run lint`, `npm run build`, `node scripts/check-version.mjs`.

## Mesures finales

| Écrans | 2011, 375 px | Neuve, 375 px | 2011, 1280 px | Neuve, 1280 px |
|---|---|---|---|---|
| Carrière | 2,2 (10,6 avant) | 2,2 (9,8) | 1,5 (5,5) | 1,6 |
| Entreprise | 2,4 (7) | 2,1 (2,9) | 1,7 (3,2) | 1,4 |
| Journal | 1,6 (8) | 1 (1) | 1,1 (4,1) | 1 |

- Aucun débordement, plis fermés ou tous ouverts. Aucune erreur. Zones ajoutées ou modifiées : 44 px au moins.
- Écart avec la spec : la ligne ouverte d'un employé ne montre que « Licencier ». Ses points sont déjà écrits dans le titre, les répéter n'apportait rien.
