# Lot 9 « Vitrine » : esthétique propre à chaque produit et corrections d'interface

## Intention

Aujourd'hui, toutes les architectures matérielles partagent les mêmes formes, finitions et détails (Tour, Compact, Rack…) et le même dessin de boîtier : une calculatrice s'affiche comme un PC. Le joueur veut que chaque produit ait une esthétique crédible, avec ses propres options datées et son propre dessin, et que l'interface soit propre (onglets du Bureau coupés, barre de défilement visible).

## Décisions du joueur

- Approche **A** : chaque produit garde les identifiants « de base » qui portent les goûts des clientèles (formes `tour`, `compact`, `rack` ; finitions `plastique`, `metal`, `alu` ; détails `aucun`, `bandes`, `logo`), renommés et redessinés pour lui, plus des options propres datées.
- Portée **« tout par produit »** : formes, finitions et détails propres à chaque architecture matérielle. L'OS garde son esthétique actuelle.
- Corriger les soucis d'interface constatés.

## Objectifs

- Chaque architecture matérielle (calculatrice, serveur, console, micro-ordinateur, supercalculateur, portable, smartphone) a ses libellés, ses options datées et son dessin d'aperçu.
- Aucune perte pour une partie en cours : un produit déjà conçu garde son style, sa note et son coût.
- Les goûts des clientèles (Bureau : compact, plastique… ; Joueurs : tour, métal… ; Entreprises : rack, métal…) restent atteignables sur chaque produit, dès sa sortie.

## Non-objectifs

- Pas de nouvelle clientèle ni de goûts par produit (approche B écartée).
- Pas de changement des couleurs (communes).
- Pas de changement de l'esthétique de l'OS.

## Anti-objectifs

- Une option de base datée après l'arrivée de son architecture (une clientèle ne pourrait plus atteindre son goût).
- Une sauvegarde 0.17 refusée ou un produit qui perd ses points de Design.
- Un aperçu qui déborde ou qui ne change pas quand on change d'option.

## Approches considérées

- **A (choisie)** : identifiants de base partagés, libellés et dessins par architecture, options propres en plus. Pas de migration, goûts inchangés.
- **B** : catalogues totalement séparés et goûts par architecture. Plus libre, mais migration des sauvegardes et goûts plus durs à retenir.

## Règles

- Valeurs des options de base inchangées (Design et coût identiques à la 0.17), pour garder l'équilibre.
- Options propres : Design entre 12 et 34, coût cohérent avec la 0.17 ; une option plus récente vaut plus de Design.
- **Compatibilité** : les options génériques de la 0.17 qui ne figurent plus dans le catalogue d'une architecture (ex. « Ultra-fin » sur une calculatrice) y restent comme options **cachées** : toujours reconnues par la sauvegarde et par les calculs (Design, coût), jamais proposées dans la fenêtre Esthétique. `GAME_VERSION` reste 8.
- `chooseStyle` refuse une option cachée (« Style inconnu. »).
- Chaque forme a son dessin ; finitions et détails s'ajoutent au dessin (texture, couleur, petit élément).

## Catalogues

Formes de base : `tour` / `compact` / `rack`. Finitions de base : `plastique` / `metal` / `alu`. Détails de base : `aucun` / `bandes` / `logo`. Les années entre parenthèses sont celles d'apparition dans le jeu.

