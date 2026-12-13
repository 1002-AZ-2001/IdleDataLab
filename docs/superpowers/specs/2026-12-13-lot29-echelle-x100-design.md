# Lot 29 — Tout à l'échelle ×100 (0.38.0)

## Intention

Le joueur trouve que ses produits se vendent trop peu par rapport à la réalité (un produit à 209 unités au total, 9 par semaine). Repères réels : 352,8 millions de PC vendus dans le monde en 2011 (Gartner, via eWeek), plus de 160 millions de PlayStation 2 (Sony, 2024, via TechSpot). Il a choisi de tout passer à l'échelle ×100 : on vend 100 fois plus, et tout ce qui est fixe suit, pour que l'équilibre ne change pas.

## Objectifs

- `SCALE = 100` dans `src/content/hardware.ts`.
- Multiplié par `SCALE` :
  - **volumes** : `ArchDef.market` et `ArchDef.rivals` (ventes du joueur et des concurrents, parts de marché inchangées) ;
  - **argent fixe** : `START_CASH`, `WEEKLY_COST`, lieux (`price`, `rent`), `STAFF.salaryPerPoint`, `ArchDef.devCost`, coût des modules d'OS (composants des emplacements d'OS), campagnes (`cost`), salons (`cost`), contrats (`pay`), routes (`setup`, `weekly`), investissements (`price`, `upkeep`), `SUB.min`, jalons (cibles d'argent, récompenses en argent) ;
  - **fans** : seuils (lieux, architectures, routes), récompenses (jalons, salons, contrats), `FANS_PER_SCORE2`, `HYPE.letdownFans`, cibles des jalons de fans, référence du bonus des fans (6 000 → 600 000).
- Inchangés : prix et coûts par unité (composants matériels, styles, `OS_BASE_PRICE`, marge des filiales par unité), points de recherche, Technique, Design, hype, notes, parts relatives (`FAN.buy`, rappels, pénuries).
- Jalons renommés selon l'échelle, identifiants gardés : « 10 M€ en caisse », « 100 M€ », « 1 Md€ », « 10 Md€ » ; « 1 million de fans », « 10 millions », « 100 millions ».
- Sauvegarde v15, migration 14 → 15 : ×100 sur le grand livre (montants), `fans`, et dans chaque produit `history` (unités, recettes, coûts, unités concurrentes), `fansGained`, `fanUnits` ; salaires des employés ; `pay` des contrats ; `price` des filiales. La trésorerie reste égale au départ + la somme du grand livre.
- Affichage : la trésorerie et les montants très longs restent lisibles (format court au-delà du milliard là où la place manque).

## Vérification

- Robot tout en Normal (AFTER=1, ROUTES=1) : trésorerie 2020 ≈ 0.37 × 100 (284,2 M€ → environ 28,4 Md€ ; 379,3 M€ → environ 37,9 Md€) ; un écart de quelques pour cent est acceptable (arrondis des unités) ; le robot étant très sensible à l'année du campus, comparer aussi 1980 et 1990.
- Les tests existants qui vérifient des montants ou des unités sont ajustés ×100, un par un : chaque ajustement doit être exactement ×100 (sinon c'est une valeur oubliée).

## Hors périmètre

- Pas de rééquilibrage. Pas de nouvelle mécanique.

## À éviter

- Oublier une valeur : l'équilibre changerait en silence. La comparaison robot et les ajustements exacts ×100 des tests servent de filet.
- Casser une sauvegarde existante.

## Approches

1. **Tout à l'échelle (retenue par le joueur)** : mêmes décisions, chiffres réalistes.
2. Volumes ×100 avec marges fines : prix modifiés, écarté.
3. Volumes seuls : jeu trop facile, écarté.

## Décisions (constructeur)

- Multiplication explicite `* SCALE` à la définition de chaque valeur (lisible dans le diff), pas de boucle de mise à l'échelle au chargement.
- Le README et la feuille de route reprennent les nouveaux montants.
