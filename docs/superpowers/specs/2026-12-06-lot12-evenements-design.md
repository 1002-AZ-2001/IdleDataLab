# Lot 12 « Événements du marché » : pénuries, rappels, krachs et booms

## Intention

Aujourd'hui, le marché du jeu est stable. La demande par architecture ne bouge pas et le prix des composants non plus. Seuls les concurrents et les salons rythment les années.

Le joueur veut que l'histoire de l'informatique se fasse sentir :
- de grands événements réels, à leur vraie date (krach du jeu vidéo de 1983, pénurie de mémoire de 1988, inondations de 2011…) ;
- de petits aléas entre eux.

Il veut aussi une vraie décision quand un de ses produits a un défaut : rappeler (payer) ou ignorer (risquer le scandale).

## Décisions du joueur

- **Origine** : « Mélange ». De grands événements historiques à leur vraie date, plus de petits événements tirés au hasard entre eux.
- **Familles retenues** :
  - pénuries de composants ;
  - rappels de produits ;
  - krachs et booms.
- **Écarté** : modes passagères.
- **Difficulté** : « Neutre en moyenne ». Le robot d'équilibrage doit finir dans les 10 % de la 0.20.
- **Pénurie** : elle touche aussi les produits déjà en vente. Leur coût de fabrication monte pendant la pénurie.
- **Approche** : « A. Catalogue d'effets ». Effets chiffrés et limités dans le temps, enregistrés dans la sauvegarde. Contenu dans `src/content/events.ts`. Tirage déterministe.

## Existant (avant le lot 12)