| Produit | Formes | Finitions | Détails |
| --- | --- | --- | --- |
| Calculatrice | À imprimante (tour), De poche (compact), De bureau (rack), Scientifique (1972), Graphique (1985) | Plastique, Métal brossé, Aluminium, Étui simili-cuir, Translucide (1998) | Aucun, Touches colorées (bandes), Logo gravé, Cellule solaire (1976) |
| Micro-ordinateur | Grand boîtier (tour), Compact, Boîtier horizontal (rack), En kit (1975), Clavier intégré (1977), Tout-en-un (1977), Tour (1987), Mini PC (2013) | Plastique, Métal brossé, Aluminium, Bois, Translucide (1998), Carbone (2005), Verre (2012) | Aucun, Bandes, Logo gravé, Éclairage LED (2010) |
| Console | Console de salon (tour), Console compacte (compact), Borne d'arcade (rack), À cartouches (1976), Portable (1979), Hybride (2017) | Plastique, Métal, Aluminium, Façade bois (1977), Translucide (1998) | Aucun, Bandes colorées, Logo gravé, Vibrations (1997) |
| Serveur | Tour serveur (tour), Mini-ordinateur (compact), Baie 19 pouces (rack), Lames (2001) | Plastique, Métal, Aluminium, Façade grillagée | Aucun, Bandes, Logo gravé, Voyants d'état |
| Supercalculateur | Armoire (tour), Banc circulaire (compact), Rangée de baies (rack), Bain liquide (1985), Grappe de PC (1994) | Plastique, Métal, Aluminium, Panneaux colorés | Aucun, Bandes, Logo gravé, Banquette (1976) |
| Portable | Grand écran (tour), Transportable (compact), Durci (rack), À clapet (1982), Notebook (1989), Netbook (2007), Ultra-fin (2008) | Plastique, Métal, Aluminium, Translucide (1998), Carbone (2005) | Aucun, Bandes, Logo gravé, Clavier rétroéclairé (2003) |
| Smartphone | Grand format (tour), Tactile (compact), Durci (rack), Phablette (2011), Pliable (2018) | Plastique, Métal, Aluminium, Dos en verre | Aucun, Coque colorée (bandes), Logo gravé, Lecteur d'empreintes (2013) |

Choix laissés au constructeur : valeurs exactes de Design et de coût des options propres (dans les bornes ci-dessus), tracé précis des dessins.

## Interface

- Fenêtre Esthétique : options et aperçu de l'architecture du produit ; le texte des goûts utilise les libellés du produit (ex. « Les bureau aiment : de poche, plastique… »).
- Aperçu : un dessin par forme et par architecture (calculatrice avec écran et touches, console avec manette, baie avec tiroirs, téléphone avec écran…), finitions et détails dessinés par-dessus.
- Le petit dessin du produit dans le Garage suit le même dessin.
- **Corrections** :
  - Onglets du Bureau (8 onglets) : plus de barre de défilement visible ni d'onglet coupé. Ils passent à la ligne sur deux rangées si la largeur manque.
  - Passe de vérification sur toutes les fenêtres et tous les onglets à 1425 × 940, 1280 × 800 et 375 × 812 : texte coupé, débordement, chevauchement corrigés.

## Sources des dates

