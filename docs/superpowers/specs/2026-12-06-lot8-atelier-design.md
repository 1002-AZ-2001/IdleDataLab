# Lot 8 « Atelier » : composants, esthétique, arbre de recherche, nom d'entreprise, icônes et couleurs

Date : 2026-12-06 · Version visée : 0.17.0 · Sauvegarde : v7 → v8

## Intention

Le joueur trouve la conception trop pauvre : trois emplacements (processeur, mémoire, carte mère) pour toutes les
architectures, 3 formes × 3 finitions × 5 couleurs figées sur 50 ans, une recherche en liste plate, des icônes
peu lisibles et une interface très sobre. Il veut :

1. de nouveaux composants qui suivent l'histoire (stockage : bande, disquette, disque dur, SSD… ; carte graphique ;
   son ; alimentation / batterie ; écran / connectique) ;
2. plus de choix esthétiques, **qui comptent pour la note** ;
3. une recherche rangée par matériel, avec une icône par composant, sous forme d'**arbre à vrais prérequis** ;
4. pouvoir **nommer son entreprise** (modifiable à tout moment, gratuit) ;
5. de meilleures icônes et un peu plus de couleur.

Tout dans **un seul lot** (choix du joueur). L'explication des mises à jour automatiques vient après le lot, en
conversation (pas de code).

## Objectifs, non-objectifs, anti-objectifs

- Objectifs : chaque architecture a une identité matérielle ; l'esthétique évolue avec les époques ; la recherche
  se lit comme un arbre par famille ; le joueur voit son nom partout où « Toi » apparaissait.
- Non-objectifs : pas de nouvelle architecture, pas de nouveau public, pas de refonte des OS (leurs 3 modules
  restent), pas de bibliothèque d'icônes externe.
- Anti-objectifs (échec même si « ça marche ») :
  - une sauvegarde v7 qui ne se charge plus, ou un produit déjà sorti dont la note / le coût change ;
  - une partie notablement plus facile ou plus dure : le robot d'équilibrage sur 40 ans doit rester à ±15 % des
    chiffres du lot 7 (53,5 M€ en 2000 sans investissement) ;
  - une fenêtre Composants illisible sur mobile, ou un défilement horizontal de page ;
  - des couleurs qui cassent le contraste (texte < 4,5:1) ou le thème sombre.

## Approches considérées (emplacements)

- **A. Emplacements par architecture — retenue.** Chaque architecture a sa liste ; les crans d'effort suivent le
  nombre d'emplacements. Réaliste, fenêtre raisonnable, un tableau à équilibrer.
- B. Les 8 emplacements partout : simple mais absurde (calculatrice avec carte son) et fenêtre trop longue.
- C. 4 emplacements fixes + options à cocher : léger, mais une option sans coût d'effort se coche toujours.

## 1. Composants

### Emplacements par architecture

Les trois emplacements actuels restent **en tête et dans le même ordre** pour toutes les architectures matérielles
(les produits enregistrent leurs pièces par position : `Product.parts[i]` ↔ `slotsOf(arch)[i]`).

