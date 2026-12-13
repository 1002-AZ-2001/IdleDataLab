# Lot 25 — Écran « Nouveau produit » en onglets (0.34.0)

## Intention

L'écran « Nouveau produit » montre 15 grandes cartes en 5 catégories. Les produits verrouillés prennent autant de place que les autres, et il faut faire défiler. Le joueur veut choisir plus vite, sans défiler. Il a aussi relevé un doublon : la console de salon propose la forme « Portable », alors que la console portable est un produit à part.

## Objectifs

- Un onglet par catégorie (Calcul et pro, Ordinateurs, Jeu, Mobile, Image et son). L'onglet ouvert au départ est celui de l'architecture présélectionnée (dernier produit, ou la plus récente débloquée).
- Dans l'onglet : des cartes compactes pour les architectures disponibles (icône, nom, coût de développement, part de marché et tendance).
- Les architectures verrouillées de l'onglet tiennent sur une ligne : « Bientôt : Smartphone (2007), Tablette (2010), Casque de réalité virtuelle (il faut le campus). »
- Chaque onglet affiche le nombre d'architectures disponibles.
- La forme « Portable » (`poche`) de la console de salon n'est plus proposée. Elle reste reconnue : une sauvegarde qui l'utilise se charge et son produit garde son style et son dessin.

## Hors périmètre

- Pas de changement d'équilibrage, de prix ni de catégorie d'une architecture (l'OS reste dans « Ordinateurs »).
- Les étapes 2 à 4 de la fenêtre (clientèle, gamme, nom) ne changent pas.
- Pas de changement de version de sauvegarde (`GAME_VERSION` reste 12).

## À éviter

- Cacher un produit disponible derrière un onglet sans indice : le compteur de l'onglet le signale.
- Casser une sauvegarde qui contient une console de forme `poche`.

## Approches

1. **Onglets par catégorie (retenue par le joueur).** Une catégorie à la fois, cartes compactes, verrouillés résumés en une ligne. Tient sans défilement à 1280×800 ; c'est l'option recommandée et choisie.
2. Liste compacte unique groupée par catégorie : tout visible, mais moins lisible.
3. Fusionner des produits : moins de cartes, mais perte de contenu et rééquilibrage.

## Décisions

- La forme est masquée avec le drapeau existant `hidden` de `StyleOption` : `styleOptions` la filtre déjà, `chooseStyle` la refuse donc pour un nouveau choix, et `styleOf`, la validation de sauvegarde et `Preview` la connaissent toujours.
- Un module pur `src/ui/game/archPicker.ts` calcule les groupes (disponibles, verrouillés et leur raison courte) : testable sans rendu.
- Raison courte d'un verrou : l'année pour « Apparaît en 2016. » (→ « 2016 »), sinon le texte de `archLock` en minuscule initiale, sans point final (« il faut le campus », « il faut 50 000 fans », « à rechercher : 300 points »).
- Onglets en `role="tablist"` / `role="tab"` avec `aria-selected`. Les cartes gardent `aria-pressed`.
- À 375 px : cartes sur 2 colonnes, onglets qui passent à la ligne.

## Laissé au constructeur

- Détails CSS (espacements, taille d'icône 20 à 24 px), dans le style des cartes existantes.
