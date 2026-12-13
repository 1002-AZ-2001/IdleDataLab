# Lot 26 — Fans et ventes (0.35.0)

## Intention

Le joueur trouve les ventes déséquilibrées par rapport au nombre de fans : en 1995 il peut avoir 2 millions de fans et un produit qui se vend à 2 exemplaires par semaine. Il veut que les fans pèsent vraiment sur les ventes et que leur nombre reste crédible.

## Constat (code et robot, version 0.34)

- Bonus de ventes des fans : `1 + min(2, fans / 3000)`, plafonné à ×3 dès 6 000 fans. Le robot y arrive en 1972 ; ensuite les fans n'ajoutent plus aucune vente.
- Gain de fans par unité vendue : `(note − 5) × 0,5`, soit 2 fans par unité pour une note 9. Sur 50 ans (robot, grands projets) : 398 000 fans viennent des unités, 102 000 des jalons, 94 000 des sorties, pour 387 000 unités vendues au total. Le compteur dépasse le nombre total d'unités vendues.
- Références du robot (AFTER=1, ROUTES=1), trésorerie 2020 : 301,6 M€ en grands projets d'abord, 307,6 M€ en petits produits d'abord, sans faillite. Campus atteint vers 2010-2011 (seuil 250 000 fans).

## Objectifs

1. **Acheteurs fidèles** : pendant les 4 premières semaines d'un produit (âges 0 à 3), une part des fans l'achète en plus des ventes normales. Unités fans de la semaine = `fans × FAN.buy × (note / 10)² × taille du public × demande du prix × remise × FAN.weeks[âge]`, arrondi à l'entier. Ces unités sont vendues au même prix et coûtent la même fabrication que les autres.
2. **Bonus sans plafond** : le bonus des fans devient `1 + FAN.boost × log10(1 + fans / 1000)`, toujours multiplié par `1 + bonus(sales)`.
3. **Moins de fans par unité** : gain par semaine = `round(unités hors fans × max(0, note − 5) × FAN.perUnit)`. Les unités achetées par les fans ne créent pas de nouveaux fans.
4. **Visible** : le produit garde `fanUnits` (total des unités achetées par les fans). Le bilan de fin de vie affiche « dont X achetés par tes fans » ; la fiche du produit au Bureau l'affiche aussi.
5. **Équilibre** : trésorerie 2020 du robot à ±15 % des références (301,6 M€ et 307,6 M€), sans faillite ; campus toujours atteint avant 2015 dans les deux stratégies. Doubler les fans au lancement d'un produit (note 8) doit augmenter ses ventes des 4 premières semaines d'au moins 20 %.

## Hors périmètre

- Pas de nouveaux jalons ; les seuils des jalons de fans ne changent pas.
- Pas de changement des déceptions (hype), scandales, contrats, salons, rachats.

## À éviter

- Une partie bloquée : si les fans montent moins vite, un seuil de lieu ou de produit ne doit pas devenir inatteignable. Si le robot n'atteint plus le campus avant 2015, baisser le seuil de fans du campus (valeur dans `LOCATIONS`), pas le reste.
- Une ancienne sauvegarde qui ne se charge plus.

## Approches

1. **Acheteurs au lancement + courbe sans plafond + moins de fans par unité (retenue par le joueur).**
2. Courbe sans plafond seule : changement minimal, mais les fans restent un multiplicateur abstrait et le compteur continue de gonfler.
3. Moins de fans gagnés seulement : compteur crédible, mais les fans ne pèsent toujours pas au-delà de 6 000.

## Décisions

- Réglages dans `src/content/hardware.ts` : `export const FAN = { buy, boost, perUnit, weeks }`. Valeurs de départ : `buy: 0.005`, `boost: 1`, `perUnit: 0.125`, `weeks: [0.4, 0.3, 0.2, 0.1]` ; ajustées au robot (constructeur).
- `Product.fanUnits: number` ; `GAME_VERSION` passe à 13, migration 12 → 13 qui met `fanUnits: 0` ; la validation exige un entier ≥ 0.
- La ligne d'historique de la semaine (`history.units`) inclut les unités fans ; l'écriture comptable aussi.
- La « taille du public » est `audienceSize(arch, audience)` (lot 21) ; la « demande du prix » et la « remise » sont celles déjà utilisées par les ventes.

## Laissé au constructeur

- Valeurs finales de `FAN` et, si nécessaire, seuil de fans du campus, d'après le robot.
- Libellé exact dans la fiche du Bureau.
