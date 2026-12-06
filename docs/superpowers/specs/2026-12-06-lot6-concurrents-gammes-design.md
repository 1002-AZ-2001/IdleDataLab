# Lot 6 — Concurrents et gammes (0.15)

## Pourquoi

Aujourd'hui, les concurrents ne sont qu'un nombre anonyme par architecture (`ArchDef.rivals`, +3 % par an). Ils servent seulement à afficher la part de marché et ne changent pas les ventes. Il n'existe aucun lien entre deux produits.

Le joueur veut :

- un marché vivant, avec des entreprises qui sortent des produits face aux siens ;
- une raison de construire une famille de produits dans la durée.

## Décisions du joueur (QCM du 2026-12-06)

- Concurrents = **entreprises parodiques datées**. Elles sortent des produits notés sur les architectures du jeu.
- Effet = **un produit concurrent prend des ventes**. Il en prend plus s'il est mieux noté que le tien.
- Successeurs = **gamme à réputation** : une gamme est un nom de famille. Les notes des produits sortis de la gamme donnent un bonus ou un malus aux suivants.
- Interface = **onglet « Marché » au bureau**, plus un message dans l'inbox quand un concurrent sort un gros produit.
- Construction choisie :
  - **A** : les sorties concurrentes sont stockées dans la partie (tirage reproductible) ;
  - **X** : la gamme est un champ du produit, et sa réputation est calculée.

## Objectifs

- Le choix de l'architecture et du moment de sortie devient une décision. Un marché encombré par un très bon produit concurrent vend moins.
- Une bonne gamme récompense la constance. Une gamme abîmée par un mauvais produit coûte des ventes au suivant.
- Tout suit la chronologie du lot 4 : entreprises datées, notes à l'échelle de l'époque.

## Non-objectifs

- Rachat d'entreprises, guerre des prix, concurrents qui copient tes succès.
- Règle « suite trop tôt » à la Game Dev Tycoon. Le joueur a choisi la gamme à réputation seule.
- Gamme qui change d'architecture.

## Anti-objectifs

- Un concurrent ne doit jamais rendre une architecture invendable. La perte de ventes est plafonnée.
- Aucune fenêtre ne doit bloquer le temps sans décision à prendre. Les sorties concurrentes passent par l'inbox comme des informations.
- La réputation de gamme ne doit pas rendre un produit noté sous 5 rentable. Elle amplifie, elle ne sauve pas.

## Approches envisagées

### Concurrents

1. **Sorties stockées dans `GameState.rivals`.** Tirage reproductible chaque semaine, sorties récentes gardées. **Retenue** : historique simple pour l'onglet Marché, et les concurrents pourront réagir à la partie plus tard.
2. Sorties recalculées à la volée depuis la graine. Rejetée : concurrents figés, historique pénible à reconstruire.

### Gammes

1. **Champ `Product.line`, réputation calculée.** **Retenue** : rien à garder en double, aucune incohérence possible.
2. Objet « gamme » séparé, avec un onglet. Rejetée : plus lourd, et l'état est dupliqué.

## Conception

### Entreprises (contenu daté, `src/content/rivals.ts`)

Ce sont des parodies inspirées de vraies dates. La liste exacte est laissée au constructeur ; voici la proposition :

| Entreprise | Inspirée de | Années | Architectures |
| --- | --- | --- | --- |
| IBN | IBM | 1970 → | serveur, supercalculateur, micro (1981) |
| Texas Instrumentos | Texas Instruments | 1970 → | calculatrice |
| Atarix | Atari (1972) | 1972 → 1996 | console, micro (1979) |
| Microdur | Microsoft (1975) | 1975 → | OS |
| Pomme | Apple (1976) | 1976 → | micro, portable (1989), smartphone (2007) |
| Craie Research | Cray-1 (1976) | 1976 → 1996 | supercalculateur |
| Compac | Compaq (1982 → 2002) | 1982 → 2002 | micro, portable |
| Nintendou | Famicom (1983) | 1983 → | console |
| Sonix | PlayStation (1994) | 1994 → | console |
| Samsong | Samsung Galaxy | 2009 → | smartphone |

