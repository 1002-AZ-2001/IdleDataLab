## Lot 70 — Rue vivante à l'usine et au campus (0.76)

- `street.ts` sert maintenant aux quatre lieux. `streetOf` donne aussi les visiteurs et les employés en pause du passage dallé ; `traffic` remplace `passing` et donne tous les véhicules présents.
- La rue porte son rythme et sa série de véhicules. Un véhicule garde sa sorte tant qu'il roule, même si une vente commence ou finit.
- `parts/Street.tsx` dessine jusqu'à trois voitures, un camion au logo et une semi-remorque. Aucun nouveau modèle ; sauvegarde inchangée (v23).
- Un curieux de plus à 5, 20 et 50 millions de fans, à la suite des paliers du garage.
- Suite : à choisir (camions qui manœuvrent dans la cour, bus et abribus, `three` 0.188 avec un réglage des lumières, bibliothèques Rust, jeu hors ligne sur le web, `Dialogs.tsx`).

## Lot 69 — Nettoyage et outils (sans nouvelle version)

- `src/game/engine.ts` (3 218 lignes) devient une liste publique. Le code est dans 27 fichiers de `src/game/engine/`, 361 lignes au plus. Un fichier de `engine/` importe ses voisins directement, jamais `engine.ts`.
- Le lint refuse les liens circulaires (`import/no-cycle`).
- `game.css` (3 111 lignes) devient 18 fichiers de `src/ui/game/css/`. Leur ordre compte. Un test refuse les classes de style que le code n'écrit nulle part ; dix sont parties.
- Neuf outils à jour. `three` reste en 0.187 : la 0.188 ajoute des reflets aux lumières d'ambiance et pâlit les couleurs.
- Rien ne change pour le joueur ; publié avec le lot 70.

## Lot 68 — Imprimantes (0.75)

