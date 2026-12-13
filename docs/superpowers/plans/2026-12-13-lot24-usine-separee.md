# Lot 24 — Usine séparée : plan d'implémentation

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans.

**Spec :** `docs/superpowers/specs/2026-12-13-lot24-usine-separee-design.md`

## Global Constraints

- Bâtiment d'usine :
  - à l'usine : `{ x: 13.2, y: -7.2, w: 8, d: 6, h: 175 }` ;
  - au campus : `{ x: 15.2, y: -8.2, w: 9, d: 7, h: 185 }`.
- Le flux est en coordonnées locales à l'usine.
- `layout.line` garde son sens : il y a une fabrication.
- Aucune règle ni sauvegarde ne change. Version 0.33.0.
- Aucune donnée personnelle dans le dépôt.

## Review Focus

- La caméra reste stable quand rien ne change (`viewKey`).
- Les 3 cibles restent visibles.
- À 375 px, aucun débordement.

### Task 1 : Modèle

- Tests RED : `describe('lot 24 : usine séparée')`, plus l'adaptation des tests des lots 19 et 20.
- Implémenter dans `sceneOf` : `factory`, le flux local, `vehicles`, le kiosque devant l'usine et `view`.
- GREEN, puis commit.

### Task 2 : Rendu 3D et 2D

- 3D : un groupe translaté par l'usine, avec `Room` (pièce sans fenêtre ni porte), `Flow` et `AssemblyLine`. Les véhicules sont dans `Outside`.
- 2D : même principe, avec une translation iso.
- Vérifier au navigateur, puis commit.

### Task 3 : Docs et 0.33.0

- Mettre à jour CHANGELOG, README, la feuille de route et la section Résultat.
- Passer la version à 0.33.0, lancer les vérifications, puis commit, push et PR.