Une architecture n'est jouée par une entreprise qu'à partir de l'année de l'architecture et de l'année indiquée entre parenthèses.

Chaque entreprise a :

- `quality` : son niveau moyen, entre 5 et 8 sur 10 ;
- `every` : sa cadence moyenne, en semaines entre deux sorties.

### Sorties concurrentes

- `GameState.rivals: RivalRelease[]`, avec `RivalRelease { id, company, arch, name, score, week }`.
- **Tirage** : chaque semaine, pour chaque entreprise active, `seeded("rival:<company>:<week>") < 1/every` fait sortir un produit.
  - L'architecture est tirée parmi les siennes déjà disponibles.
  - La note vaut `quality` ± 1,5, arrondie au dixième, bornée de 1 à 10.
  - Le nom vient d'un modèle de l'entreprise plus un numéro : « Pomme II », « IBN 5150 »…
- **Annonce** : la sortie est tirée 4 semaines à l'avance, avec `week` dans le futur. L'onglet Marché la montre comme « annoncée » (nom, architecture, date ; la note reste cachée). Le joueur peut ainsi décaler sa sortie.
- `createGame` tire aussi les semaines 1 à 4 : il y a des annonces dès le début.
- Les notes concurrentes sont, comme les tiennes, relatives aux attentes de l'époque : un 7 en 1975 vaut un 7 en 2005. Les concurrents sortent aussi sur les architectures que tu n'as pas encore débloquées.
- **Conservation** : on garde les sorties dont l'âge est inférieur à `SALES_CURVE.length` (20 semaines), plus les 30 dernières pour l'historique.

### Effet sur les ventes

- Pour un de tes produits en vente sur l'architecture `a`, chaque sortie concurrente déjà parue sur `a`, d'âge `k` < 20, exerce une pression :
  `pression += SALES_CURVE[k] × (note_rival / note_tien)² × RIVAL.weight`.
- Multiplicateur de ventes : `max(RIVAL.floor, 1 / (1 + pression))`, avec `RIVAL.floor` = 0,5. Un concurrent ne coupe jamais plus de la moitié des ventes.
- Les unités vendues par les concurrents (pour la part de marché) sont calculées avec la même formule que les tiennes : marché de l'architecture × (note/6)² × courbe, sans les fans.
- `history.rivals` garde le fond anonyme actuel (`ArchDef.rivals`) et y ajoute ces unités nommées. `marketShare()` reste juste, sans changer de forme.
- `RIVAL.weight` est à régler par le bot d'équilibrage. Cible : un concurrent de même note fait perdre environ 20 % des ventes sur ses 6 premières semaines.

### Inbox

- Nouveau type `'rival'`, une seule fois par sortie, référence `rival:<id>`.
- Il est envoyé à la parution d'une sortie notée au moins 8, ou d'une sortie sur une architecture où tu as un produit en développement ou en vente.
- Ce message est une information seulement : il ne bloque pas le temps.

### Gammes

- `Product.line: string`, le nom de gamme. À la création, le joueur choisit :
  - **une nouvelle gamme** : la gamme prend le nom du produit ;
  - **une gamme existante sur la même architecture**. Le nom proposé est alors « <gamme> 2 », « <gamme> 3 »…, toujours modifiable.
- **Réputation** d'une gamme : moyenne pondérée des notes des produits sortis de la gamme (statut `market` ou `retired`). Poids 3, 2, 1 du plus récent au plus ancien, sur les 3 derniers. `null` si aucun produit n'est sorti.
- **Effet**, figé à la sortie du produit dans `Product.lineBonus`, pour que la sauvegarde reste lisible :
  - ventes : `1 + (réputation − 6) × LINE.sales`, borné entre 0,8 et 1,3 (proposition : `LINE.sales` = 0,08) ;
  - hype de départ, si la réputation est au moins 7 : `+(réputation − 6) × 10`, plafonnée à 30, ajoutée à `Product.hype` au démarrage du produit. Cela réutilise la mécanique du lot 5, y compris la déception si le nouveau produit est mauvais.
