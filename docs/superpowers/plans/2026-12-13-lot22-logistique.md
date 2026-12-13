# Lot 22 — Logistique et export : plan d'implémentation

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans.

**Spec :** `docs/superpowers/specs/2026-12-13-lot22-logistique-design.md`

## Global Constraints

- Valeurs du tableau de la spec, en centimes :
  - camion : 20_000_000 / 200_000 / 0,15 / délai 0 ;
  - bateau : 200_000_000 / 1_000_000 / 0,25 / délai 6 ;
  - avion : 1_000_000_000 / 4_000_000 / 0,2 / délai 0.
- `GAME_VERSION` passe à 12, avec la migration 11 → 12.
- Version 0.31.0.
- Aucune donnée personnelle dans le dépôt.

## Review Focus

- Partie 0.30 importée : `routes` vaut `[]`, et le jeu continue normalement.
- Route fermée puis rouverte : on repaie la mise en place, avec une écriture comptable unique (`route:<id>:<n>`).
- Produit retiré du marché : pas de bonus, pas d'erreur.
- Trésorerie insuffisante au moment de l'entretien : l'entretien est débité comme le loyer (règle existante de faillite).

### Task 1 : Contenu, moteur, sauvegarde

- Écrire les tests (`describe('lot 22 : logistique')`) et vérifier qu'ils échouent.
- Implémenter :
  - `ROUTES` dans `content/business.ts` ;
  - `routeLock`, `openRoute`, `closeRoute`, `routesUpkeep`, `exportBoost` dans `engine.ts` ;
  - l'entretien dans `tick` ;
  - le bonus dans la formule des ventes ;
  - la migration et la validation dans `save.ts`.
- Vérifier que tout passe (GREEN), puis commiter.

### Task 2 : Interface

- Dans l'onglet Entreprise, section « Logistique et export » : une ligne par route, avec ses conditions, ses coûts et son bonus, un bouton Ouvrir, et un bouton Fermer avec confirmation.
- Contrôler au navigateur, puis commiter.

### Task 3 : Robot, docs, 0.31.0

- Faire tourner le robot avec la stratégie « ouvrir dès 5 fois le prix », pour les grands projets d'abord puis les petits produits d'abord, et régler les valeurs si besoin.
- Mettre à jour CHANGELOG, README, la feuille de route et la section Résultat de la spec, puis passer la version à 0.31.0.
- Lancer les vérifications, commiter, pousser, ouvrir la PR.