- Calculatrice de poche, 1970 : [Canon Pocketronic](https://www.historyofinformation.com/detail.php?id=5126), [Smithsonian](https://si.edu/spotlight/handheld-electronic-calculators/introduction?page=9).
- Scientifique, 1972 : [HP-35, IEEE Milestone](https://www.ethw.org/Milestones:Development_of_the_HP-35,_the_First_Handheld_Scientific_Calculator,_1972).
- Cellule solaire, 1976 : [Sharp EL-8026, chronologie Sharp](https://global.sharp/corporate/info/his/chronology/1976/index.html).
- Graphique, 1985 : [Casio fx-7000G](https://www.casio.com/intl/scientific-calculators/content/fx-7000g-development/).
- En kit, 1975 ; clavier intégré et tout-en-un, 1977 : dates d'arrivée déjà utilisées par le jeu (Altair 8800, Apple II, Commodore PET).
- Tour, 1987 : [IBM PS/2 (Wikipedia, Computer tower)](https://en.wikipedia.org/wiki/Computer_tower).
- Mini PC, 2013 : [Intel NUC](https://www.wikiwand.com/en/articles/Intel_NUC).
- À cartouches, 1976 : [Fairchild Channel F, Computer History Museum](https://www.computerhistory.org/revolution/computer-games/16/210/869).
- Console portable, 1979 : [Microvision](https://en.wikipedia.com/wiki/Second_generation_video_game_console).
- Hybride, 2017 : [Nintendo Switch](https://techcrunch.com/2017/01/12/the-nintendo-switch-will-cost-300-and-release-worldwide-on-march-3/).
- Façade bois, 1977 : [Atari 2600](https://kotaku.com/a-tribute-to-the-glory-of-wood-panelled-video-game-cons-5798347/).
- Vibrations, 1997 : [Rumble Pak, Guinness](https://www.guinnessworldrecords.com/world-records/88331-first-rumble-controller-for-a-videogame-console).
- Mini-ordinateur, 1965 : [PDP-8](https://en.wikipedia.org/wiki/PDP-8).
- Lames, 2001 : [RLX Technologies](https://en.wikipedia.org/wiki/RLX_Technologies).
- Banc circulaire et banquette, 1976 : [Cray-1](https://en.wikipedia.org/wiki/Cray-1).
- Bain liquide, 1985 : [Cray-2, Computer History Museum](https://www.computerhistory.org/revolution/supercomputers/10/68/275).
- Grappe de PC, 1994 : [Beowulf](https://www.beowulf.org/overview/history.html).
- Transportable, 1981 : arrivée du portable dans le jeu (Osborne 1).
- À clapet, 1982 : [GRiD Compass](https://www.computerhistory.org/revolution/mobile-computing/18/317/1726).
- Notebook, 1989 : [Compaq LTE](https://en.wikipedia.org/wiki/Compaq_LTE).
- Netbook, 2007 : [Asus Eee PC](https://en.wikipedia.org/wiki/Asus_Eee).
- Ultra-fin, 2008 : [MacBook Air, Apple](https://www.apple.com/newsroom/2008/01/15Apple-Introduces-MacBook-Air-The-Worlds-Thinnest-Notebook/).
- Clavier rétroéclairé, 2003 : [PowerBook G4, Apple](https://www.apple.com/newsroom/2003/01/07Apple-Unveils-World-s-First-17-inch-Notebook/).
- Phablette, 2011 : [Samsung Galaxy Note](https://www.gsmarena.com/flashback_samsung_galaxy_note-news-38608.php).
- Pliable, 2018 : [Royole FlexPai](https://en.wikipedia.org/wiki/Royole_FlexPai).
- Lecteur d'empreintes, 2013 : [iPhone 5s, Apple](https://www.apple.com/newsroom/2013/09/10Apple-Announces-iPhone-5s-The-Most-Forward-Thinking-Smartphone-in-the-World/).
- Translucide, 1998, et options sans date : repères d'époque non sourcés un par un (déjà présents en 0.17).

## Résultat (après construction)

- Catalogues et options cachées conformes au tableau ; 3 tests dédiés (options de base, catalogues et dates, compatibilité 0.17).
- Dessins : `src/ui/game/Preview.tsx`, 40 formes dessinées ; les options cachées gardent le boîtier générique.
- Choix du constructeur : le prototype isométrique du Garage n'est pas redessiné (il prend déjà la taille de chaque architecture) ; seule la fenêtre Esthétique reçoit les nouveaux dessins.
- Interface corrigée : onglets du Bureau (passage à la ligne, grille de 4 sous 620 px), en-tête sur une ligne (carte centrale flexible de 320 à 540 px, nom masqué sous 1240 px), architectures sur 2 colonnes sous 420 px avec césure, prix des options insécables, options sur 2 colonnes sous 620 px, journal homogène, sous-titre des produits en statistiques, phrase des goûts.
- Vérifié dans le navigateur à 1425, 1280 et 375 px (toutes les fenêtres et tous les onglets) et à 13 largeurs pour l'en-tête : aucun débordement de page.
- Robot 40 ans : 55,3 M€ en 2000 sans investissement, 59,6 M€ avec les investissements productifs (identique à la 0.17).