- Ventes hebdomadaires : `a.market` (taille du marché de l'architecture) × note × prix × soldes × cannibalisation × fans × courbe × hype × concurrents × gamme (`tick`, `src/game/engine.ts`).
- Coût de fabrication : `unitCostOf` (somme des composants × `unitMult` de l'architecture + forme + finition), figé à la sortie dans `unitCost`. Les OS n'ont pas de composants.
- Aléas existants : concurrents (`drawRivals`), salons, candidats, offres de contrats. Tous passent par `seeded(texte)`, sans graine propre à la partie. Les mêmes semaines donnent donc les mêmes tirages d'une partie à l'autre.
- Boîte de réception : `review`, `report`, `unlock`, `show`, `line` ouvrent une fenêtre ; `rival` et `milestone` sont des nouvelles en bandeau.
- Calendrier : 48 semaines par an, départ en 1970.

## Objectifs

- Un calendrier d'événements historiques réels, qui démarrent à leur date et durent un temps fixé.
- Des petits événements tirés au hasard les autres années.
- Trois effets :
  - **pénurie** : surcoût sur une famille de composants, appliqué au coût de fabrication de chaque unité vendue, y compris pour les produits déjà en vente ;
  - **krach ou boom** : multiplicateur de la taille du marché d'une ou de toutes les architectures ;
  - **défaut** : un produit sorti peut cacher un défaut, découvert quelques semaines plus tard, avec un choix « Rappeler » ou « Ignorer ».
- Le joueur voit les événements en cours, leur effet et leur durée restante.
- En moyenne, la partie n'est ni plus dure ni plus facile.

## Non-objectifs

- Pas de modes passagères (écartées par le joueur).
- Pas d'effet sur les concurrents, les contrats, les salaires ou la recherche.
- Pas de graine propre à chaque partie. Les tirages restent les mêmes d'une partie à l'autre, comme pour les concurrents.
- Pas de réglage de difficulté.

## Anti-objectifs

- Un événement qui ruine une partie à lui seul (exemple : une pénurie qui rend toute vente déficitaire).
- Un rappel qui fait passer la trésorerie sous zéro sans que le joueur l'ait choisi.
- Une partie 0.20 qui ne s'ouvre plus, ou dont les chiffres changent au chargement.
- Un fait historique faux ou sans source dans le texte du jeu.
- Un robot d'équilibrage à plus de 10 % de la 0.20.

## Approches considérées

- **A. Catalogue d'effets (choisie)** : chaque événement est une donnée (famille, cible, valeur, durée). Le moteur applique trois effets génériques. Facile à tester et à équilibrer.
- **B. Événements scriptés** : chaque événement a sa propre fonction. Plus libre, mais plus dur à tester et à garder neutre. Écartée.
- **C. Simulation d'offre et de demande** : les prix suivent un modèle économique. Trop lourd pour ce lot. Écartée.

## Règles

### Calendrier historique

Valeurs dans `src/content/events.ts`. Les chiffres réels sont adoucis pour le jeu *(choix du constructeur)*.

| Année | Événement | Effet en jeu | Durée | Fait réel et source |
| --- | --- | --- | --- | --- |
| 1977 | La « Trinité » des micro-ordinateurs | Marché PC ×1,25 | 48 semaines | Apple II, Commodore PET et TRS-80 sortent la même année : début du micro-ordinateur grand public ([Computer History Museum](https://www.computerhistory.org/timeline/1977)) |
| 1983 | Krach du jeu vidéo | Marché console ×0,5 | 96 semaines | Les recettes du jeu vidéo aux États-Unis passent de 3,2 milliards de dollars (1983) à environ 100 millions (1985) ([Wikipédia](https://en.wikipedia.org/wiki/Video_game_crash_of_1983)) |
| 1988 | Pénurie de mémoire | Mémoire +100 % | 48 semaines | La puce DRAM 256K passe de 2,95 $ à 12,45 $ en 1988 ([Tedium](https://tedium.co/2016/11/24/1988-ram-shortage-history/), [Jon Peddie Research](https://www.jonpeddie.com/news/remember-the-memory-crunch-of-1988/)) |
| 1994 | Bug de division d'une grande puce | Nouvelle seulement, sans effet | — | Bug FDIV du Pentium : premier rappel complet d'une puce, 475 millions de dollars de charge pour Intel ([Wikipédia](https://en.wikipedia.org/wiki/Pentium_FDIV_bug)) |
| 2001 | Éclatement de la bulle Internet | Tous les marchés ×0,9 | 48 semaines | Première baisse annuelle des ventes de PC : −4,6 % selon Gartner ([Computerworld](https://www.computerworld.com/article/1420332/worldwide-pc-market-down-for-first-time-ever.html)) |
| 2009 | Crise financière | Tous les marchés ×0,9 | 48 semaines | Ventes de PC du 1er trimestre 2009 : −6,5 % (Gartner), −7,1 % (IDC) ([phys.org](https://phys.org/news/2009-03-pct-pc-sales-gartner.html), [eWeek](https://www.eweek.com/pc-hardware/pc-unit-decline-to-be-sharpest-in-history-gartner/)) |
| 2011 | Inondations en Thaïlande | Stockage +100 % | 24 semaines | 40 à 45 % de la production mondiale de disques durs touchée ; prix +73 % à +150 % ([Computerworld](https://www.computerworld.com/article/1465202/hard-drive-shortage-may-have-far-reaching-effects.html), [TechRadar](https://www.techradar.com/news/computing-components/storage/hard-drive-shortage-pushes-prices-up-150-1044021)) |

- Chaque événement démarre à la première semaine de son année *(choix du constructeur : plus simple que le mois réel)*.
- Le texte de la nouvelle cite le fait réel en une phrase, sans nom de marque (le jeu n'en utilise pas).

### Petits événements tirés au hasard

- Une fois par an, à la première semaine de l'année, un tirage `seeded('event:' + année)`. Aucun tirage les années d'un événement historique.
- Probabilité qu'un petit événement ait lieu : 60 %. Puis le type :
  - **boom** (40 %) : marché d'une architecture ×1,2 pendant 24 semaines ;
  - **ralentissement** (30 %) : marché d'une architecture ×0,85 pendant 24 semaines ;
  - **mini-pénurie** (30 %) : une famille de composants +40 % pendant 12 à 24 semaines.
- L'architecture est tirée parmi celles qui existent cette année-là (`year ≤ année`). La famille de composants est tirée parmi celles qui ont au moins un composant sorti.
- Les booms sont un peu plus fréquents que les ralentissements. Ils compensent les krachs historiques et les surcoûts, pour une partie neutre en moyenne. Les pourcentages sont réglés par le robot *(choix du constructeur)*.
- Noms et textes : un petit catalogue par type (« Engouement pour les consoles », « Grève chez un fondeur »…), choisi par le même tirage.

### Cumul

- Plusieurs événements peuvent être actifs en même temps.
- Les multiplicateurs de marché se multiplient. Les surcoûts d'une même famille s'additionnent.
- Plancher *(choix du constructeur)* : le multiplicateur de marché total ne descend pas sous 0,4. Le surcoût total d'une famille ne dépasse pas +150 %.

### Pénurie

- Familles = emplacements de composants (`cpu`, `ram`, `storage`, `gpu`, `screen`, `battery`, `board`, `sound`, `psu`, `io`).
- Coût de fabrication d'une unité pendant la pénurie :
  `unitCost × (1 + Σ surcoût_famille × part_famille)`.
  La part d'une famille est le poids de ce composant dans le coût des composants du produit (`partById(...).cost` sur la somme des composants). Forme et finition ne sont pas touchées.
- `unitCost` reste le coût de base, figé à la sortie. Le surcoût est calculé à chaque semaine de vente. Un produit sorti pendant une pénurie retrouve donc son coût normal ensuite.
- Les OS (sans composants) ne sont pas touchés.
- La fenêtre Composants affiche une étiquette « Pénurie +N % » sur l'emplacement touché, et le coût unitaire estimé en tient compte.

### Krach et boom

- Multiplicateur sur `a.market` dans la ligne de ventes, pour l'architecture visée ou pour toutes.
- Il touche aussi les produits déjà en vente.

### Défaut et rappel

- À la sortie d'un produit matériel ou logiciel, un tirage `seeded('flaw:' + id)` décide s'il cache un défaut :
  - note ≤ 4 : 10 % ;
  - note 5 à 7 : 5 % ;
  - note ≥ 8 : 2 %.
- Le défaut est découvert entre 4 et 10 semaines après la sortie (même tirage), si le produit est encore en vente. Sinon, il reste caché pour toujours.
- Découverte : une fenêtre bloquante (nouveau type de boîte de réception `recall`), qui nomme le produit, avec deux boutons :
  - **« Rappeler »** : coût = unités déjà vendues × `unitCost` × 0,5, payé tout de suite (journal « Rappel de « NOM » »). Les fans sont gardés. Le produit continue de se vendre.
  - **« Ignorer »** : rien à payer. 50 % de risque de scandale (`seeded('scandal:' + id)`), révélé 4 à 8 semaines plus tard (nouvelle en fenêtre) : fans −15 %, ventes du produit ×0,5 jusqu'à la fin de sa vie. Le scandale éclate même si le produit a été retiré entre-temps (perte de fans seulement).
- Si l'argent ne suffit pas pour rappeler, le bouton « Rappeler » est désactivé avec la raison « Pas assez d'argent pour rappeler. ». Seul « Ignorer » reste possible.
- La fenêtre n'a pas de bouton « OK ». Fermée sans choix, elle revient à la prochaine action, comme les autres fenêtres de la boîte de réception.
- Nouveau champ produit `flaw` : `'none' | 'hidden' | 'found' | 'recalled' | 'ignored' | 'scandal'`, et la semaine de l'étape suivante (`flawWeek`, ou `null`).

## Interface

- **Bandeau de nouvelles** : chaque événement qui démarre (historique ou tiré) donne une nouvelle non bloquante (nouveau type `event`) : nom, effet, durée, et pour un événement historique le fait réel.
- **Bureau, onglet Marché** : une section « Conjoncture » liste les événements en cours :
  - nom ;
  - effet (« Consoles : ventes −50 % », « Mémoire : +100 % ») ;
  - semaines restantes.
  - Vide : « Marché calme. »
- **Fenêtre Composants** : étiquette « Pénurie +N % » sur l'emplacement touché.
- **Fenêtre de rappel** : texte court, deux boutons « Rappeler (−X €) » et « Ignorer ».
- **Onglet Statistiques** : étiquette « Rappelé » ou « Scandale » sur la fiche du produit.
- À 1280 et 375 px, sans débordement. Actions désactivées en lecture seule.

## Sauvegarde

- Version 10.
- Nouvel état `events` : liste des événements actifs (identifiant, type, cible, valeur, semaine de fin), et l'identifiant des événements historiques déjà joués.
- Une partie v9 migre :
  - `events` vide ;
  - les événements historiques dont l'année est déjà passée sont marqués joués, sans effet ;
  - `flaw = 'none'` et `flawWeek = null` pour tous les produits.
  - Ventes, coûts et argent ne changent pas au chargement.
- La validation vérifie les types, valeurs et cibles connus.

## Équilibrage

- Le robot (40 ans, de 1970 à 2010) choisit toujours « Rappeler » quand il le peut.
- Mesure attendue : trésorerie en 2000 dans les 10 % de la 0.20 (53,0 M€ sans investissement), et pareil en 2010 (valeur 0.20 mesurée avant les changements).
- Au-delà, le constructeur règle d'abord les probabilités des petits événements (part des booms), puis les valeurs des krachs, et note les valeurs retenues.

## Vérifications attendues

- Tests moteur :
  - un événement historique démarre à son année et s'arrête après sa durée ;
  - les tirages sont stables (même semaine, même résultat) ;
  - aucun petit événement l'année d'un événement historique ;
  - cumul, plancher et plafond ;
  - pénurie : coût d'une unité vendue d'un produit déjà en vente, part de la famille, OS non touché, retour au coût normal ;
  - krach et boom : ventes d'une architecture ciblée, les autres inchangées ;
  - défaut : probabilité selon la note, découverte, rappel (coût, journal), refus faute d'argent, ignorer avec et sans scandale, scandale après retrait ;
  - migration v9 → v10 sans changement de chiffres.
- Navigateur à 1280 et 375 px : bandeau, section Conjoncture, étiquette de pénurie, fenêtre de rappel.
- Robot d'équilibrage, comme ci-dessus.

## Laissé au constructeur

- Noms et textes des petits événements, dans le ton du jeu.
- Disposition de la section Conjoncture.
- Icône du bandeau d'événement.

## Résultat (après construction)

- Contenu : `src/content/events.ts` (`HISTORIC_EVENTS`, `EVENT_DRAW`, `EVENT_LIMITS`, `FLAW`, `EVENT_NAMES`). Les faits cités en jeu reprennent les sources du tableau ci-dessus.
- Moteur (`src/game/engine.ts`) : `drawEvents`, `activeEvents`, `marketMult`, `shortageOf`, `shortageFactor`, `eventEffect`, `flawChance`, `recallCost`, `recallProduct`, `ignoreFlaw`. Les événements démarrent à la première semaine de l'année ; les défauts avancent après les ventes de la semaine.
- Sauvegarde v10 : `events`, `lastEventYear`, `flaw`, `flawWeek`. Une partie v9 migre sans changement de chiffres, avec l'année en cours marquée tirée.
- Interface : nouvelles en bandeau, « Conjoncture » dans l'onglet Marché, étiquette « Pénurie +N % » dans la fenêtre Composants, fenêtre de rappel (raison visible quand l'argent manque), étiquettes « Rappelé » et « Scandale ». Vérifié à 1280 et 375 px, sans débordement.
- Choix du constructeur :
  - dernière année tirée (`lastEventYear`) au lieu d'une liste d'événements joués ;
  - pas de petit événement la première année de la partie ;
  - seuils de note : < 5, < 8, sinon ;
  - type de boîte de réception `scandal` ;
  - fermer la fenêtre de rappel sans choisir la remet à plus tard : le temps reste arrêté (« Décision à prendre ») et le bouton principal la rouvre ;
  - tirage : booms 50 %, ralentissements 20 %, mini-pénuries 30 % (au lieu de 40 / 30 / 30), pour compenser la pente négative des krachs et des pénuries. Sans effet mesurable sur le robot, dont les architectures n'étaient pas touchées par les tirages changés.
- Robot 40 ans (une gamme par architecture, il rappelle toujours) :
  - sans investissement : 48,4 M€ en 2000 contre 53,0 M€ en 0.20 (−9 %), 98,8 M€ en 2010 contre 103,8 M€ (−5 %) ;
  - avec les investissements productifs : 52,6 M€ en 2000 contre 58,9 M€ (−11 %), 119,0 M€ en 2010 contre 124,9 M€ (−5 %).
  - Le krach de 1983 pèse le plus (1984 : 2,8 M€ contre 4,9 M€). Les valeurs des krachs sont gardées telles quelles.
- Tests : 22 nouveaux, 154 au total.
- Relecture Codex (PR #32) : rappel compté dans le bénéfice du produit (ligne « Rappel » dans Statistiques et rapport de fin de vie), année des événements valide au-delà de 2100, coût unitaire de la fenêtre de sortie avec les pénuries en cours.

