# Lot 21 — Marché vivant : plan d'implémentation

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Catégories de produits, marché qui suit l'année, ventes selon la taille du public, hype plus forte.

**Architecture :** contenu dans `hardware.ts` (catégories, courbes), fonctions pures dans `engine.ts`, interface dans `Dialogs.tsx` et `Office.tsx`.

**Spec :** `docs/superpowers/specs/2026-12-13-lot21-marche-vivant-design.md`

## Global Constraints

- Catégories et pics : exactement ceux de la spec.
- `marketCurve(id, y)` :
  - 0,4 si `y <= year` ;
  - de 0,4 à 1 de façon linéaire jusqu'à `year + rise` ;
  - 1 jusqu'au `peak` ;
  - ensuite `max(floor, 1 − fall × (y − peak))`.
- `audienceSize` : `[0.5, 0.75, 1, 1.25][affinity]`.
- Équilibrage : trésorerie 2020 à ±25 % de la 0.29 et aucune faillite. Version 0.30.0.
- Aucune donnée personnelle dans le dépôt.

## Review Focus

- Année avant l'apparition (affichage) : la part est 0 et il n'y a pas de division par zéro.
- Produit déjà en vente quand le marché décline : ses ventes baissent sans passer sous zéro.
- Affinité inconnue : la taille du public s'affiche « ? ».
- 375 px : les catégories passent à la ligne.

### Task 1 : Contenu et moteur

- Tests RED (describe `lot 21 : marché vivant`), un par point de la vérification.
- Implémenter dans `hardware.ts` : `CategoryId`, `CATEGORIES`, `category` et `life` sur chaque `ArchDef`, `HYPE.power` et `HYPE.length`.
- Implémenter dans `engine.ts` : `marketCurve`, `marketShareAt(s, id)`, `marketTrend(s, id)` et `audienceSize`, puis les brancher dans la formule des ventes et dans `hypeBoost`.
- Lancer `npx tsc -b && npx vitest run`, puis commiter.

### Task 2 : Interface

- Fenêtre Nouveau produit :
  - groupes par catégorie ;
  - part de l'année avec sa flèche ;
  - taille du public sur chaque choix de clientèle.
- Onglet Marché : section « Marchés de l'année » par catégorie.
- Lancer tsc, les tests et le build, puis commiter.

### Task 3 : Équilibrage au robot

- Faire tourner le robot du lot 18 sur 0.29 (référence) et sur la branche, puis régler les valeurs.
- Noter chaque passage dans le journal et commiter `balance(marché)`.

### Task 4 : Navigateur, docs, 0.30.0

- Captures à 1280 et à 375 px.
- Mettre à jour CHANGELOG, README, la feuille de route et la section « Résultat » de la spec.
- Passer en version 0.30.0 et lancer les vérifications complètes.
- Commiter puis pousser.
