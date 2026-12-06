# Lot 5 — Contrats, marketing et salons (0.14)

## Pourquoi

Le joueur demande plus de décisions entre deux sorties. Les contrats aident la trésorerie au début (1970, garage) et occupent l'équipe. Le marketing et les salons font monter l'attente d'un produit avant sa sortie, comme dans les jeux de gestion du genre (stand plus grand = plus d'attente).

## Décisions du joueur (QCM du 2026-12-06)

- Contrats = **commandes de développement** : un client demande X points de Technique et Y de Design avant une date. Paiement à la livraison, pénalité si raté.
- Un contrat **prend la place d'un produit** : garage et atelier = 1 projet (produit ou contrat), usine = 2.
- Marketing = **campagnes datées + jauge de hype** : presse dès 1970, télé vers 1980, web vers 1995, réseaux sociaux vers 2007. La hype augmente les premières ventes. Produit très attendu mais mal noté = déception.
- Salons = **salons parodiques datés**, annoncés à l'avance, stand petit, moyen ou grand ; gain de hype pour le produit en cours et de fans.

## Objectifs

- Des contrats utiles surtout en début de partie, moins rentables qu'un bon produit ensuite.
- Le marketing est un pari : il amplifie un bon produit et punit un mauvais.
- Tout suit la chronologie du lot 4 (contenus datés, montants à l'échelle de l'époque).

## Non-objectifs

- Concurrents nommés, gammes et suites : lot 6.
- Commandes en gros d'un produit déjà sorti.
- Contrat et produit en parallèle avec équipe partagée au garage.

## Anti-objectifs

- Un contrat ne doit jamais être plus rentable que les produits en milieu de partie (sinon le jeu devient « enchaîner les contrats »).
- Le marketing ne doit pas sauver un produit noté sous 6.
- Aucune fenêtre ne doit bloquer le temps sans décision à prendre.

## Approches envisagées

1. **Contrat = objet à part dans l'état** (`contracts`), compté dans les emplacements de projet, avancé dans la boucle hebdomadaire à côté des produits. **Retenue** : n'impose pas les étapes Composants/Esthétique/Sortie à un contrat, sauvegarde lisible.
2. Contrat = produit avec un drapeau `kind: 'contract'`. Rejetée : il faudrait sauter 4 étapes et filtrer partout (ventes, notes, record).
3. Hype globale de l'entreprise au lieu d'une hype par produit. Rejetée : le joueur ne verrait pas quel produit en profite, et la déception ne serait pas ciblée.

## Conception

### Contrats

- `GameState.contracts: Contract[]`, avec `status: 'offer' | 'active' | 'done' | 'failed'`.
- **Offres** : 3 offres renouvelées chaque trimestre (12 semaines) et au début de la partie. Une offre non prise expire au renouvellement.
- **Contenu** : client parodique daté (banque, université, ministère, agence spatiale dès 1970 ; opérateur télécom 1985 ; start-up web 1997 ; appli mobile 2008…), taille petite / moyenne / grande.
  - Points demandés = base × `eraTech(année) / eraTech(1970)`, comme les points de conception.
  - Durée 4, 8 ou 12 semaines ; grande taille seulement à l'atelier et à l'usine.
  - Paiement à l'échelle des recettes d'un produit de l'époque : petit ≈ 25 % d'un produit moyen, grand ≈ 60 %.
  - Pénalité si la date passe sans les points : 30 % du paiement.
- **Accepter** : seulement si un emplacement de projet est libre. Dès lors, chaque semaine, le contrat reçoit les points du fondateur (base à l'échelle de l'époque) plus sa part de l'équipe, comme un produit actif. Bulles T/D et R comme pour un produit.
- **Fin** : dès que Technique et Design atteignent la demande → paiement, quelques fans, points de recherche, inbox « Contrat livré ». Sinon à la date → pénalité, inbox « Contrat raté ».
- L'abandon d'un contrat en cours coûte la pénalité.

### Marketing

- `Product.hype` (0 à 100) et `Product.campaigns` (ids déjà achetés).
- Campagnes (contenu daté, coût à l'échelle de l'époque) :

  | Campagne | Dès | Hype |
  | --- | --- | --- |
  | Presse spécialisée | 1970 | +10 |
  | Télévision | 1980 | +25 |
  | Bannières web | 1995 | +20 |
  | Réseaux sociaux | 2007 | +30 |

- Achat possible pendant le développement (de la conception aux finitions), une fois par campagne et par produit.
- **Effet sur les ventes** : multiplicateur `1 + hype/100 × (1 − âge/6)` sur les 6 premières semaines.
- **Déception** : si la note < 6 et la hype ≥ 40, le joueur perd `hype × 10` fans, et un message l'explique.

### Salons

- Contenu daté (noms parodiques) :

  | Salon | Années | Mois | Inspiré de |
  | --- | --- | --- | --- |
  | CEX | 1970 → | janvier | CES (1967) |
  | COMDIX | 1979 → 2003 | novembre | COMDEX |
  | E4 | 1995 → 2021 | juin | E3 |

- Annonce dans l'inbox 4 semaines avant (une fois par salon et par an).
- Choix du stand :
  - petit (garage) ;
  - moyen (atelier) ;
  - grand (usine).

  Le coût, la hype ajoutée au produit en développement et les fans gagnés croissent avec la taille du stand.
- Sans produit en développement, le stand donne seulement des fans.
- Le paiement et l'effet ont lieu la semaine du salon.

### Sauvegarde

- `GAME_VERSION = 5`.
- Migration v4 → v5 : `contracts = []`, `hype = 0` et `campaigns = []` sur chaque produit, `shows = []` (salons déjà réservés). Rien n'est perdu.

### Interface

- **Bureau, nouvel onglet « Contrats »** : offres (client, demande T/D, durée, paiement, pénalité, bouton Accepter) et contrat en cours (barres de progression T/D, semaines restantes, bouton Abandonner).
- **Bandeau du haut** : un contrat actif s'affiche comme un produit (titre du client, barres T/D).
- **Marketing** : bouton « Marketing » sur la carte du produit en développement. Il ouvre une fenêtre avec les campagnes disponibles, leur coût et la jauge de hype.
- **Salon** : fenêtre ouverte depuis l'inbox, avec les 3 stands (indisponibles grisés avec la raison) et « Ne pas y aller ».
- **Garage** : dossier « contrat » sur le bureau pendant un contrat ; petit mégaphone animé à l'achat d'une campagne.
- Les animations restent coupées avec « réduire les animations ».

## Ce qui est laissé au constructeur

- Les chiffres exacts (paiements, coûts, bases de points), à régler par le bot d'équilibrage :
  - contrats rentables au garage ;
  - inutiles comme seule source après l'usine ;
  - le marketing rapporte plus qu'il ne coûte seulement si la note ≥ 7.
- La liste exacte des clients parodiques et leurs textes.
- Les détails d'animation.