- Moments de calcul :
  - la hype de gamme est calculée à la création du produit, avec la réputation du moment ;
  - `lineBonus` est calculé à la sortie, avec la réputation des autres produits de la gamme (sans le produit lui-même).
- `startProduct` reçoit un paramètre optionnel `line`.
  - Absent, il crée une nouvelle gamme au nom du produit. Ce nom ne doit égaler aucune gamme existante (sans tenir compte des majuscules).
  - Présent, il doit nommer une gamme existante de la même architecture.
- Une gamme compte comme une « suite » à partir de son 2e produit. Le message de sortie le dit : « Gamme Atlas : réputation 7,8, ventes +14 %. »

### Sauvegarde

- `GAME_VERSION = 6`.
- Migration v5 → v6 :
  - `rivals = []` ;
  - `line = name` et `lineBonus = 1` sur chaque produit, pour que chaque ancien produit soit sa propre gamme.
- Validation :
  - sorties concurrentes : entreprise et architecture connues, note de 1 à 10, ids uniques ;
  - `line` : 1 à 32 caractères ;
  - une gamme ne mélange pas deux architectures ;
  - `lineBonus` entre 0,8 et 1,3.

### Interface

- **Bureau, nouvel onglet « Marché »** :
  - classement des entreprises par part de marché sur les 12 dernières semaines, toi compris, en barres ;
  - sorties annoncées (les 4 prochaines semaines) ;
  - dernières sorties (les 10 dernières, avec la note) ;
  - tes gammes, avec leur réputation et leur nombre de produits.
- **Nouveau produit** :
  - un choix « Gamme » (nouvelle ou existante, filtrée sur l'architecture) qui montre la réputation et l'effet prévu ;
  - un avertissement discret si une sortie concurrente est annoncée sur cette architecture.
- **Fenêtre de sortie (prix)** : rappel des concurrents en vente sur l'architecture (nom, note).
- Les animations restent coupées avec « réduire les animations ».

## Ce qui est laissé au constructeur

- Les chiffres exacts (`quality`, `every`, `RIVAL.weight`, `LINE.sales`), à régler par le bot d'équilibrage :
  - avec concurrents, l'argent sur 30 ans baisse de 10 à 25 % par rapport à la 0.14 (43 M€) ;
  - une gamme bien tenue (notes ≥ 7) rapporte plus que des produits isolés ;
  - aucune architecture ne tombe sous 50 % de ses ventes.
- Les noms exacts des modèles concurrents et la liste finale des entreprises.
- La mise en page de l'onglet Marché, qui suit le style des onglets existants.

## Choix faits sans le joueur (à vérifier)

- Une gamme reste sur une seule architecture.
- Les sorties concurrentes sont annoncées 4 semaines avant, note cachée.
- Les concurrents ne coupent jamais plus de 50 % des ventes.
- La réputation donne de la hype de départ au-delà de 7, en réutilisant la déception du lot 5.
- Les messages concurrents de l'inbox sont des informations et ne bloquent pas le temps.

## Sources des dates

- Atari, 27 juin 1972 : [Wikipedia, Atari Inc.](https://wikipedia.com/wiki/Atari_Inc).
- Microsoft, avril 1975, puis Apple un an plus tard : [lovemoney](https://www.lovemoney.com/gallerylist/190885/the-most-famous-firm-founded-the-year-you-were-born).
- Compaq, février 1982, fusion avec HP en mai 2002 : [Wikipedia, Compaq](https://en.wikipedia.org/wiki/Compaq).
- Famicom, 15 juillet 1983 ; PlayStation, décembre 1994 : [Wikipedia, Console generation](https://www.wikipedia.org/wiki/Console_generation).
- Bonus des suites dans Game Dev Tycoon (non retenu ici, simple repère) : [gamewise](http://gamewise.co/games/46515/Game-Dev-Tycoon/Mechanics/Sequels).
