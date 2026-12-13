# Lot 22 — Logistique et export (0.31.0)

## Intention

L'utilisateur veut gérer la logistique pour vendre plus, en exportant par camion, bateau ou avion. L'ordre des lots a été validé (Marché → Logistique → Recherche → Scène). Sur le détail, l'utilisateur a dit « keep pushing » : les valeurs ci-dessous sont donc des choix du constructeur, à corriger au besoin.

## Ce qui change

Trois routes d'export, à ouvrir dans l'onglet **Entreprise**, section « Logistique et export » :

| Route | Condition | Mise en place | Par semaine | Ventes | Délai |
| --- | --- | --- | --- | --- | --- |
| Camion (pays voisins) | usine | 200 000 € | 2 000 € | +15 % | aucun |
| Bateau (autres continents) | usine et 50 000 fans | 2 M€ | 10 000 € | +25 % | à partir de la 6e semaine de vente d'un produit |
| Fret aérien (monde entier) | campus | 10 M€ | 40 000 € | +20 % | aucun |

Règles :

- Les bonus des routes ouvertes s'additionnent : `exportBoost(s, âge)`.
- La mise en place est payée une fois (`investissement`). L'entretien est débité chaque semaine (`charges`, « Logistique »).
- On peut fermer une route. La mise en place n'est pas remboursée, et la rouvrir coûte de nouveau le prix complet.
- Aucune date historique n'est affichée : il n'y a rien à sourcer.

La sauvegarde passe en version 12 avec le champ `routes: string[]`. La migration depuis la version 11 crée `routes: []`. La validation vérifie que les identifiants sont connus et uniques.

## Non-objectifs

- Camions, bateaux et avions visibles dans la scène : lot 24.
- Recherches liées à la logistique : lot 23.

## Équilibrage

Robot sur 50 ans : trésorerie 2020 à ±25 % de la 0.30 (275 M€), sans faillite. Le robot ouvre chaque route dès que sa trésorerie dépasse 5 fois le prix de mise en place.

## Vérification

- **Tests** :
  - conditions et refus (lieu, fans, argent, déjà ouverte) ;
  - paiement et écriture comptable ;
  - entretien hebdomadaire ;
  - bonus selon l'âge du produit (bateau dès la 6e semaine) ;
  - ventes plus fortes avec une route ;
  - fermeture ;
  - migration 11 → 12 et validation.
- **Navigateur** : section « Logistique et export » à 1280 et 375 px.

## Résultat (0.31.0)

- Valeurs réglées au robot :

  | Route | Ventes | Mise en place | Par semaine |
  | --- | --- | --- | --- |
  | Camion | +10 % | 200 000 € | 5 000 € |
  | Bateau | +15 %, dès la 6e semaine | 2 M€ | 25 000 € |
  | Avion | +12 % | 10 M€ | 60 000 € |

  Les valeurs de la spec rapportaient +92 %.
- Robot sur 50 ans, toutes les routes ouvertes dès que la trésorerie atteint 5 fois la mise en place :
  - grands projets d'abord : 323,3 M€ (+17 %) ;
  - petits produits d'abord : 195,9 M€ (−29 %). Avec de petits volumes, ouvrir toutes les routes ne paie pas : c'est un choix laissé au joueur.
  - Aucune faillite.
- Sauvegarde v12 : migration 11 → 12 et validation, avec 6 tests.
- Navigateur : section « Logistique et export », ouverture du camion, avion verrouillé avant le campus, 1280 et 375 px, sans erreur.