| Architecture | Emplacements (dans l'ordre) | Nb |
| --- | --- | --- |
| Calculatrice | processeur, mémoire, carte mère, écran, batterie | 5 |
| Serveur | processeur, mémoire, carte mère, stockage, alimentation, connectique | 6 |
| Console | processeur, mémoire, carte mère, graphique, son, stockage | 6 |
| Micro-ordinateur | processeur, mémoire, carte mère, stockage, graphique, son | 6 |
| Supercalculateur | processeur, mémoire, carte mère, stockage, alimentation | 5 |
| Portable | processeur, mémoire, carte mère, stockage, écran, batterie | 6 |
| Smartphone | processeur, mémoire, carte mère, stockage, écran, batterie | 6 |
| OS | noyau, pilotes, interface (inchangé) | 3 |

`slotsOf(arch)` devient une table `ARCH_SLOTS: Record<ArchId, SlotId[]>`. « Écran / connectique » est séparé en deux
emplacements (écran pour les appareils qui en embarquent un, connectique pour les machines de bureau/serveur) et
« alimentation / batterie » aussi (alimentation fixe, batterie mobile).

### Familles nouvelles (noms parodiques, dates sourcées)

Les dates marquées † sont sourcées ci-dessous ; les autres sont à confirmer avec une source pendant le plan
(règle du joueur : toute date affichée est vérifiée). Composants de 1970 (début) offerts, comme aujourd'hui.

- **Stockage** (icône disque) : bande magnétique 1970 · disquette 8 pouces 1971† · disquette 5¼ 1976† ·
  disque dur 5 Mo 1980 (ST-506)† · disquette 3½ (date à trancher entre 1980† et 1982) · CD-ROM 1985† ·
  disque dur 1 Go ~1995 · disque dur 80 Go ~2002 · SSD 32 Go 2007† · SSD rapide ~2013 · SSD 1 To ~2020.
- **Graphique** : sortie texte 1970 · graphismes couleur ~1977 · carte VGA ~1987 · accélérateur 3D 1996† ·
  « GPU » transformations et éclairage 1999† · shaders programmables ~2001 · GPU de calcul ~2006 ·
  tracé de rayons ~2018.
- **Son** : bip haut-parleur 1970 · puce synthé 3 voix 1982† (type SID) · carte FM 1987† (type AdLib) ·
  carte son numérique 1989† (type Sound Blaster) · son 16 bits ~1992 · son 3D ~1998 · audio HD ~2004 ·
  audio spatial ~2016.
- **Alimentation** : linéaire 1970 · à découpage ~1977 · ATX ~1995 · haut rendement ~2004 · titane ~2012.
- **Batterie** : piles 1970 · NiCd 1970 · NiMH 1989† · lithium-ion 1991† · lithium-polymère ~1997 ·
  charge rapide ~2013 · anode silicium-carbone ~2023 (retirée si aucune source fiable).
- **Écran** : afficheur LED 1970 · LCD monochrome ~1973 · LCD couleur passif 1989† · TFT couleur 1991† ·
  rétroéclairé LED ~2008 · tactile multipoint 2007 · OLED ~2010 · haute fréquence ~2019.
- **Connectique** : port série RS-232 1970† (standard des années 1960) · port parallèle ~1981 · SCSI ~1986 ·
  USB 1996† · Ethernet gigabit ~1999 · USB 3 ~2008 · USB-C ~2014 (à sourcer).

Coûts : nouvelles fabriques `hw(base, t0)` avec des bases plus basses que processeur/mémoire, à régler par le robot.

### Points et équilibrage

- Crans d'effort : `EFFORT.total` devient `2 × nombre d'emplacements` (6 pour 3, 10 pour 5, 12 pour 6) ;
  `EFFORT.max` (4 par emplacement) et les multiplicateurs ne changent pas.
- Technique : `phasePoints` normalise par `3 / parts.length` pour que l'ajout d'emplacements ne gonfle pas la note.
  `eraTech` reste calculé sur les trois emplacements historiques. Un ancien produit (3 pièces) garde exactement
  sa Technique (facteur 1).
- Coût unitaire : somme de toutes les pièces ; les bases des nouvelles familles sont réglées pour que le coût
  moyen d'un produit n'augmente pas de plus de ~25 %. Critère final = robot à ±15 % du lot 7.
- La calculatrice et le supercalculateur (5 emplacements) ne sont ni avantagés ni pénalisés grâce à la normalisation.

## 2. Esthétique (compte pour la note)

- Options **datées** : `StyleOption.year?` ; une option n'apparaît qu'à partir de son année.
- Nouvelles formes (matériel) : tout-en-un (~1977), ultra-fin (~2008), mini (~1990) — en plus de tour/compact/rack.
- Nouvelles finitions : bois (1970, rétro), translucide (~1998), carbone (~2005), verre (~2012).
- Couleurs : passent de 5 à 10 (beige ~1977, vert, orange, violet, jaune).
- **Nouvel axe « Détail »** : aucun, bandes, gravure du logo, éclairage LED (~2010) — points de Design + coût.
- OS : formes/finitions équivalentes (thèmes et boîtes), même mécanique.
- Goûts du public : chaque public gagne un détail préféré ; `style = 0,85 + 0,15 × (accords / axes)` pour garder le
  même maximum (1,0) avec 4 axes au lieu de 3. Un ancien produit sans détail est noté sur 3 axes (inchangé).
- Aperçu SVG (`g-preview`) : dessine la nouvelle forme, la finition (texture/reflet) et le détail.

## 3. Arbre de recherche

- Vrais prérequis : chaque composant non offert demande le composant précédent **de sa famille** (ordre de la liste).
  Les architectures et améliorations gardent leurs règles actuelles (`requires` des améliorations).
- Message de blocage : « Il faut d'abord : <composant>. »
- Anciennes sauvegardes : un composant déjà recherché le reste, même si son prérequis ne l'est pas.
- Affichage (onglet Recherche) : une section par famille (Architectures, Processeur, Mémoire, Carte mère, Stockage,
  Graphique, Son, Alimentation, Batterie, Écran, Connectique, Améliorations), chacune avec son icône et sa couleur ;
  dans chaque section, une chaîne verticale de nœuds reliés (fait / disponible / bloqué / sort en AAAA). Filtres par
  famille en haut (puces). Sur mobile : sections repliables, pas de défilement horizontal.

## 4. Nom de l'entreprise

- `GameState.companyName: string` (1 à 30 caractères après `trim`, pas de retour à la ligne).
- Saisi à la création de la partie (valeur par défaut proposée) ; renommable à tout moment, gratuitement, en
  touchant le nom dans l'en-tête (petite fenêtre avec champ libellé).
- Affiché : en-tête, parts de marché (à la place de « Toi »), tests de presse et nouvelles où « tu » sort un produit.
- Migration v7 → v8 : nom par défaut « Mon entreprise ».

## 5. Icônes et couleurs

- Icônes redessinées dans `Icon.tsx` (même grille 24 × 24, trait 1,75, coins arrondis cohérents), et nouvelles :
  processeur (puce à pattes ; aujourd'hui le processeur utilise l'icône carte graphique), mémoire (barrette),
  carte mère, stockage, graphique, son, alimentation, batterie (existe), écran, connectique, prérequis (lien).
- Couleurs : une teinte par famille (jetons CSS `--fam-*`, variantes claire et sombre), utilisée en pastille
  derrière l'icône dans Recherche, la fenêtre Composants et les onglets. Le texte garde ses couleurs actuelles ;
  la couleur sert d'accent (règle 60-30-10), jamais seule porteuse de sens.

## Sauvegarde v8

- Migration v7 → v8 : `companyName = 'Mon entreprise'` ; rien d'autre à réécrire (les produits gardent 3 pièces).
- Validation : `parts.length` = nombre d'emplacements de l'architecture **ou** 3 (ancien produit matériel) ;
  `effort` de même longueur ; `style.detail` connu ou absent ; `companyName` chaîne 1–30.

## Laissé au constructeur

- Valeurs de Technique / coût des nouvelles pièces et des options esthétiques (réglées par le robot).
- Dessin exact des icônes et teintes des familles (contraste vérifié).
- Disposition fine de l'arbre ; libellés parodiques des composants.

## Résultat (après construction)

- Dates sourcées en plus pendant le lot : EGA 1984 et VGA 1987, ATX 1995, Ethernet gigabit 1999, USB 3.0 2008, USB-C 2014. Ajouts : « Carte EGO » 1984 et « Format AT » 1984 (AT non sourcé) pour éviter des trous de Technique ; disquette 3½ et batterie silicium-carbone retirées.
- Les autres années (~) restent des repères d'époque approximatifs, non sourcés un à un.
- Technique des nouvelles familles alignée sur la moyenne des trois emplacements historiques à chaque époque (≈ 26 en 1970).
- Coûts des nouvelles familles divisés par trois environ après le premier passage du robot (74,7 M€ en 2000, +40 %) : 55,3 M€ en 2000 (+3 %), dans la marge de ±15 %.
- Pas de thème sombre dans le jeu : jetons `--fam-*` en clair seulement.

## Sources des dates

- Stockage : [Computer History Museum — Memory & Storage](https://www.computerhistory.org/timeline/memory-storage/),
  [CDW — Computer Storage and Memory Timeline](https://www.cdw.com/content/cdw/en/articles/datacenter/timeline-of-computer-storage-and-memory.html),
  [IBM — Rise and fall of the floppy disk](https://www.ibm.com/think/topics/floppy-disk-history),
  [Fortune — Dell ships laptops with flash drives (2007)](https://fortune.com/2007/09/10/dell-starts-shipping-laptops-with-flash-drives/),
  [Wikipedia — Solid-state drive](https://en.wikipedia.org/wiki/Solid-state_drive).
- Graphique : [TechSpot — History of the GPU](https://www.techspot.com/article/650-history-of-the-gpu),
  [PC Gamer — From Voodoo to GeForce](https://www.pcgamer.com/from-voodoo-to-geforce-the-awesome-history-of-3d-graphics/4).
- Son : [IEEE Spectrum — MOS 6581 SID](https://spectrum.ieee.org/chip-hall-of-fame-mos-technology-6581),
  [Wikipedia — Ad Lib, Inc.](https://en.wikipedia.org/wiki/Ad_Lib,_Inc.),
  [Wikipedia — Sound Blaster](https://en.wikipedia.org/wiki/Sound_Blaster).
- Batterie : [batterydesign.net — Sony 1991](https://www.batterydesign.net/sony-lithium-ion-batteries-worlds-first-commercialized-lib-1991/),
  [Wikipedia — History of the lithium-ion battery](https://en.wikipedia.org/wiki/History_of_the_lithium-ion_battery).
- Écran : [DOS Days — Laptop displays](https://dosdays.co.uk/topics/laptop_displays.php),
  [IPSJ Computer Museum — NEC PC-9801NC](https://museum.ipsj.or.jp/en/computer/personal/0040.html).
- Graphique (suite) : [Wikipedia — Enhanced Graphics Adapter](https://en.wikipedia.org/wiki/Enhanced_Graphics_Adapter),
  [Wikipedia — Video Graphics Array](https://en.wikipedia.org/wiki/Video_Graphics_Array).
- Alimentation : [Wikipedia — ATX](https://en.wikipedia.org/wiki/ATX).
- Connectique (suite) : [Wikipedia — USB-C](https://en.wikipedia.org/wiki/USB-C), [Wikipedia — USB 3.0](https://en.wikipedia.org/wiki/USB_3.0),
  [Wikipedia — Gigabit Ethernet](https://en.wikipedia.org/wiki/Gigabit_Ethernet).
- Connectique : [TechTarget — History of USB](https://www.techtarget.com/whatis/feature/The-history-of-USB-What-you-need-to-know),
  [Wikipedia — USB](https://en.wikipedia.org/wiki/USB).
