# Lot 23 — Nouvelles recherches : plan d'implémentation

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans.

**Spec :** `docs/superpowers/specs/2026-12-13-lot23-recherche-design.md`

## Global Constraints

- Les valeurs et les identifiants sont exactement ceux de la spec.
- La sauvegarde ne change pas.
- Version 0.32.0.
- Aucune donnée personnelle dans le dépôt.

## Review Focus

- Les améliorations existantes, sans cible, gardent exactement leur effet.
- Avec la route bateau et `conteneurs`, le délai ne descend jamais sous 0.
- Une étude révèle les affinités sans rien changer à la note.
- Les brevets n'ont aucun effet quand aucun concurrent ne vend dans la catégorie.

### Task 1 : Contenu et moteur

- Écrire les tests (RED), dans `describe('lot 23 : recherches')`.
- Implémenter :
  - le type `UpgradeDef` avec `target` et les nouveaux effets ;
  - les nouvelles entrées dans `UPGRADES` ;
  - `bonusFor` ;
  - le branchement des effets dans `exportBoost`, `routesUpkeep`, la formule des ventes, `review`, le coût unitaire à la sortie, `affinityKnown` et `tick` (brevets).
- Faire passer les tests (GREEN) et commiter.

### Task 2 : Interface et robot

- Onglet Recherche : la ligne affiche la cible, par exemple « Jeu » ou « Joueurs ». Vérification au navigateur.
- Robot sur les deux stratégies ; régler les valeurs si besoin.
- Commiter.

### Task 3 : Docs et 0.32.0

- Mettre à jour CHANGELOG, README, feuille de route et la section Résultat de la spec. Passer la version à 0.32.0.
- Lancer les vérifications, commiter, pousser, ouvrir la PR.