- Produit `printer` (1984, atelier, catégorie Ordinateurs) : son marché monte en 8 ans, reste plein jusqu'en 2007, puis perd 2,5 % par an sans passer sous 30 %. Concurrents `hachepe` et `epsonne`.
- `src/content/ink.ts` et `src/game/ink.ts` (purs) : l'encre se calcule depuis les ventes enregistrées. Une table cumulée donne le total ; la semaine est l'écart entre deux totaux, donc la somme tombe juste.
- `Product.ink` est la seule donnée ajoutée : sauvegarde **v23**. Le grand livre reçoit `encre:<semaine>`.
- `COMPANIONS` est maintenant une liste : écouteurs avec smartphones, imprimantes avec ordinateurs.
- Un texte de message dépasse 200 caractères ? La sauvegarde le refuse : un test vérifie les descriptions de tous les produits.
- Mesuré avec le vrai code : 5,5 M€ par imprimante en 1984 contre 5,3 pour un micro-ordinateur ; 134 M€ en 2019 contre 186 pour des écouteurs. Un seul robot, une partie de départ par époque.
- Suite : à choisir (rue de l'usine et du campus, découpage de `engine.ts` et de `game.css`, mise à jour des outils).

## Lot 67 — Vie au garage et à l'atelier (0.74)

- `street.ts` (pur) : `streetOf` donne passants, client, curieux, livreur et fourgonnette à partir de la partie ; `passing` donne la voiture qui passe. Rien n'est enregistré ; format de sauvegarde inchangé (v22).
- `parts/Street.tsx` dessine les véhicules ; les personnes passent par `parts/People.tsx`, comme aux étages. Nouvelle partie `fourgonnette` dans `postes.glb` (+70 Ko).
- La rue vit aussi avant le premier projet, quand le temps attend encore (`streetAlive` dans `GameApp.tsx`). Le bouton pause l'arrête.
- Les tests lisent les modèles triangle par triangle (`tests/clash.ts`, partagé avec les étages) : personne ne touche rien, ne bloque le colis ni ne cache le visage d'un employé.
- Mesuré, scène la plus remplie, à l'arrêt : 13 appels de dessin et 31 000 triangles de plus ; avec une voiture, 17 et 36 000.
- Suite : à choisir (rue de l'usine et du campus, découpage de `engine.ts` et de `game.css`, mise à jour des outils).

## Lot 66 — Une icône pour le jeu (0.73)

- `public/favicon.svg` est le seul dessin. `node packaging/icon/build.mjs` en tire toutes les images avec `tauri icon` : bureau (`src-tauri/icons`) et site (`public`).
- Les images de téléphone ont un fond plein et un dessin réduit à 78 %, pour tenir dans le cercle que le système ne coupe jamais. `tests/app-icon.test.ts` lit chaque image, pixel par pixel.
- `manifest.json` garde `display: browser` : en application séparée, l'iPhone donnerait au jeu son propre stockage, donc une partie vide.
- Suite : à choisir (vie au garage et à l'atelier, découpage de `engine.ts` et de `game.css`).

## Lot 65 — Sons et ambiance (0.72)

- `src/audio/synth.ts` (pur) calcule six sons et quatre boucles de 16 s, sans fichier audio. Les tests mesurent durée, niveau, raccord et absence de saturation.
- `src/audio/cues.ts` (pur) : `cueOf` compare la partie avant et après une action ou une semaine, et donne un seul son, le plus important. Appelé par `useGameSession.run`, donc jamais au chargement ni à l'import.
- `src/audio/player.ts` : contexte audio créé au premier geste, volumes, fondus, silence en onglet caché ou en lecture seule. Réglages dans `soundPrefs.ts`, hors de la sauvegarde (v22 inchangée).
- Son enregistré à la sortie d'une carte son virtuelle avec l'AppImage : silence avant le premier clic, ambiance ensuite.
- Site : +3 Ko compressés. AppImage : 94,2 Mo au lieu de 84,7.
- Suite : à choisir (icône de l'application, encore celle de l'ancien jeu ; découpage de `engine.ts` et de `game.css`).

## Lot 64 — Du monde aux étages (0.71)

- `people.ts` (pur) : `activityOf` lit la partie, `headcount` donne le nombre par pièce, `peopleOf` les places de l'étage ouvert, `walkAt` la position d'un marcheur. Rien n'est enregistré ; format de sauvegarde inchangé (v22).
- `parts/crowd.ts` et `parts/People.tsx` : onze parties de modèle répétées. Buste, tête et coiffures sont ceux des employés ; jambes, bras long et main s'ajoutent à `postes.glb` (+17 Ko).
- Des tests lisent les modèles des pièces, triangle par triangle : personne ne touche un meuble, un mur, un échafaudage ni une autre personne.
- Seuls le buste et les jambes ont une ombre : la première version coûtait 22 appels de dessin et 139 000 triangles, au-dessus des limites. Un test garde le budget de 20 appels et 90 000 triangles.
- Mesuré à l'étage Public du campus, 26 personnes, 1 280 px : 81 appels au lieu de 67, 363 000 triangles au lieu de 292 000, 1,8 ms de calcul par image au lieu de 1,2.
- Suite : à choisir (sons et ambiance, icône de l'application, découpage de `engine.ts` et de `game.css`).

## Lot 63 — Écouteurs sans fil (0.70)

- Produit `earbuds` (2016, atelier, catégorie Image et son) : son marché monte en 5 ans puis reste plein. Dessin et volumes : `Preview.tsx` et `protoVolumes.ts`.
- `companion.ts` (contenu et moteur) : bonus de 30 % × S ÷ (S + 1 000 000), S étant les smartphones vendus par l'entreprise en 3 ans. Calculé à partir des ventes enregistrées ; format de sauvegarde inchangé (v22).
- Mesuré avec le vrai code, sur dix ans, en alternance avec un smartphone : 328 M€ de marge par produit, contre 206 pour une montre, 321 pour une tablette et 497 pour le smartphone de la même partie. Un seul robot, une seule partie de départ.
- Le bonus se calcule en 0,01 ms en 2090, soit environ 1 % d'une semaine de jeu par modèle d'écouteurs en vente : on lit les ventes depuis la dernière et on s'arrête à trois ans.
- Suite : à choisir (personnages dans les étages, icône de l'application, découpage de `engine.ts` et de `game.css`).

## Lot 62 — Après 2020, sans fin (0.69)

- Contenu daté et sourcé dans la spec : 20 composants, 5 recherches, 5 événements, 3 concurrents. Les textes de 2021 et 2026 citent des prévisions, et le disent.
- `hardware.ts` : `GENERATION`, `partsOf(famille, année)` et `partFor(famille, identifiant, année)`. `SlotDef.parts` ne contient que les composants écrits d'avance. Tout calcul qui dépend de l'année passe par `partsOf`.
- Une sauvegarde n'accepte une génération que si elle est sortie. Format inchangé (v22).
- Équilibre mesuré jusqu'en 2090 : un joueur qui recherche tout garde environ 8 de moyenne, un joueur prudent passe sous 7 vers 2040 et autour de 6 vers 2060. Une hausse fixe, et non en pourcentage : avec un pourcentage, la note tombait sans fin.
- Une semaine de jeu se calcule en 4 % de temps de plus en 2060 et 16 % en 2090.
- Avertissements : il en reste deux qui viennent de l'extérieur, `THREE.Clock` dans `@react-three/fiber` 9 et `Buffer()` dans `actions/download-artifact`. À revoir à leur prochaine version.
- Suite : lot 63, les écouteurs sans fil (2016) : dessin, modèle 3D à l'établi, styles et concurrents.

## Lot 61 — Les grands chantiers en pièces (0.68)

- `map.ts` : deux niveaux de plus, Technologie et Prestige. `levelsOf` lit aussi les grands chantiers, et `SceneRoom` porte l'étape (`terrain`, `murs`, `fini`) et la pause. Les blocs dehors et `siteBoxes.ts` disparaissent.
- `annexes.glb` : six pièces, une version « murs seuls » de chacune, un décor de chantier et un panneau de pause. Le fichier passe de 1,9 à 3,9 Mo ; total des modèles : 9,7 Mo sur 20 Mo permis.
- Le campus monumental occupe la moitié avant de son étage, avec le logo du joueur posé au sol.
- Des tests vérifient les 64 combinaisons de chantiers à l'usine et au campus (rien ne se touche), et qu'un versement ne recadre pas la vue.
- Le bâtiment complet a cinq niveaux : à l'étage 4, il cache une partie de quelques conteneurs du port (40 % au plus), jamais la péniche, l'avion ni la halle.
- Par image à 1 280 px, campus complet : 164 appels de dessin au lieu de 186 et 607 000 triangles, comme avant, au rez-de-chaussée ; 101 et 367 000 au plus aux étages. Usine complète : 164 au lieu de 174 et 430 000 au lieu de 431 000.
- Suite : à choisir (icône de l'application, contenu après 2015, découpage de `engine.ts`).

## Lot 60 — Un seul bâtiment à étages (0.67)

- `map.ts` : `levelsOf` donne les niveaux présents (bureaux, recherche, public) ; chaque pièce a une place fixe dans une emprise de 14 × 11 cases. Les couloirs et les places par lieu disparaissent.
- Seul l'étage ouvert se dessine. Dessous, des façades ; au-dessus, rien. L'étage ouvert n'est pas enregistré : `useLevel` le remet au rez-de-chaussée après un déménagement ou au chargement d'une partie, et ouvre celui d'une pièce achetée.
- `LevelNav` : deux flèches de 44 px et le nom de l'étage, annoncé aux lecteurs d'écran.
- `annexes.glb` : un étage, deux façades et huit pièces à cloisons basses, pour voir celles du fond.
- Par image à 1 280 px, campus complet : 186 appels de dessin au lieu de 203 et 607 000 triangles au lieu de 776 000 au rez-de-chaussée ; 123 et 360 000 au plus aux étages. Usine complète : 174 au lieu de 187 et 431 000 au lieu de 554 000.
- Suite : lot 61, les six grands chantiers sur deux étages de plus, construits par étapes.

## Lot 59 — Un élément d'usine par achat (0.66)

- `equipment.ts` (pur) porte la liste des dix achats visibles, leur place dans la halle et la chaîne courte ou longue. `production.ts` en tire les objets à dessiner, et sait maintenant faire suivre une boucle aux robots mobiles.
- Dix nouvelles parties dans `machines.glb`. Les rayonnages quittent le décor fixe et deviennent des objets répétés. Total des modèles : 7,8 Mo sur 20 Mo permis.
- Les conteneurs de la cour viennent de `transports.glb`, attendu aussi quand cet achat est fait.
- Des tests vérifient les 1 024 combinaisons d'achats (rien ne se touche), et qu'aucun véhicule ne cache un achat ou une pièce.
- Par image à 1 280 px, tout acheté : campus complet 203 appels de dessin au lieu de 185 et 776 000 triangles au lieu de 739 000 (plafonds : 230 et 850 000), usine complète 187 au lieu de 169 et 554 000 au lieu de 519 000.
- Suite : lot 60, les six grands chantiers en pièces ouvertes.

## Lot 58 — Carte à l'échelle 1:1, bâtiment relié par des couloirs (0.65)

- `map.ts` porte l'échelle (`CASE` = 0,91 case par mètre) et les dimensions réelles des véhicules (`REAL`). Les couloirs se calculent d'après les pièces présentes ; le terrain est une liste de rectangles.
- Nouveau fichier `transports.glb` : semi-remorque, conteneurs, péniche, portique, avion et mât. Il n'est attendu que si une route d'export est ouverte. Total des modèles : 7,9 Mo sur 20 Mo permis.
- Halle de 20 × 13 cases dans `usine.glb` et `campus.glb`, hall du siège dans `annexes.glb` ; la tour est retirée.
- Vue « Carte » si le port ou l'aéroport existe. Le cadre des ombres suit la vue choisie.
- Appels de dessin par image à 1 280 px : campus complet 185 au lieu de 217, usine complète 169 au lieu de 197. Triangles, ombres comprises : 739 000 au lieu de 613 000 et 519 000 au lieu de 417 000 (plafond : 850 000).
- Écart avec la spec : « Ensemble » dessine autant que « Carte » quand le port et l'aéroport sont ouverts, car un bout de chacun reste visible. Tous les véhicules réunis pèsent environ 5 % de l'image.
- Suite : lot 59, un élément d'usine par achat ; lot 60, les six grands chantiers en pièces ouvertes.

## Lot 57 — Campus avec Blender et grande carte à pièces ouvertes (0.64)

- `campus.glb` : bureaux, production et long établi. `annexes.glb` : sept pièces ouvertes, la tour du siège, allées, arbres, bancs et lampadaires. Total des modèles : 6,7 Mo sur 20 Mo permis.
- `map.ts` (pur) porte la carte : places fixes des pièces, terrain et cadrage qui grandissent avec les achats, limites du zoom et du déplacement, cadre des ombres. L'ancien décor en blocs des pièces est retiré.
- Sans pièce achetée, un fichier d'annexes absent retire seulement les arbres. Dès qu'une pièce est à montrer, la scène s'arrête et propose de se relancer.
- Appels de dessin par image à 1 280 px : campus 189 au lieu de 298, usine complète 197 au lieu de 229. Triangles, ombres comprises : campus 491 000 au lieu de 321 000, 615 000 avec toutes les pièces.
- Suite : lot 58, carte à l’échelle 1:1 reliée par des couloirs ; lot 59, un élément d’usine par achat ; lot 60, les six grands chantiers en pièces ouvertes.

## Lot 56 — Usine et machines refaites avec Blender (0.63)

- `usine.glb` contient les bureaux et le bâtiment de production. `machines.glb` contient les machines, communes à l'usine et au campus : le tapis se répète case par case, donc il suit les deux longueurs de chaîne.
- `production.ts` place les machines selon la partie (ventes, usine automatisée) ; une partie de modèle = un appel de dessin.
- Plafond des modèles : 20 Mo (choix du joueur), pour 3,4 Mo utilisés. Les limites utiles sont les triangles : 45 000 par pièce, 15 000 pour toutes les machines.
- Appels de dessin par image à 1 280 px : usine 120 au lieu de 304, campus 298 au lieu de 386. Triangles : usine 214 000 au lieu de 93 000, campus complet 321 000 au lieu de 299 000, ombres comprises.
- Suite : pièces du campus avec Blender ; puis route, camions d'export, avion et annexes.

## Lot 55 — Garage et voitures refaits avec Blender (0.62)

- `garage.glb` contient seulement la pièce. L'établi, ses outils et la voiture sont dans `postes.glb`, commun à tous les lieux. Total des modèles : 2,0 Mo sur 3 Mo permis.
- La pièce du lieu est attendue avant l'affichage, l'autre arrive en arrière-plan : ni déménagement ni nouvelle partie n'affichent l'écran de chargement.
- Appels de dessin par image à 1 280 px : garage 59 au lieu de 105 ; atelier, usine et campus 2 de plus. Triangles : garage 105 000, campus complet 299 000 au lieu de 248 000, ombres comprises.
- Suite : usine et campus avec Blender, dans moins de 1 Mo ; puis route, camions, avion et annexes.

## Lot 54 — Icônes en couleur et logos (0.61)

- `iconArt.tsx` : 43 dessins en couleur ; `iconLines.ts` : 7 signes au trait qui suivent la couleur du texte. Contraste de 3:1 au moins, testé.
- `logoArt.ts` : 11 logos originaux de concurrents et 8 formes pour le joueur, en texte SVG. Le même dessin sert aux menus et aux textures 3D (`data:`, à cause de la règle de sécurité).
- Sauvegarde v22 : `logo` vaut `null` tant que le joueur n'a rien choisi. `setIdentity` remplace `renameCompany`.
- 3D : enseigne, tour du siège et drapeaux. Appels de dessin par image : 4 de plus au garage, à l'atelier et à l'usine ; 15 de moins au campus avec 7 filiales, car mâts et toiles sont regroupés.
- Suite : garage, usine, campus et chantiers avec Blender. Hors du lot : l'icône de l'application elle-même.

## Lot 53 — Atelier refait avec Blender (0.60)

- `tools/blender/modeles.py` fabrique `postes.glb` (tous les lieux) et `atelier.glb` : 1,1 Mo en tout, sans texture. L'ombre douce est dans les couleurs des sommets.
- Pas de compression meshopt : son décodeur WebAssembly est bloqué par la règle de sécurité de l'application.
- Campus complet : 399 appels de dessin au lieu de 426, 248 000 triangles au lieu de 18 000, ombres comprises.
- Suite : lot 54, icônes et logos ; puis garage, usine et campus avec Blender.

## Lot 52 — Tout en 3D, et une 3D qui se relance (0.59)

- La scène 2D est retirée (`Garage.tsx`, `iso.ts`, réglage « Scène en 3D », 300 lignes de styles). Un panneau la remplace quand la 3D est impossible.
- Cause des arrêts reproduits : fermer la scène rend volontairement le contexte 3D, ce que le jeu prenait pour une panne ; et aucune reprise n'existait après une coupure passagère.
- `recovery.ts` (pur) : 3 secondes d'attente, onglet visible, puis nouvelle scène ; arrêt après 3 essais ratés en une minute.
- Images 3D des quatre lieux identiques à la 0.58, à 375 et 1280 px.
- Suite choisie : lot 53, atelier refait avec Blender ; lot 54, icônes et logos ; puis garage, usine et campus.

## Lot 51 — Tournées de présentation avant l'usine (0.58)

- À l'atelier, une tournée payante transforme l'argent en fans : note² × 2 000, 8 M€ de 1970, une par produit, 8 semaines entre deux départs. Aucun champ de sauvegarde nouveau : tout se lit dans le grand livre.
- La carte « Prochain lieu » montre trois jalons proches qui rapportent des fans, dont toujours la gamme de 5 produits tant qu'elle n'est pas atteinte.
- Attente médiane avant l'usine, une fois l'argent prêt (robots, 24 parties par profil) : de 1,8 et 1,5 an à 0,8 an avec des gammes ; de 3,1 et 2,5 ans à 2,0 et 1,2 ans sans.
- Moyenne 2020 sur 20 départs : 26,4 Md€ avec tournées, 29,4 sans.

## Lot 50 — Argent à court : alerte et redressement (0.57)

- Choix de l'utilisateur : une alerte puis un redressement, la partie continue toujours. Seuils dans `DISTRESS` (`src/content/business.ts`), lectures dans `src/game/distress.ts`, `restructure` dans le moteur, écrans dans `src/ui/game/CashAlert.tsx`. Sauvegarde inchangée (v21).
- Robots, 30 parties de 12 ans par profil. Pire caisse avec redressement : −6,1 M€ au hasard (−52 M€ avant) et −3,4 M€ en dépensant tout. En suivant l'alerte : −0,1 et −0,3 M€, aucun redressement. Profil sérieux : aucun redressement, alerte presque jamais. Profil moyen : un redressement en 30 parties.
- Robot de référence, 10 départs jusqu'en 2020 : résultats identiques au lot 47.
- Corrigé avant publication : un lieu racheté après un redressement aurait été gratuit, et le guide des premiers pas serait revenu.
- Suite possible : l'attente des 2,5 M de fans avant l'usine, 2,5 à 3 ans avec l'argent déjà en main.

## Lot 49 — Nettoyage technique (sans version, publié avec le lot suivant)

- `Office.tsx` (1 925 lignes) ne garde que la fenêtre et ses onglets. Chaque onglet a son fichier dans `src/ui/game/office/`, code déplacé tel quel : HTML des huit onglets identique avant et après, partie de 2011 et partie neuve.
- Lint strict : `npm run lint` échoue au premier avertissement et sur toute exception inutile. Quatre avertissements corrigés dans le code, neuf cas voulus commentés sur place, une règle désactivée pour les tests.
- Compte à rebours de mise à jour : en développement, l'action partait deux fois (mode strict de React). Une seule fois maintenant, avec un test.
- Suite possible : découper `engine.ts` et `game.css`.

## Lot 48 — Carrière, Entreprise et Journal plus courts (0.56)

- Même approche que le lot 45, avec `Fold` et `ShortList` (option `ordered` pour la liste numérotée du journal). Moteur et sauvegarde inchangés.
- Partie de robot de 2011 au téléphone, en écrans : Carrière 10,6 → 2,2, Entreprise 7 → 2,4, Journal 8 → 1,6. Partie neuve : Carrière 9,8 → 2,2, Entreprise 2,9 → 2,1.

## Lot 47 — Coût de développement selon l'époque (0.55)

- Choix de l'utilisateur : ×25 en 2015, plutôt que ×40 ou des frais généraux de 10 %. `DEV_COST` dans `src/content/hardware.ts`, `devCostAt` et `launchCost` dans le moteur. Sauvegarde inchangée (v21), le coût se calcule.
- Robot, 10 départs × 2 stratégies avec exclusivités : 31,1 et 15,9 Md€ en 2020 (50,1 et 19,0 avant), 0 anomalie, 2 parties sur 10 au-dessus de 40 Md€.
- À surveiller : l'écart entre les parties. La plus faible finit à 5,1 et 2,1 Md€, sans faillite.

## Fin de macOS (0.54, publié avec le lot 46)

- Choix de l'utilisateur : Windows, Linux et Web seulement. Retiré de la CI, de la release, de `latest.json` et de la mise à jour en un clic (`src-tauri/src/update.rs`, `src/update/`).
- Contexte : le 22 décembre 2026, GitHub a annulé 14 tentatives de jobs macOS faute de machines, ce qui bloquait les releases.
- Une release compte maintenant 11 fichiers et `latest.json` 4 plateformes.

## Lot 46 — Exclusivités de studios (0.54)

- Choix de l'utilisateur : un pari équilibré, dont le gain passe par les ventes. Contenu et valeurs dans `src/content/exclusives.ts`, calculs purs dans `src/game/exclusives.ts`, `signExclusive`, `passExclusive` et `advanceExclusives` dans le moteur, écran `src/ui/game/Exclusives.tsx`. Sauvegarde v21.
- Le prix exclut les achats des fans, que l'exclusivité n'augmente pas. Le compteur `gain` sert au bilan et n'entre pas dans la trésorerie.
- Robot, 20 parties (10 départs × 2 stratégies), 268 titres : 0,96 fois la mise au total, 1,43 pour un titre noté 8 ou plus, 0,39 sous 5. Trésorerie 2020 : +5 % et +10 %.
- **À traiter : la fin de partie est trop riche.** Avec 10 départs, la stratégie des gros produits donne 47,9 Md€ en 2020 sans ce lot, pour une cible de 40 au plus. Les 37,8 Md€ du lot 44 venaient de 5 départs seulement.

## Lot 45 — Onglets plus courts (0.53)

- Choix de l'utilisateur : raccourcir sur place, sans sous-onglets. `src/ui/game/Fold.tsx` : `Fold` (pli natif, état laissé au joueur) et `ShortList` (5 lignes puis tout). Moteur et sauvegarde inchangés.
- Partie de robot de 2011 (385 produits, 57 gammes) au téléphone, en écrans à défiler : Recherche 25,1 → 7,5, Statistiques 19,8 → 4,4, Marché 15,3 → 5,1. À 1280 px : 12 → 4,2, 9,6 → 3,1 et 11,8 → 3,9.
- Corrigé : la position de défilement passait d'un onglet à l'autre.
- Reste long : Carrière, environ 11 écrans au téléphone.

## Lot 44 — Plateformes et commissions (0.52)

- Choix de l'utilisateur : une commission à régler (10, 20 ou 30 %), une plateforme par famille. Valeurs dans `src/content/platforms.ts`, lectures pures dans `src/game/platforms.ts`, `setPlatformFee` et `advancePlatforms` dans le moteur, écran `src/ui/game/Platforms.tsx`. Écriture hebdomadaire `plateformes:<semaine>`. Sauvegarde v20 (`platforms`).
- La base de clients (ventes des 144 dernières semaines) se calcule, elle n'est pas sauvegardée. Pas de commissions rétroactives.
- Robot, 10 parties à 20 % : trésorerie 2020 de 37,8 et 19,5 Md€ (32,2 et 15,6 sans plateformes), commissions de 2019 entre 2,1 et 3,1 % du chiffre d'affaires pour les gros produits, 0 anomalie. À 10 % : 37,4 Md€ ; à 30 % : 33,1 Md€.
- À surveiller : un robot qui sort aussi un OS tous les 3 ans atteint 51,3 Md€ (41,0 sans plateformes), au-dessus de la cible de 40.
- Simplification assumée : Ordinateurs ouvre dès 1984, alors que le Mac App Store date du 6 janvier 2011.
- Suite possible : exclusivités et studios à financer.

## Lot 43 — Première partie guidée (0.51)

- Choix de l'utilisateur : carte « Premiers pas » + bouton éclairé, jusqu'au premier employé, étapes calculées depuis la partie (pas de changement de sauvegarde).
- 8 étapes (`src/content/guide.ts`) : calculatrice, composants, esthétique, sortie, contrat, recherche, atelier, premier employé. `src/game/guide.ts` (pur) : `guideDone`, `guideProgress` (étape en cours, attente de l'atelier via `moveLock`), `guidePulse`.
- Interface : `data-guide-now` sur `.g-root`, marques `data-guide` sur les boutons ; pulse en CSS, contour fixe si moins d'animations. « Guide masqué » gardé sur l'appareil (clé IndexedDB `guide-v1`), relance dans l'onglet Partie.
- Repères : apprendre en faisant, ne pas tout enseigner d'un coup (Apple, « Onboarding for Games » ; Smashing Magazine, « Rethinking Mobile Tutorials »).

## Lot 42 — Fin de l'équilibrage (0.50)

- Mesure de départ (10 parties de robot, avec bourse et succès) : trésorerie 2020 de 29,4 et 16,9 Md€ (dans la cible), campus 2006–2014, Perf sur les composants clés environ +24 %, entrée en bourse 1975–1979.
- Relever le seuil de la bourse ne donne pas de date stable : le chiffre d'affaires du robot stagne à l'usine (1 Md€ → entrée entre 1978 et 2003 ; 1,5 Md€ → 2003–2008 ; 2 Md€ → 2005–2011). Choix de l'utilisateur : bourse ouverte en 1980 (`BOURSE.year`), seuil inchangé.
- Choix de l'utilisateur : campus et Perf laissés tels quels (écarts dans le bruit du robot ; un campus à 6 Md€ arrive entre 1996 et 2008 mais fait dépasser 40 Md€ en 2020).
- Après : entrée en bourse en 1980 dans les 10 parties, trésorerie 2020 de 33,3 et 17,1 Md€, campus 2006–2012, 0 anomalie d'invariant.

## Lot 41 — Succès de carrière (0.49)

- Choix de l'utilisateur : succès gardés entre parties. `src/content/achievements.ts` (12 succès) et `src/game/achievements.ts` (conditions pures, `newAchievements`, `careerSummary`). La session les garde sous la clé IndexedDB `achievements-v1`, à part de la sauvegarde ; ils sont vérifiés après chaque action, chaque semaine et chaque import.
- Aucun effet sur l'économie ni sur le format de sauvegarde.

## Lot 40 — Introduction en bourse (0.49, publié avec le lot 41)

- Choix de l'utilisateur : « pression douce », jamais de fin de partie. `src/content/finance.ts` (BOURSE) ; `revenue12`, `capitalisation`, `goPublic`, `raiseCapital`, `buyBack`, bilan annuel au changement d'année ; écritures `bourse:*` (genre `investissement`). Sauvegarde v19 (`bourse`).
- Repère réel : Apple, 12 décembre 1980, 4,6 M d'actions à 22 $, environ 100 M$ levés.
- Robot (entrée dès que possible, levées dès que permises, rachat total quand il coûte moins d'un tiers de la trésorerie) : 30,6 et 17,1 Md€ en 2020 contre 33,7 et 19,0 sans bourse ; entrée en 1975–1976, rachat en 1981–1984 ; 0 anomalie d'invariant.
- Corrigé : la barre de progression (`.g-share-bar`) s'étalait en disque hors d'une grille.

## Lot 39 — Grands chantiers en 3D (0.47)

- `SceneOutside.sites` : une case fixe par chantier, sur deux rangées derrière les annexes (cases de 4,2), triées de l'arrière vers l'avant ; le cadrage et le terrain s'étendent pour les inclure.
- `siteBoxes` (pur, partagé par la 3D et le plan 2D) : en construction, dalle, structure en béton à hauteur × avancement, échafaudages, grue, panneau rouge en pause ; fini, une silhouette par chantier. Tout tient dans l'emprise. Les vitres et le cœur du laboratoire d'IA brillent en 3D.
- Choix de l'utilisateur : « bâtiment qui monte » plutôt que palissade. Pas de changement d'économie ni de sauvegarde.

## Lot 38 — Équilibrage d'ensemble (0.47, publié avec le lot 39)

- Cibles validées : campus entre 2000 et 2008 pour un bon joueur, trésorerie 2020 entre 10 et 40 Md€, Perf malin au plus +20 %. La cible « stratégies à 30 % l'une de l'autre » est abandonnée (choix de l'utilisateur) : les petits marchés (montre 8, baladeur 12, photo 6, VR 5 contre mobile 25) rapportent moins, c'est voulu.
- Méthode : 10 parties de robot par réglage (5 dates de départ × 2 stratégies). Régler seulement les chiffres ne suffisait pas : avec le seuil de 22 M de fans, le campus tombait entre 1988 et 2012 pour un même réglage. Nouvelle règle validée par l'utilisateur : campus dès 1995 (`LocationDef.year`), 5 M de fans, prix 6,5 Md€.
- Valeurs : `MARKET.boost` 1,38 → 1,2 ; campus 4,5 → 6,5 Md€ ; `TUNE` Éco coût 0,8 → 0,9, Perf Technique 1,25 → 1,15, bonus de note 0,15 → 0,05.
- Résultats (moyennes sur 5 parties) : tout Normal 33,7 Md€ (gros projets) et 19,0 Md€ (petits produits) en 2020, campus 2006–2012 ; avant 77,0 et 32,6 Md€, campus 1998–2008. Perf sur les composants clés : 45,4 et 23,3 Md€ (+30 % en moyenne, au-dessus de la cible de +20 % mais dans le bruit du robot, qui varie de 20 à 80 Md€ selon la date de départ) ; Perf + Éco : 17,7 et 16,3 Md€. 0 anomalie d'invariant.
- Reste hors cible : le campus arrive un peu tard (6 parties sur 10 entre 2000 et 2008, les autres en 2010–2012) ; un campus plus tôt fait aussitôt dépasser 60 Md€ en 2020.

## Lot 37 — Saison des fêtes et garantie (0.45)

- Ventes ×0,8 en janvier, ×1,3 en novembre, ×1,6 en décembre, divisées par la moyenne (12,7 / 12) : neutre sur l'année, novembre + décembre ≈ 22,8 %. Repère : ≈ 19 % du commerce de détail américain (NRF), 16,7 % si régulier (Statista).
- Garantie 1/2/3 ans à la sortie (`releaseProduct(…, warranty)`) : coût par unité +0/+2/+4 %, ventes +0/+3/+6 %, fans perdus en cas de scandale ×1/×1/×0,5. Dès 2002, plus de garantie d'un an (directive 1999/44/CE, remplacée par la 2019/771). Sauvegarde v18.
- Robot (gros projets) : 29,2 → 75,5 Md€ en 2020, dû à la saison (sans saison : 30,1 Md€). Sur 5 dates de départ : 3 fois plus haut, 1 fois égal, 1 fois plus bas ; l'écart suit la date du campus (1998 à 2012), très sensible chez le robot. La saison est neutre sur l'année, mais peut avancer le campus : à reprendre à l'équilibrage du lot 38.

## Lot 36 — Grands chantiers (0.44)

- 6 chantiers payés chaque semaine (`w<n>:chantier-<id>`, regroupés par l'archivage du lot 34), au plus 2 non terminés, pause automatique quand la trésorerie manque. Effets à la fin, branchés sur `bonus()` (jamais `sales`) ; la fonderie annule les pénuries. Sauvegarde v17 : la vérification recoupe les versements de chaque chantier avec le grand livre.
- Repères réels : première usine TSMC en Arizona annoncée à 12 Md$ (2020), plus de 65 Md$ pour trois usines ; Apple Park ≈ 5 Md$ (estimation non confirmée par Apple) ; campus de centres de données de 1 à 10 Md$.
- Robot (50 ans, chantier lancé dès que la trésorerie dépasse 2 fois son coût) : 0 anomalie. Stratégie « gros projets » : 16,8 → 29,2 Md€ en 2020 (campus atteint en 2012 au lieu de 2018) ; stratégie « petits produits » : 31,8 → 15,3 Md€. Les premiers réglages donnaient trop de fans (campus dès 2010, 43 Md€) : fondation ramenée à 300 000 fans par an et jalons d'héritage à 0,5, 2 et 10 millions de fans. L'effet sur la trésorerie dépend surtout de la date du campus, chaotique chez le robot ; l'équilibrage d'ensemble est prévu au lot 38.

## Lot 35 — Début de partie sans perte (0.44, publié avec le lot 36)

- Le temps reste arrêté tant que l'entreprise n'a lancé ni produit ni contrat (`firstProjectPending`). Raison affichée : « Lance un premier projet ». Un nouveau joueur ne perd plus 30 000 € par semaine pendant qu'il découvre l'écran.
- Lancement de la 3D (`compileAsync` de three.js) laissé de côté : l'extension `KHR_parallel_shader_compile` manque au navigateur de test et à Firefox, le gain n'est pas mesurable ici.

## Lot 34 — Correctifs de l'audit (0.42)

- Grand livre archivé au-delà de 96 semaines, à chaque changement d'année : une archive par produit (ventes, fabrication) et par type de charge ou de recette. Les contrats, salons, routes, jalons, rappels et frais de développement restent détaillés. Sauvegarde v16 (champ `ledgerCut`) ; la vérification compare chaque semaine récente une à une et les semaines archivées par somme.
- Sur une carrière de robot de 50 ans, le grand livre de 2020 passe de 26 175 lignes à 3 075, et la sauvegarde de 4,0 Mo à 1,7 Mo. La copie pour IndexedDB passe de 36 à 16 ms et la vérification complète de 75 à 6 ms (Node, une mesure). La trésorerie finale est identique au centime.
- Trésorerie de l'en-tête sans centimes (`hudEur`). Onglets au clavier (motif « Tabs » de l'APG du W3C). Message quand le marché est vide.
- Vérification du code avec oxlint 1.96.0 (`npm run lint`, aussi en CI) : typescript-eslint ne prend pas en charge TypeScript 7. Les règles du compilateur React restent en avertissement.
- Le blocage d'environ 500 ms au lancement de la 3D a été mesuré : c'est la compilation des shaders (WebGL logiciel du test), après l'affichage du plan 2D. Différer la 3D ne l'enlève pas ; piste : `compileAsync` de three.js.

## Lot 33 — Comparateur et bilans de vente (0.42)

- Le comparateur de Statistiques propose le prédécesseur ou un modèle proche. Les deux sélecteurs donnent accès à toutes les sorties, même lorsque le catalogue est filtré.
- Le graphique aligne les semaines à partir de la sortie de chaque produit. La phrase sous le graphique compare uniquement les premières semaines documentées des deux côtés. Le tableau conserve les totaux complets.
- Le même bilan s’ouvre au retrait. Les moyennes pondérées incluent les remises et les variations du coût de fabrication. Le bénéfice reprend les frais du grand livre, sans modifier la simulation ni le format de sauvegarde 15.

## Lot 32 — Performances du moteur et de la 3D (0.41)

- Les lignes d’historique des produits sont copiées directement. Les gammes sont regroupées avant le calcul des réputations et les jalons simples lisent uniquement les données nécessaires.
- Les postes de travail, les personnages et les fenêtres utilisent des maillages instanciés. Les variantes d’époque, les stations de recherche et les mouvements de chaque personne sont conservés. Le fondateur reste interactif.
- Le mode facultatif **3D allégée** limite la densité de rendu à 1 et désactive les ombres dynamiques. Il reste indépendant de la réduction des animations et de la vue 2D.
- Sur la même partie de 204 calculatrices, la médiane du calcul d’une semaine passe de 4,55 ms à 1,28 ms (Node 24, 31 essais, hors stockage). La vue d’ensemble du campus en pause passe de 1 298 à 456 appels de dessin par image (Chromium, WebGL logiciel, 1 366 × 800). Ces valeurs dépendent de la machine.
- Les trois simulations de carrière donnent les mêmes résultats qu’en 0.40.0. Pour refaire les mesures du moteur, exécuter `node scripts/simulate-careers.mjs --benchmark`.

## Lot 31 — Récupération, garage et pilotage des ventes (0.40)

- Les sauvegardes restent au format 15. Le jeu vérifie les historiques et le grand livre, suspend les écritures en cas de lecture refusée et propose une copie locale de secours.
- Le retrait sans vente et les modules d’OS gratuits ne bloquent plus la progression. Les prévisions de points, de recherche, de coût et de demande s’appuient sur les règles du moteur.
- Les statistiques chargent les historiques à la demande et paginent les retraits. Elles détaillent les revenus et comparent les successeurs à leurs prédécesseurs.
- Le garage affiche les trois projets du campus, deux cadrages rapprochés, un journal groupé et des commandes accessibles sur mobile. Les pavés 3D partagent leurs géométries et leurs matériaux.
- Trois carrières de 1970 à 2020 peuvent être rejouées avec `node scripts/simulate-careers.mjs`. Le parcours avec gammes et salons atteint le campus et 24 993 993 fans. Les seuils et le montant des redevances restent inchangés.

## Lot 30 — Plus de recherche matériel (fait, 0.39)

- 12 composants intermédiaires (`cpu6b`, `cpu7b`, `cpu9b`, `cpu11b`, `cpu11c`, `ram7b`, `ram9b`, `ram11b`, `st6b`, `io4b`, `io6b`, `sc6b`), dates vérifiées (Wikipedia, Tom's Hardware, WikiChip, AnandTech, Apple, Toshiba).
- 10 technologies « Matériel » : effets `slotTech` (Technique +10 à +15 % d'un emplacement) et `slotCost` (coût par unité −10 à −15 %), dates vérifiées (Computer History Museum, Library of Congress, UEFI/Microsoft, JEDEC, NEEA, PC Perspective, Intel).
- `phasePoints` et `unitCostOf` reçoivent les bonus par emplacement ; le prix de vente ne change pas.
- Robot tout en Normal : 16,8 / 31,8 Md€ (lot 29 : 17,5 / 35,1 Md€), écart dû aux points dépensés dans les nouvelles recherches.

## Lot 29 — Tout à l'échelle ×100 (fait, 0.38)

- `SCALE = 100` : volumes (`market`, `rivals`), argent fixe (départ, loyers, salaires, lieux, développement, modules d'OS, campagnes, salons, contrats, routes, investissements, `SUB.min`, jalons) et fans (seuils, récompenses, `FANS_PER_SCORE2`, `letdownFans`, référence du bonus 600 000). Prix et coûts par unité, recherche, notes inchangés. Seuils des cartons de la scène ×100.
- Sauvegarde v15 : migration ×100 (grand livre, trésorerie, fans, historique des ventes, fans gagnés, unités des fans, salaires, contrats, filiales).
- Vérification : avec `SCALE = 1`, un produit isolé redonne exactement les chiffres de la 0.37 ; à ×100, ses ventes de base sont exactement ×100. Les 40 tests de montants ajustés l'ont été exactement ×100.
- Robot (tout en Normal, AFTER=1, ROUTES=1), trésorerie 2020 : 17,5 Md€ en grands projets (0.37 ×100 : 28,4 Md€ ; campus 2018 contre 2016), 35,1 Md€ en petits produits (0.37 ×100 : 37,9 Md€ ; campus 2012). L'écart vient des arrondis de l'ancienne échelle sur les tout petits volumes du début (ventes aux fans arrondies à l'unité), qui ne jouent plus, et de la sensibilité du robot à l'année du campus.

## Lot 28 — Bouton Maison retiré, Carrière lisible (fait, 0.37)

- Le bouton « Recentrer la vue » de la scène 3D est retiré.
- Carrière : titre du jalon sur sa ligne, barre et chiffre en dessous ; `shortNum` / `shortEur` abrègent au-delà du million (« 1,85 M€ », « 2,5 Md »).

## Lot 27 — Réglage Éco / Normal / Perf (fait, 0.36)

- `Product.tune` remplace `effort` (sauvegarde v14, migration : ≥3 crans → Perf, ≤1 → Éco). `TUNE = { eco: { tech 0,8, coût 0,8 }, perf: { tech 1,25, coût 1,3 }, review 0,15, maxPerf 2 }`.
- Le prix de vente se calcule sur le coût en Normal : Perf réduit la marge, Éco l'augmente. Sans ça, le surcoût du Perf passait dans le prix et le Perf ne coûtait rien.
- Perf limité à 2 emplacements : sans plafond, tout en Perf gagnait un point de note sur presque chaque produit (bénéfice ×1,5 à ×2,2 sur un produit isolé).
- Emplacements clés par clientèle (`keySlots`) ; Perf +0,15 de note par clé, Éco −0,15 ; commentaire du premier testeur.
- Produit isolé (1985–2012, 4 cas) : pousser les 2 clés gagne un point dans 2 cas sur 4 (bénéfice ×2), Éco rapporte parfois +10 % sans perdre de note, tout Éco fait perdre un point dans 3 cas sur 4.
- Robot (AFTER=1, ROUTES=1), trésorerie 2020 : tout Normal = 0.35 exactement (284,2 / 379,3 M€). Perf sur les 2 clés : 1,74 / 1,17 Md€ (campus 1992). Perf sur les clés et Éco ailleurs : 1,89 / 1,37 Md€ (campus 1988). Un point de note de plus fait arriver le campus bien plus tôt et l'économie s'emballe : bien régler rapporte beaucoup.
- Écran : réglage en `radiogroup` sur la ligne du titre, effet affiché, composants bloqués par une autre recherche masqués.

## Lot 26 — Fans et ventes (fait, 0.35)

- Une part des fans achète chaque produit pendant ses 4 premières semaines : `fans × 0,0015 × (note/10)² × taille du public × demande du prix × remise`, réparti 40/30/20/10 %. Ces unités sont suivies (`fanUnits`, sauvegarde v13) et affichées au bilan et dans la fiche.
- Bonus des fans : ×3 à 6 000 fans comme avant, puis `+0,25 × log10(1 + fans/6000)` sans plafond.
- Fans gagnés : 0,15 par unité hors fans et par point de note au-dessus de 5 (0,5 avant).
- Rééquilibrage : campus à 220 000 fans (250 000 avant), `MARKET.boost` 1,38 (1,45 avant).
- Robot (AFTER=1, ROUTES=1), trésorerie 2020 : 284,2 M€ en grands projets d'abord (réf. 301,6 M€, −6 %, campus 2016), 379,3 M€ en petits produits d'abord (réf. 307,6 M€, +23 %, campus 2010), sans faillite. Unités vendues 401 000 / 414 000 (réf. 387 000 / 432 000). Fans 2020 : 287 000 / 330 000 (réf. 595 000 / 670 000). Le robot reste très sensible à l'année du campus : de petits réglages déplacent le campus de 2002 à 2018.

## Lot 25 — Nouveau produit en onglets (fait, 0.34)

- Un onglet par catégorie avec le nombre de produits disponibles, cartes compactes, verrouillés résumés en une ligne « Bientôt : … ».
- La forme « Portable » de la console de salon est cachée (doublon de la console portable), toujours reconnue par les sauvegardes.

## Lot 24 — Usine séparée et véhicules (fait, 0.33)

- À l'usine et au campus, la fabrication est dans un bâtiment séparé, derrière à droite des bureaux : réception, chaîne, banc de test, emballage, quai et camion. Le garage et l'atelier ne changent pas.
- Devant l'usine, les routes d'export se voient : semi-remorque, conteneurs, avion-cargo. Le kiosque des boutiques s'y trouve aussi.
- Modèle : `factory` (bâtiment dans le monde), flux en coordonnées locales, `outside.vehicles`. Le cadrage couvre toute la scène.

## Lot 23 — Nouvelles recherches (fait, 0.32)

- 15 améliorations dans 4 familles :
  - **Logistique** : entretien des routes −25 %, bateau 3 semaines plus tôt, +3 points par route ouverte.
  - **Études de marché** (une par public) : révèlent les affinités, ventes +5 % pour ce public.
  - **Technologies par catégorie** : notes Ordinateurs, Jeu et Image +0,3 ; ventes Calcul +10 % ; fabrication Mobile −10 %.
  - **Brevets** (Ordinateurs, Jeu, Mobile) : 1 500 € par unité vendue par les concurrents de la catégorie, filiales exclues.
- Équilibrage simulé (robot, 50 ans, routes ouvertes), trésorerie 2020 : 282,9 M€ en grands projets d'abord (−12 %), 283,2 M€ en petits produits d'abord (+44 %), sans faillite.

## Lot 22 — Logistique et export (fait, 0.31, publié avec la 0.32)

- Trois routes d'export (onglet Entreprise) qui s'additionnent :
  - camion : +10 %, dès l'usine ;
  - bateau : +15 % dès la 6e semaine de vente, usine et 50 000 fans ;
  - fret aérien : +12 %, campus.
- Mise en place payée une fois, entretien chaque semaine. On peut fermer une route ; la rouvrir repaie la mise en place.
- Sauvegarde v12 (`routes`).

Équilibrage simulé (robot, 50 ans, routes ouvertes dès 5 fois leur prix), trésorerie 2020 :

| Réglage | Grands projets d'abord | Petits produits d'abord |
| --- | --- | --- |
| 0.30 (référence) | 275,0 M€ | 266,1 M€ |
| Valeurs de départ (+15/+25/+20 %) | 528,2 M€ (+92 %) | 377,5 M€ |
| Retenu (+10/+15/+12 %) | 323,3 M€ (+17 %) | 195,9 M€ (−29 %) |

Avec de petits produits, ouvrir toutes les routes ne paie pas : c'est un vrai choix pour le joueur.

# Feuille de route

Depuis le recentrage, IdleDataLab porte uniquement sur la conception de hardware : architecture, composants, esthétique, sortie et ventes. Les anciens modes (carrière idle 3D, « Ton hébergeur ») sont retirés. Chaque version passe par une PR, la CI, puis une release automatique.

Règles communes :

- Le moteur reste pur et déterministe : une semaine n'est traitée qu'une fois, chaque écriture du grand livre a un identifiant unique, le hasard vient d'une graine fixe.
- Rien n'avance quand le jeu est fermé.
- Les valeurs d'équilibrage vont dans `src/content/hardware.ts`.
- Une sauvegarde d'une version précédente du jeu hardware doit toujours se charger, grâce à une migration testée.

## Lot 1 — Le garage (fait)

- Boucle complète : architecture (PC, Serveur, OS) et clientèle, conception, composants et effort, prototype, esthétique avec aperçu, finitions, quatre testeurs, prix, ventes en barres vertes et rouges, fans, part de marché, rapport de fin de vie.
- Temps continu avec pause et vitesses ×1, ×2, ×4 ; arrêt à chaque décision.
- Composants débloqués chaque année ; Serveur et OS débloqués par les fans.
- Mise à jour et installation automatiques (application Linux) ou rechargement automatique (web), après sauvegarde et compte à rebours.

## Lot 2 — Atelier, usine et employés (fait)

- Lieux achetables selon l'argent et les fans : atelier (50 000 €, 1 000 fans), usine (300 000 €, 10 000 fans) ; annonce unique quand un lieu est à portée.
- Recrutement de 3 candidats (Technique, Design, salaire), 4 postes à l'atelier, 8 à l'usine ; licenciement.
- Usine : 2 produits en parallèle, fabrication −20 %, grands projets Console et Supercalculateur.
- Une pièce isométrique par lieu (chaîne de montage à l'usine), employés visibles avec leurs bulles.
- Sauvegarde v2, migration automatique des parties du lot 1.

Équilibrage simulé (bot qui joue parfaitement) : atelier vers la semaine 89, usine vers l'an 4. Un joueur réel ira moins vite.

Limite du lot 2 (après 7 ans, les notes baissaient faute de progression de l'équipe) : traitée par le lot 3.

## Lot 3 — Recherche (fait)

- Points de recherche : bulles R violettes pendant le développement (plus en conception) et chercheurs, rôle à part dès l'atelier, qui produisent chaque semaine.
- Onglet Recherche du bureau : composants (nouveaux chaque année jusqu'à l'an 6), architectures (après les fans), améliorations d'entreprise, formation des employés.
- Recherche d'un composant directement depuis la fenêtre Composants.
- Sauvegarde v3, migration des parties du lot 2 (ce qui était déjà débloqué reste acquis).

Équilibrage simulé sur 10 ans (bot qui achète les composants, recrute un chercheur pour 4 postes et forme les ingénieurs) : notes moyennes de 5 la première année, 8 à 9 en usine ; Console vers l'an 8, Supercalculateur vers l'an 10. Le même bot sans recherche s'effondre (notes sous 3 dès l'an 3) : la recherche est indispensable.

Limite connue : une Console très bien notée relève les attentes pour tous les produits (le record), donc un serveur sorti juste après plafonne vers 6. C'est voulu, mais à surveiller.

## Lot 4 — Chronologie depuis 1970 et animations (fait)

- Début en 1970 avec une calculatrice ; l'horloge affiche l'année.
- Huit architectures, chacune à sa date : Calculatrice et Serveur (1970), Console (1972), OS (1974), Micro-ordinateur (1975), Supercalculateur (1976), Portable (1981), Smartphone (2007).
- Composants historiques aux noms parodiques de 1970 à 2020 ; coût de fabrication croissant avec la Technique.
- Attentes du marché : meilleurs composants sortis, taille des équipes de l'époque, meilleur produit. Les projets plus longs sont jugés à leur taille.
- Seuils de fans relevés : atelier 2 000, usine 25 000.
- Animations : hochements de tête et clignements, montage du prototype, confettis et « +N fans » à la sortie, pièces des ventes, bandeau de nouvelle année, écrans à phosphore vert avant 1984. Toutes coupées avec « réduire les animations ».
- Sauvegarde v4 : une partie du lot 3 est replacée dans la chronologie pour que ses composants recherchés soient déjà sortis.

Équilibrage simulé sur 50 ans (bot qui recherche les composants, recrute et forme) : atelier vers 1973, usine vers 1983, notes de 8 à 9 jusqu'en 2020 (Smartphone vers 8). Le même bot sans recherche passe de 9,5 en 1978 à 5,6 en 1986.

## Lot 5 — Contrats, marketing et salons (fait)

- Contrats de développement : 3 offres par trimestre, clients parodiques datés, durée estimée avec l'équipe, paiement à la livraison, pénalité de 30 % si raté ou abandonné. Un contrat occupe un emplacement de projet.
- Marketing : campagnes datées (presse 1970, télé 1980, web 1995, réseaux sociaux 2007), jauge de hype par produit, effet sur les 6 premières semaines de ventes, déception si note < 6 avec hype ≥ 40.
- Salons parodiques datés : CEX, COMDIX (1979-2003), E4 (1995-2021), annoncés 4 semaines avant ; stand petit, moyen ou grand selon le lieu.
- Sauvegarde v5, migration des parties du lot 4.

Équilibrage simulé (bot avec recherche, 30 ans) :
- marketing : 45,2 M€ en 2000 contre 43,0 M€ sans (+17 000 fans) ;
- salons : 41,9 M€ (−1,1 M€) mais +55 000 fans ;
- garage 1970-1973 : contrats seuls 44 400 € et 90 fans, produits seuls 41 100 € et 3 700 fans. Les contrats dépannent la trésorerie mais ne font pas progresser ;
- usine 2000-2004 : contrats seuls −33 700 €, produits +12,4 M€. Les contrats ne remplacent pas les produits.

## Lot 6 — Concurrents et gammes (fait, 0.15)

- Concurrents nommés et datés : 10 entreprises parodiques qui sortent des produits notés, annoncés 4 semaines avant. Un produit concurrent prend des ventes sur la même architecture (plancher : la moitié des ventes).
- Gammes à réputation : moyenne pondérée des 3 derniers produits sortis ; ventes ±5 % par point autour de 6 (0,8 à 1,2), hype de départ dès 7 (jusqu'à 15).
- Onglet Marché (parts entre marques, annonces, dernières sorties, gammes), choix de la gamme à la création.
- Sauvegarde v6, migration des parties du lot 5.

Équilibrage simulé (bot avec recherche, 30 ans) :
- sans gamme : 36,2 M€ en 2000 contre 43,0 M€ en 0.14 (−16 %), ventes moyennes ×0,93 face aux concurrents, jamais sous ×0,50 ;
- avec gammes (même gamme par architecture) : 48,9 M€ (+35 % par rapport à sans gamme) et +36 000 fans.

## Lot 21 — Marché vivant (fait, 0.30)

- Catégories (`CATEGORIES`), courbe de vie par marché (`life`, `marketCurve`), part de l'année (`marketShareAt`) et tendance (`marketTrend`), taille du public (`audienceSize`), hype ×2 sur 1,5 fois plus de semaines.
- Pics sourcés :
  - micro-ordinateur 2011 ([Statista](https://www.statista.com/chart/amp/5241/global-pc-shipments-since-2008)) ;
  - smartphone 2016 ([Statista](https://www.statista.com/chart/amp/12798/global-smartphone-shipments)) ;
  - appareil photo 2010 ([Imaging Resource](https://imaging-resource.com/NEWS/1297728975.html)) ;
  - baladeur 2008 ([Statista](https://www.statista.com/statistics/276307/global-apple-ipod-sales-since-fiscal-year-2006)) ;
  - tablette 2014, premier recul ([IDC](https://businesswire.com/news/home/20150202005241/en/Worldwide-Tablet-Shipments-Experience-First-Year-Over-Year-Decline-in-the-Fourth-Quarter-While-Full-Year-Shipments-Show-Modest-Growth-According-to-IDC)).

Équilibrage simulé (robot, 50 ans), trésorerie 2020 :

| Réglage | Grands projets d'abord | Petits produits d'abord |
| --- | --- | --- |
| 0.29 (référence) | 251,9 M€ | — |
| Lot 21 brut (public ×1,25, départ 0,4/0,7) | 24,4 M€ | 26,4 M€ |
| Public 0,4 à 1, départ 0,85, ventes ×1,3 (courbe inactive, voir le correctif) | 226,3 M€ (−10 %) | 223,5 M€ |
| Retenu, courbe corrigée (année du calendrier) : ventes ×1,45 | 275,0 M€ (+9 %) | 266,1 M€ (+6 %) |

Aucune faillite. Correctif relevé par la relecture Codex de la PR #46 : les ventes passaient l'année de jeu (1, 2, 3…) à la courbe au lieu de l'année du calendrier. La courbe restait donc à sa valeur de départ.

## Lot 20 — Campus et extérieur (fait, 0.29)

- `sceneOf` gagne `outside` (terrain, voitures, drapeaux, bâtiments, kiosque, bras robotisés) et `view` (bornes de cadrage). 3D (`parts/Outside.tsx`, `Rig` cadré sur `view`) et 2D (`Garage.tsx`) lisent le même modèle.
- Les bâtiments sont tous derrière les murs, du côté opposé à la caméra. Devant, il n'y a que des objets bas.
- Vérifié au navigateur : usine 1995 (2 filiales, 4 investissements), campus 2015 (4 filiales, 7 investissements) et atelier 1985, en 3D et en 2D à 1280 px, en 3D à 375 px ; aucune erreur.

## Lot 19 — Scène intérieure (fait, 0.28)

- Modèle de scène (`sceneOf`) enrichi :
  - `station` par bureau (bureau, soudure, dessin, labo) ;
  - `screens` (vert avant 1984, couleur jusqu'en 2003, plat dès 2004, l'année où les écrans plats dépassent les cathodiques dans les ventes mondiales, d'après DisplaySearch : [Tom's Hardware](https://www.tomshardware.com/news/desktop-lcds-outsold-crts-quarter,447.html)) ;
  - `props` (téléphone, affiche par décennie, plantes, eau) ;
  - `flow` (réception, test, emballage, quai, camion, cartons selon les ventes).
- 3D détaillée et 2D en blocs simples lisent le même modèle. Le carton qui part ne s'anime que pendant le rendu continu, et jamais si l'on réduit les animations.
- Vérifié au navigateur : garage, atelier, usine et campus en 1978, 1995 et 2015, en 3D et en 2D, à 1280 et 375 px ; aucune erreur.

## Lot 18 — Six nouveaux produits (fait, 0.27)

- Console portable, appareil photo numérique, baladeur numérique, tablette, montre connectée, casque VR. Chacun a ses emplacements, son catalogue de styles, ses dessins, son prototype, son icône et des concurrents parodiques.
- Dates réelles :
  - Game Boy, 21 avril 1989 au Japon ([Wikipedia](https://www.wikipedia.org/wiki/Game_Boy)) ;
  - Casio QV-10, premier appareil grand public à écran LCD, vendu en 1995 ([PetaPixel](https://petapixel.com/2012/09/05/casio-qv-10-the-first-digital-camera-that-offered-an-lcd-screen-and-live-view)) ;
  - iPod, 23 octobre 2001 ([Apple](https://www.apple.com/newsroom/2001/10/23Apple-Presents-iPod/)) ;
  - iPad, 3 avril 2010 ([Apple](https://www.apple.com/newsroom/2010/04/05Apple-Sells-Over-300-000-iPads-First-Day)) ;
  - Pebble, Kickstarter 2013 ([TidBITS](https://tidbits.com/2015/02/24/pebble-time-announced-before-apple-watch/)) ;
  - Oculus Rift, 28 mars 2016 ([TechCrunch](https://techcrunch.com/2016/01/06/oculus-rift-headset-priced-at-599-for-consumers-ships-in-march/)).

Équilibrage simulé (robot, 50 ans, rachats au campus) :

| Stratégie | Trésorerie 2020 | Sorties des nouveaux produits (note moyenne) |
| --- | --- | --- |
| 0.26, sans nouveaux produits | 231,2 M€ | — |
| Grands projets d'abord | 251,9 M€ (+9 %) | console portable 34 (8,0), tablette 58 (7,7), casque VR 16 (9,8) |
| Petits produits d'abord | 197,8 M€ (−14 %) | appareil photo 171 (7,9), baladeur 130 (6,9), montre 47 (7,1) |

Aucune faillite (creux de 18,7 M€ en 2004). Les petits produits rapportent moins que les grands projets, mais ils sont accessibles plus tôt.

## Lot 17 — UI compacte (fait, 0.26)

- Bandeau fixe en haut de la conception (Composants, Modules, Esthétique) : jauges Technique et Design (acquis, prévu par la phase avec l'équipe, trait « visé » = formule de la note), compteur d'effort et coût.
- Carrière compacte : prochain jalon dans l'en-tête des jalons, pastilles pour les jalons atteints, lignes d'une hauteur pour les jalons en cours, investissements raccourcis.
- Vérifié au navigateur : à 1280×800 la section Jalons tient sans défiler (19 jalons sur 27) ; à 375 px, pas de débordement et le bandeau reste visible.
- Prochains lots : 18 nouveaux produits, 19 scène détaillée (flux de l'usine, postes par métier, décor d'époque, campus et extérieur).

## Lot 16 — Campus et filiales (fait, 0.25)

- Campus après l'usine : 45 M€, 250 000 fans, 60 000 €/sem, 16 postes, 3 projets en parallèle, fabrication ×0,7. Scène 2D et 3D.
- Rachat de concurrents actifs dès l'usine : prix max(20 M€, 8 ans de revenu), 30 % de leur marge reversée chaque semaine (60 000 € par unité), fin de leur pression sur tes ventes, ventes comptées dans ta part. Sauvegarde v11.

Équilibrage simulé (robot, 50 ans, rachats une fois au campus), trésorerie :

| Mesure | 0.24 | 0.25 |
| --- | --- | --- |
| Arrivée au campus | — | 2002 |
| Trésorerie 2010 | 86,4 M€ | 33,7 M€ (déménagement et rachats) |
| Trésorerie 2020 | 150,3 M€ | 243,4 M€ (+62 %) |
| Filiales en 2020 | — | 7 (rachetées de 2008 à 2015) |
| Revenu des filiales | — | 14 à 18 M€ par an après 2015 |

La trésorerie 2020 dépasse la cible de +50 % : avec un loyer plus haut, les filiales ne se remboursaient plus en 10 ans. Choix validé : des filiales rentables (8 à 10 ans) plutôt qu'une fin de partie plus serrée.

## Lot 15 — Scène 3D low-poly (fait, 0.24)

- Scène du bureau en react-three-fiber (three.js) : meubles et personnages construits en code, lumières et ombres, caméra isométrique orientable (±45°, zoom ×0,8 à ×1,6 ; bouton Recentrer retiré au lot 28).
- Un modèle de scène commun (`src/ui/game/scene/sceneModel.ts`), testé, alimente la 2D et la 3D : la 2D reste identique au pixel près et sert de secours (option Partie, pas de WebGL, contexte perdu).
- Chargement différé : code principal +0,8 % ; la 3D pèse 950 Ko (248 Ko compressés), chargés à part.

## Lot 14 — Plus de technologies de recherche (fait, 0.23)

- 19 technologies d'entreprise datées (1976-2019, 400 à 4 200 points) et une recherche fondamentale rachetable sans fin (dès 1980, développement +1 % par niveau, coût ×1,15 par niveau).
- Pas de changement de format de sauvegarde : les niveaux sont des entrées `fond:N` de la liste des recherches.

Équilibrage simulé (robot qui achète toute recherche disponible, sans formation, 50 ans), avant puis après :

| Mesure | 0.22 | 0.23 |
| --- | --- | --- |
| Points en stock en 2020 | 31 543 | 1 929 |
| Notes moyennes 2010-2020 | 5,4 | 6,4 |
| Trésorerie 2000 | 37,7 M€ | 53,9 M€ (+43 %) |
| Trésorerie 2010 | 54,3 M€ | 86,4 M€ (+59 %) |

La trésorerie monte plus que la cible de ±25 % : de meilleures notes font vendre plus, même sans la recherche fondamentale (+31 % et +40 %).

## Lot 13 — Windows et macOS (fait, 0.22 ; macOS retiré en 0.54)

- Installeur Windows (NSIS, pour l'utilisateur courant) et `.dmg` macOS universel, construits par la release sur des machines GitHub Windows et macOS, et à chaque PR par la CI.
- Pas de signature payante : Windows non signé, macOS signé ad hoc. Les notes de release expliquent le premier lancement.
- Mise à jour en un clic étendue (`windows-x86_64`, `darwin-aarch64`, `darwin-x86_64` dans `latest.json`), vérifiée par minisign. Sous Windows, l'installeur est lancé au redémarrage, après la sauvegarde, car il ferme le jeu.

## Lot 12 — Événements du marché (fait, 0.21)

- Calendrier historique sourcé : micro-informatique (1977, PC ×1,25), krach du jeu vidéo (1983, consoles ×0,5 pendant 2 ans), pénurie de mémoire (1988, +100 %), processeur rappelé (1994, nouvelle), bulle Internet (2001) et crise (2009) (tous les marchés ×0,9), inondations en Thaïlande (2011, stockage +100 %).
- Petits aléas tirés une fois par an (60 %, jamais la première année ni une année historique) : boom ×1,2, ralentissement ×0,85, mini-pénurie +40 %.
- Les pénuries touchent le coût de fabrication de chaque unité vendue, produits déjà en vente compris, selon la part du composant ; plancher du marché ×0,4, plafond des surcoûts +150 %.
- Défauts selon la note (10 %, 5 %, 2 %), découverts 4 à 10 semaines après la sortie : « Rappeler » (moitié du coût de fabrication des unités vendues) ou « Ignorer » (scandale une fois sur deux : fans −15 %, ventes ×0,5).
- Onglet Marché « Conjoncture », étiquette « Pénurie » dans la fenêtre Composants, fenêtre de rappel ; sauvegarde v10.

Équilibrage simulé (même bot, 40 ans, il rappelle toujours) :
- sans investissement : 48,4 M€ en 2000 contre 53,0 M€ en 0.20 (−9 %), 98,8 M€ en 2010 contre 103,8 M€ (−5 %) ;
- avec les investissements productifs : 52,6 M€ en 2000 contre 58,9 M€ (−11 %), 119,0 M€ en 2010 contre 124,9 M€ (−5 %).
- Le krach de 1983 pèse le plus (1984 : 2,8 M€ contre 4,9 M€).

## Lot 11 — Générations de produits (fait, 0.20)

- Bouton « Successeur » sur un produit sorti : fenêtre préremplie (architecture, clientèle, gamme, nom numéroté), composants, effort et esthétique repris s'ils sont toujours valables.
- Soldes −20 % puis −40 % (demande ×1,35 et ×1,8, coût de fabrication inchangé) et retrait manuel avec confirmation.
- Cannibalisation dans la gamme : ventes ×0,6 quand un successeur au moins aussi bien noté est en vente ; nouvelle à sa sortie.
- Sauvegarde v9 (solde, prédécesseur), migration des parties 0.19.

Équilibrage simulé (même bot, 40 ans, une gamme par architecture, sans solder ni retirer) :
- sans investissement : 53,0 M€ en 2000 contre 55,3 M€ en 0.19 (−4 %), 103,8 M€ en 2010 (−5 %) ;
- avec les investissements productifs : 58,9 M€ en 2000 contre 59,6 M€ (−1 %).

## Lot 10 — Garage dessiné (fait, 0.19)

- Le prototype de l'établi est construit en volumes selon le produit et sa forme, à sa couleur et avec sa finition ; il reste en carton avant le choix de l'esthétique.
- Les affiches du mur sont élargies et montrent le dessin Esthétique du produit au-dessus de sa note.
- Aucune règle touchée : équilibrage et sauvegarde inchangés.

## Lot 9 — Vitrine : esthétique propre à chaque produit (fait, 0.18)

- Chaque produit matériel a ses formes, finitions et détails datés (dates sourcées dans la conception du lot 9) et son dessin d'aperçu. Les options qui portent les goûts des clientèles existent partout dès la sortie du produit, sous un nom adapté.
- Les options génériques de la 0.17 restent reconnues (cachées) : aucune perte pour une partie en cours, sauvegarde toujours v8.
- Corrections d'interface : onglets du Bureau sans défilement (grille de 4 sur téléphone), en-tête sur une ligne, noms d'architecture et prix non coupés, journal homogène, texte des goûts corrigé.

Équilibrage simulé (même bot, 40 ans) : 55,3 M€ en 2000 sans investissement, comme la 0.17 (options de base inchangées).

## Lot 8 — Atelier : composants, esthétique, arbre de recherche, nom (fait, 0.17)

- Emplacements par architecture : stockage, graphique, son, alimentation, batterie, écran, connectique (dates sourcées dans la conception du lot 8). La Technique est ramenée à 3 emplacements, l'effort vaut 2 crans par emplacement.
- Esthétique datée (formes, finitions, 10 couleurs) et axe « Détail » noté, préféré par chaque clientèle.
- Arbre de recherche par famille, filtrable ; chaque composant demande le précédent de sa famille.
- Nom d'entreprise modifiable, icônes redessinées, couleurs par famille.
- Sauvegarde v8.

Équilibrage simulé (même bot que le lot 7, 40 ans) :
- sans investissement : 55,3 M€ en 2000 (+3 % par rapport au lot 7), 109,8 M€ en 2010 ;
- avec les investissements productifs : 59,6 M€ en 2000, 129,9 M€ en 2010 ;
- une première version des nouvelles familles (coûts plus élevés) menait à 74,7 M€ en 2000 (+40 %) : leurs coûts ont été divisés par trois environ.

## Lot 7 — Carrière : jalons et investissements (fait, 0.16)

- Pas de fin de partie. 27 jalons de carrière avec une petite récompense (fans ou argent), annoncés par une nouvelle non bloquante.
- 7 investissements de prestige : prix d'achat + entretien de 0,1 % du prix par semaine, bonus permanent (développement, recherche, notes, ventes, fabrication, fans). Arrêt possible, sans remboursement.
- Onglet Carrière : prochain jalon, progression, investissements.
- Sauvegarde v7. Une partie du lot 6 marque ses jalons déjà atteints, sans récompense.

Équilibrage simulé (bot avec recherche et gammes, 40 ans) :
- sans investissement : 53,5 M€ en 2000, 106,0 M€ en 2010 ;
- avec les 5 investissements productifs (achetés en 1980-1982) : 59,4 M€ en 2000 (+11 %), 128,1 M€ en 2010 (+21 %) ;
- avec tous, prestige compris (siège 1983, musée 1990) : 44,4 M€ en 2000, 107,1 M€ en 2010. Siège et musée ne rapportent que des fans : l'effet des fans sur les ventes plafonne à 6 000 fans ;
- 19 à 21 jalons atteints en 2000 ; « trois notes de 10 » vers 1995-1999 ; ni 75 % d'une architecture ni un million de fans en 40 ans ;
- récompenses en argent : 210 000 € au total, 0,4 % de la trésorerie de 2000.

