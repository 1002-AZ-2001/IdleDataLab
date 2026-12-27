# IdleDataLab

Jeu de gestion en solo et en français : pars d'un garage, conçois du hardware de 1970 à nos jours (calculatrices, serveurs, micro-ordinateurs, consoles, smartphones…), sors-le et vends-le. Il se joue dans le navigateur, s'installe sur Linux et Windows, et s'auto-héberge facilement.

## Comment jouer

Tu démarres seul dans un garage en 1970, avec 1,5 M€. Le loyer et ton salaire coûtent 30 000 € par semaine. Depuis la version 0.38, tout le jeu est à une échelle réaliste : tes produits se vendent par milliers ou par centaines de milliers d'unités, et les dépenses suivent. Le jeu s'ouvre directement sur le garage.

**Premiers pas** : une carte en haut à gauche guide la première partie en 8 étapes, de la calculatrice au premier employé. Chaque étape se coche quand tu l'as faite, et le bouton à utiliser s'éclaire (contour fixe si ton système demande moins d'animations). Le ✕ la masque sur cet appareil ; « Afficher le guide » (onglet Partie) la ramène.

**La scène** : le garage, puis l'atelier, l'usine et le campus, s'affichent en 3D. Les lieux, les étages, les machines, les postes de travail, les personnages et les véhicules sont modelés avec Blender (voir `tools/blender`) et respectent la même échelle. Fais glisser la souris ou le doigt pour tourner la pièce (jusqu'à 45° de chaque côté), et utilise la molette ou le pincement pour zoomer vers l'endroit visé. Le clic droit, ou deux doigts, déplace la vue sur la carte. **Recadrer** (garage et atelier) ou les boutons de vue (usine et campus) remettent tout en place ; **Carte** montre aussi le port et l'aéroport. Clique sur le bureau, l'établi ou le mur des produits, ou atteins-les au clavier (Tab, puis Entrée). Si la 3D s'arrête, le jeu la relance tout seul ; s'il n'y arrive pas, un panneau propose de la relancer et ta partie continue. Sur un appareil peu puissant, active **3D allégée** dans **Partie**. Une enseigne porte le nom et le logo de ton entreprise ; clique sur le nom en haut de l'écran pour les changer (8 formes, 8 couleurs, gratuit). Chaque employé a son poste : établi électronique pour les ingénieurs plutôt Technique, table à dessin pour ceux plutôt Design, paillasse de labo pour les chercheurs. Le décor suit l'époque : écrans verts, puis cathodiques couleur, puis plats dès 2004, et téléphone, affiche et plantes changent aussi. À l'usine et au campus, la fabrication a sa propre halle, à droite des bureaux, au bout d'un passage dallé. Elle se lit de gauche à droite : réception des composants, chaîne, banc de test, emballage, puis quai. Chaque route d'export ouverte se voit : un semi-remorque dans la cour, un port avec péniche, portique et conteneurs, un aéroport avec un avion-cargo. Un camion à ton logo attend au quai quand tes produits se vendent, et le nombre de cartons suit les ventes de la semaine. Autour de la pièce, l'extérieur grandit avec l'entreprise : une rue, une voiture par membre de l'équipe sur le parking, un drapeau avec le logo de chaque filiale dans la cour. Devant le garage et l'atelier, la rue vit : passants et voitures, un client pendant un contrat, puis une fourgonnette à ton logo et des curieux quand un produit se vend. À l'usine et au campus, s'y ajoutent des visiteurs et des employés en pause dans le passage ; un camion à ton logo passe pendant les ventes, et une semi-remorque si la route d'export par camion est ouverte. Les bureaux sont au rez-de-chaussée d'un bâtiment qui gagne un étage par spécialité, au premier achat ou au premier chantier : **Recherche** (laboratoire R&D, bureau d'études, centre de design, et salle de réunion au campus), **Public** (musée, siège, boutique, et cafétéria au campus), **Technologie** (fonderie de puces, centre de données, laboratoire d'IA, satellites) et **Prestige** (fondation, campus monumental). Un grand chantier se construit sous tes yeux : sol nu et grue, puis murs et échafaudage dès un tiers du budget, puis la pièce meublée ; en pause, il montre un panneau rouge. Chaque pièce a ses occupants, et leur nombre suit la partie : visiteurs du musée selon tes fans, clients de la boutique selon tes ventes, bureaux de recherche pleins quand un produit est en développement. Ce sont des figurants, sans effet sur le jeu. Les flèches à droite de la scène montent et descendent d'un étage ; un achat ou un chantier lancé ouvre tout seul l'étage de sa pièce. La halle commence simplement, avec une chaîne courte et deux postes manuels, puis dix achats de production et de logistique y ajoutent chacun un élément : chaîne longue, cabine de mesure, machine de pose, rayonnages, petit train, portique de lecture, cellule de test, bras robots, robots mobiles, et conteneurs dans la cour.

**Le son** : six sons courts signalent une sortie, une décision à prendre, une recherche, un succès, les ventes et le manque d'argent. Chaque lieu a son ambiance discrète. Le bouton haut-parleur, en bas de l'écran, coupe tout ; l'onglet **Partie** règle les deux volumes. Le son commence au premier clic et rien d'important ne passe seulement par lui.

À l’usine et au campus, choisis **Ensemble**, **Bâtiment** ou **Usine** pour recadrer la scène. L’établi du campus accueille jusqu’à trois prototypes. Les lignes de projet indiquent la progression et la prochaine décision. Le **Journal** regroupe les nouvelles du marché, les annonces des concurrents et les jalons. Les décisions qui demandent ton intervention continuent d’arrêter le temps.

Chaque produit suit les mêmes étapes :

1. **Nouveau produit** : choisis une architecture dans l'onglet de sa catégorie (Calculatrice au départ ; les autres arrivent avec la chronologie, voir plus bas), une clientèle (Bureau, Joueurs, Créateurs, Entreprises) et un nom. L'affinité entre l'architecture et la clientèle (« +++ » à « − ») reste un « ? » tant que tu n'as rien sorti pour ce couple.
2. **Conception** (2 semaines) : des bulles bleues (Technique) et orange (Design) sortent de l'écran du fondateur.
3. **Composants** : un composant par emplacement, et un réglage pour chacun : **Éco** (Technique −20 %, coût par unité −10 %), **Normal** ou **Perf** (Technique +15 %, coût par unité +30 %). L'équipe ne peut pousser en Perf que 2 emplacements par produit. Le prix de vente ne change pas : Perf réduit la marge, Éco l'augmente. Chaque clientèle tient à 2 emplacements, marqués d'une étoile (les Joueurs : graphique et son ; les Entreprises : processeur et connectique ; les Créateurs : écran et stockage ; le Bureau : carte mère et stockage, quand l'architecture les a) : Perf y ajoute 0,05 à la note, Éco en retire autant, et le premier testeur le remarque. Pour un OS, le réglage change le coût des modules. Toutes les machines ont un processeur, une mémoire et une carte mère ; chaque architecture ajoute les siens (voir le tableau ci-dessous). Pour un OS : noyau, pilotes, interface. De meilleurs composants sortent au fil des ans ; il faut les rechercher. En haut de la fenêtre, deux jauges restent visibles quand tu fais défiler : Technique et Design, avec les points déjà gagnés, ce que la phase va ajouter (équipe comprise) et un trait pour ce que les testeurs attendent de ce public. La fenêtre Esthétique a les mêmes jauges.
4. **Prototype** (3 semaines).
5. **Esthétique** : forme, finition, couleur et détail, propres à chaque produit et dessinés dans l'aperçu (une calculatrice de poche, scientifique ou graphique ; un micro-ordinateur en kit, à clavier intégré ou en tour ; une borne d'arcade ; une baie de serveurs ; un portable à clapet ; un smartphone pliable…). De nouvelles options apparaissent selon l'époque. Les goûts de la clientèle comptent dans la note ; ils s'affichent une fois que tu as sorti un produit pour elle.
6. **Finitions** (2 semaines).
7. **Sortie** : quatre testeurs notent le produit sur 10, tu choisis le prix (bas, juste, premium) et la garantie (1 à 3 ans ; au moins 2 dès 2002), puis les ventes montent et redescendent pendant 20 semaines, en barres vertes (recettes) et rouges (fabrication). Les fêtes de novembre et décembre font vendre davantage, janvier moins. Le bilan de fin de vente détaille les résultats et permet de les comparer à un autre lancement.

| Architecture | Emplacements en plus de processeur, mémoire, carte mère |
| --- | --- |
| Calculatrice | écran, batterie |
| Serveur | stockage, alimentation, connectique |
| Console | graphique, son, stockage |
| Micro-ordinateur | stockage, graphique, son |
| Supercalculateur | stockage, alimentation |
| Portable, Smartphone | stockage, écran, batterie |

Le nom de ton entreprise (« Mon entreprise » au départ) se change à tout moment en touchant le nom en haut à gauche ou depuis l'onglet Partie.

La note dépend de la qualité (Technique + Design face à ce que le marché attend cette année-là), de l'équilibre Technique/Design voulu par la clientèle, du style et de l'affinité. Les attentes suivent les meilleurs composants déjà sortis, la taille des équipes de l'époque et ton meilleur produit : sans recherche, les notes baissent vite. Les fans augmentent les ventes (×3 à 6 000 fans, puis un peu plus à chaque palier, sans plafond) et débloquent de nouvelles architectures. À chaque sortie, une partie de tes fans achète le produit pendant les 4 premières semaines : davantage si la note est haute, si le public visé est grand ou si le prix est bas. Ces acheteurs fidèles ne comptent pas comme nouveaux fans ; un produit noté au-dessus de 5 gagne environ 0,15 fan par unité vendue et par point de note au-dessus de 5. Le rapport « Terminé ! » et la fiche du produit indiquent combien d'unités tes fans ont achetées.

**Le coût de développement** suit l'époque : inchangé jusqu'en 1985, il monte ensuite chaque année jusqu'à 25 fois le prix d'origine en 2015 (micro-ordinateur : 0,3 M€ en 1985, 1,5 M€ en 2000, 7,5 M€ en 2015), puis se stabilise. « Nouveau produit » affiche le prix de l'année.

**Le temps** avance seul : une semaine toutes les 4 secondes à ×1, plus vite à ×2 et ×4. Il attend ton premier projet (produit ou contrat), puis s’arrête à chaque décision, quand une fenêtre est ouverte, quand l'onglet est masqué ou quand tu appuies sur pause (touche Espace). Rien n'avance quand le jeu est fermé. Entrée ouvre l'action principale.

**L'entreprise** (icône immeuble, en haut) : quand tu as assez de fans et d'argent, le jeu t'annonce un nouveau lieu, et tu déménages quand tu veux.

| Lieu | Prix | Fans requis | Loyer | Postes | Ce que ça change |
| --- | --- | --- | --- | --- | --- |
| Garage | — | — | 30 000 €/sem | 0 | Le fondateur, seul. |
| Atelier | 5 M€ | 200 000 | 80 000 €/sem | 4 | Recrutement d'une équipe. |
| Usine | 30 M€ | 2 500 000 | 300 000 €/sem | 8 | 2 produits en parallèle, fabrication −20 %, Console et Supercalculateur. |
| Campus | 6,5 Md€, dès 1995 | 5 000 000 | 6 M€/sem | 16 | 3 produits en parallèle, fabrication robotisée −30 %. |

Tant qu'il te manque des fans, l'onglet Entreprise montre trois jalons proches qui en rapportent. À l'atelier, tu peux aussi payer une **tournée de présentation** : ton produit en vente le mieux noté (6 au moins) gagne note² × 2 000 fans, une seule fois par produit, avec 8 semaines entre deux départs. Elle coûte 8 M€ de 1970, un prix qui suit l'époque.

Trois candidats sont proposés à chaque fois, avec leurs points de Technique et de Design et leur salaire (5 000 € par point et par semaine, plus 2 semaines de salaire de frais de recrutement). Chaque semaine de développement, l'équipe ajoute ses points aux produits en cours : plus de Technique au prototype, plus de Design aux finitions. On peut licencier à tout moment. Les employés travaillent à leur bureau dans la pièce, avec leurs propres bulles.

**Argent à court.** Un bandeau prévient quand la caisse couvre moins de 8 semaines de charges et que la partie perd de l'argent. Au-delà de 12 semaines de dette, ou en faillite, un redressement efface la dette : retour au garage, sans équipe, investissements ni routes, avec un quart de fans en moins.

Les grands projets de l'usine (Console, Supercalculateur, Smartphone) prennent 1,5 fois plus de temps et coûtent plus cher, mais visent de gros marchés ou des machines très chères.

**La recherche** (icône fiole, en haut, ou le compteur violet de l'horloge) : chaque semaine de développement rapporte des points de recherche, en bulles R violettes (4 points en conception, 2 au prototype et aux finitions). Les chercheurs, recrutés dès l'atelier, en produisent chaque semaine, même sans produit en cours (0,5 point par point de Recherche). Ils occupent un poste comme les ingénieurs.

| Ce que la recherche débloque | Coût |
| --- | --- |
| Composants : ceux de 1970 sont offerts ; les suivants sortent à leur date et se recherchent dans l'ordre de leur famille (aussi depuis la fenêtre Composants). L'onglet Recherche les range en arbre, une branche par famille. | Technique du composant × 0,6 |
| Architectures, une fois leur année et les fans atteints (voir la chronologie). | 25 à 250 |
| Améliorations : Communauté (fans +25 %), Service après-vente (ventes +10 %), Outils de conception (développement +15 %), Chaîne optimisée (fabrication −10 %), puis Simulation numérique (+15 %) et Campagnes ciblées (ventes +15 %). | 40 à 200 |
| Technologies d'entreprise datées, de 1976 à 2023 (21) : contrôle qualité, montage en surface, juste-à-temps, puces maison, vente en ligne, réseaux sociaux, conception assistée par IA, réparabilité, IA générative… Chacune apparaît à son année et donne un bonus (notes, ventes, fans, fabrication, développement ou recherche). | 400 à 5 200 |
| Recherche fondamentale, dès 1980 : rachetable sans fin, chaque niveau donne développement +1 %. Elle absorbe les points de fin de partie. | 600, puis +15 % par niveau |
| Formation : +2 points sur une stat d'un employé ; son salaire suit. | 20, puis +10 par formation |

**La logistique** (onglet Entreprise) : ouvre des routes d'export pour vendre plus. Les bonus s'additionnent :
- camion vers les pays voisins : +10 %, dès l'usine ;
- bateau vers les autres continents : +15 % à partir de la 6e semaine de vente, avec 5 millions de fans ;
- fret aérien : +12 %, au campus.

Chaque route se paie une fois, puis chaque semaine. Fermée, elle ne coûte plus rien, mais la rouvrir coûte de nouveau sa mise en place.

**Les nouvelles recherches** (onglet Recherche) :
- **Logistique** : des routes moins chères, le bateau plus tôt, un bonus pour chaque route.
- **Études de marché** : elles révèlent les goûts d'un public et lui vendent 5 % de plus.
- **Technologies par catégorie** : de meilleures notes pour les Ordinateurs, le Jeu et l'Image, plus de ventes en Calcul, une fabrication Mobile moins chère, puis encore de meilleures notes en Mobile avec sept ans de mises à jour (2023).
- **Brevets** : les concurrents te versent 1 500 € par produit vendu dans la catégorie.
- **Matériel** (12 technologies, de 1988 à 2019) : RAID (stockage), mémoire cache intégrée, multicœur (processeur), MP3 (son), ACPI (batterie), DDR (mémoire), calcul sur GPU (graphique), verre renforcé (écran) donnent +10 à +15 % de Technique à un type de composant ; la gravure EUV ajoute +10 % aux processeurs ; alimentations 80 PLUS (−15 %), transistors 3D et chiplets (processeur, −10 % chacun) baissent son coût par unité, sans changer le prix de vente.

**Composants intermédiaires** : 80286 (1982), 486 à cache intégré (1989), Athlon 64 (2003), Sandy Bridge (2011) et Skylake (2015) pour les processeurs ; 16 Mo, 1 Go et 16 Go de mémoire ; lecteur DVD (1996) ; Wi-Fi (1999) et Thunderbolt (2011) ; écran haute densité (2010). Chacun se recherche après le précédent de son emplacement.

**Le marché vivant** : les produits sont rangés en 5 catégories (Calcul et pro, Ordinateurs, Jeu, Mobile, Image et son). Chaque marché monte, atteint un pic puis peut décliner : la fenêtre « Nouveau produit » affiche la part du marché cette année avec une flèche ↗, → ou ↘, et l'onglet Marché la détaille par catégorie. Les pics suivent l'histoire : micro-ordinateur en 2011, smartphone en 2016, appareil photo en 2010, baladeur en 2008, tablette vers 2014. Chaque public a une taille selon le produit (de très petit à grand) : viser un grand public vend plus. La hype pèse deux fois plus sur les premières semaines et dure plus longtemps.

**La chronologie** : la partie commence en 1970 et l'horloge affiche l'année. Chaque architecture apparaît à sa date, puis se recherche une fois les fans atteints. Un bandeau annonce chaque nouvelle année.

| Architecture | Apparaît en | Fans requis | Recherche | Lieu |
| --- | --- | --- | --- | --- |
| Calculatrice | 1970 | — | offerte | garage |
| Serveur | 1970 | 40 000 | 25 | garage |
| Console | 1972 | 1 000 000 | 150 | usine |
| OS | 1974 | 150 000 | 50 | garage |
| Micro-ordinateur | 1975 | — | offerte | garage |
| Supercalculateur | 1976 | 1 000 000 | 200 | usine |
| Portable | 1981 | 300 000 | 80 | garage |
| Imprimante | 1984 | 200 000 | 90 | atelier |
| Smartphone | 2007 | 2 000 000 | 250 | usine |
| Console portable | 1989 | 800 000 | 120 | usine |
| Appareil photo numérique | 1995 | 500 000 | 90 | atelier |
| Baladeur numérique | 2001 | 1 000 000 | 100 | atelier |
| Tablette | 2010 | 2 500 000 | 200 | usine |
| Montre connectée | 2013 | 3 000 000 | 150 | atelier |
| Casque de réalité virtuelle | 2016 | 6 000 000 | 300 | campus |
| Écouteurs sans fil | 2016 | 3 000 000 | 150 | atelier |

Les **écouteurs sans fil** se vendent mieux si tu vends aussi des smartphones : un million de smartphones vendus en trois ans donne 15 % de ventes en plus, et jamais plus de 30 %. La fenêtre de sortie affiche ce bonus.

L'**imprimante** rapporte deux fois : à la vente, puis pendant 4 ans avec son encre. Tu choisis le prix de l'encre à la sortie, une fois pour toutes. Bon marché (×0,55) : 15 % de ventes en plus et 10 % de clients perdus par an. Normal : 20 % de clients perdus par an. Cher (×2) : 20 % de ventes en moins et 35 % de clients perdus par an. Retirer un modèle n'arrête pas son encre. Les imprimantes se vendent aussi mieux si tu vends des micro-ordinateurs ou des portables : 100 000 ordinateurs vendus en trois ans donnent 15 % de ventes en plus, et jamais plus de 30 %.

Les composants suivent les grandes étapes réelles, sous des noms parodiques : logique TTL et mémoire à tores en 1970, Intol 4004 en 1971, Intol 8080 en 1974, Zylog Z80 en 1976, Motorala 68000 en 1979, MS-DOZ en 1981, fenêtres et souris en 1984, Lunix en 1991, Intol Pentiom en 1993… la Pomme M1 en 2020, la Pomme M5 en 2025.

**Après 2026, le progrès ne s'arrête pas** : dès 2029, puis tous les trois ans, chaque famille reçoit une génération au nom neutre (« Processeur 2029 », « Écran 2032 »…), sans fin. La Technique monte à chaque fois de 20 % de celle du dernier composant réel, et les attentes des clients montent avec elle.

Les composants deviennent plus chers à fabriquer à mesure qu'ils progressent.

**Les contrats** (bureau, onglet Contrats) : chaque trimestre, trois clients commandent des points de Technique et de Design à livrer avant une date (banque, faculté, ministère et agence spatiale dès 1970, puis borne d'arcade, automobile, télécoms, web, applis mobiles et stockage). Le jeu estime la durée avec ton équipe. Un contrat prend la place d'un produit (un projet à la fois au garage et à l'atelier, deux à l'usine), rapporte son paiement, quelques fans et des points de recherche à la livraison. Raté ou abandonné, il coûte 30 % du paiement. Les grands contrats demandent l'atelier.

**Le marketing** (icône mégaphone sur le produit en développement) : chaque campagne remplit la jauge de hype du produit, une fois par produit.

| Campagne | Dès | Hype |
| --- | --- | --- |
| Presse spécialisée | 1970 | +10 |
| Publicité télé | 1980 | +25 |
| Bannières web | 1995 | +20 |
| Réseaux sociaux | 2007 | +30 |

La hype augmente la demande pendant les neuf premières semaines. À 100 de hype, la demande est triplée à la sortie. La courbe de Marketing indique le bonus de chaque semaine. Un produit attendu (hype 40 ou plus) mais noté sous 6 déçoit : il fait perdre 1 000 fans par point de hype.

**Les salons** sont annoncés 4 semaines avant : CEX chaque janvier, COMDIX chaque novembre de 1979 à 2003, E4 chaque juin de 1995 à 2021. Un stand (petit au garage, moyen à l'atelier, grand à l'usine) donne de la hype aux produits en cours et des fans.

**Les concurrents** (bureau, onglet Marché) : des entreprises parodiques datées sortent leurs propres produits notés sur les mêmes architectures que toi. Par exemple, IBN et Texas Instrumentos dès 1970, Atarix (1972-1996), Microdur (1975), Pomme (1976), Compac (1982-2002), Nintendou (1983), Hache-Pé et Epsonne (1984), Sonix (1994), Samsong (2009), Xiaomiam (2018), Nvidion (2020) et Valvo (2022). Chaque sortie est annoncée 4 semaines avant, note cachée. En vente, un produit concurrent prend une part de tes ventes sur la même architecture, plus fort s'il est mieux noté que le tien, mais jamais plus de la moitié. L'onglet Marché montre les parts entre marques, les sorties annoncées et les dernières sorties. Dès l'usine, tu peux racheter un concurrent encore en activité (au moins 20 M€, environ 8 ans de son revenu) : il devient ta filiale, ne prend plus tes ventes avec ses nouveaux produits et te reverse 30 % de sa marge chaque semaine, tant qu'il existe. Ses ventes comptent dans ta part de marché ; la liste des filiales est dans Statistiques.

**Les gammes** : à la création d'un produit, choisis une nouvelle gamme ou une gamme existante de la même architecture (le nom « Atlas 2 » est proposé). La réputation d'une gamme est la moyenne pondérée des notes de ses 3 derniers produits sortis (poids 3, 2, 1). Elle change les ventes de 5 % par point au-dessus ou au-dessous de 6 (entre −20 % et +20 %). À partir de 7, elle donne aussi de la hype de départ (jusqu'à +15). Un produit mal noté abîme la gamme.

**Les générations** (bureau, onglet Statistiques) : chaque produit sorti a un bouton « Créer un successeur » qui prépare sa suite (même gamme, nom numéroté, composants et esthétique repris). Un produit en vente peut être soldé (−20 %, puis −40 % : plus de ventes, moins de marge) ou retiré du catalogue. Quand un successeur de la même gamme, au moins aussi bien noté, sort, l'ancien modèle vend 40 % de moins.

**Les événements du marché** : l'histoire de l'informatique se fait sentir. De grands événements réels arrivent à leur date : essor du micro-ordinateur (1977), krach du jeu vidéo (1983), pénurie de mémoire (1988), bulle Internet (2001), crise financière (2009), inondations qui privent le monde de disques durs (2011), télétravail (2020), pénurie de puces (2021), recul du micro-ordinateur (2022), ruée vers l'IA (2023), envolée du prix de la mémoire (2026). Entre eux, de petits aléas tirés certaines années : un engouement ou un ralentissement sur une architecture, une pénurie sur une famille de composants. Une pénurie renchérit la fabrication de tous les produits concernés, même ceux déjà en vente. Les événements en cours sont dans l'onglet Marché (« Conjoncture »). Enfin, un produit peut cacher un défaut, découvert quelques semaines après sa sortie : « Rappeler » coûte la moitié de la fabrication des unités déjà vendues, « Ignorer » ne coûte rien mais peut tourner au scandale (fans −15 %, ventes divisées par deux). Plus la note est basse, plus le risque est grand.

**La carrière** (bureau, onglet Carrière) : la partie n'a pas de fin, mais 30 jalons donnent des buts à long terme, du premier produit sorti aux 10 Md€ en caisse, en passant par les fans, les parts de marché, les gammes et l'équipe. Chaque jalon rapporte une petite récompense (fans ou argent) et une nouvelle en haut de l'écran, sans arrêter le temps. L'onglet montre le prochain jalon, les jalons atteints en pastilles (date au survol) et la progression des autres.

**Les investissements de prestige** (onglet Carrière) : 7 achats chers donnent un bonus permanent, contre un entretien chaque semaine (0,1 % du prix) :

| Investissement | Condition | Prix | Effet |
| --- | --- | --- | --- |
| Bureau d'études | atelier | 50 M€ | développement +15 % |
| Laboratoire R&D | atelier | 80 M€ | recherche +25 % |
| Centre de design | atelier | 60 M€ | +0,2 point sur chaque test |
| Réseau de boutiques | usine | 150 M€ | ventes +15 % |
| Usine automatisée | usine | 250 M€ | fabrication −15 % |
| Siège emblématique | usine, 10 millions de fans | 300 M€ | fans +20 % à chaque sortie |
| Musée de l'informatique | usine, dès 1990 | 600 M€ | fans +30 % à chaque sortie |

**Les succès** (onglet Carrière) : 12 exploits sans récompense (un 10/10 avant 1980, 1 Md€ avant 1990, les 6 chantiers avant 2020…). Ils sont gardés d'une partie à l'autre, même après une nouvelle partie, mais ne sont pas dans l'export de partie. L'onglet montre aussi un récapitulatif de la partie en cours.

**La bourse** (onglet Entreprise) : dès 1980 et l'usine, avec 500 M€ de chiffre d'affaires sur 12 mois, tu peux vendre 25 % du capital (au triple de ton chiffre d'affaires) pour lever des fonds. Chaque année, les actionnaires attendent +10 % de chiffre d'affaires. Objectif atteint : le cours monte et une nouvelle levée de 10 % devient possible (au plus tous les 2 ans). Objectif raté : le cours baisse de 20 %, 5 % des fans partent et les levées sont bloquées jusqu'au prochain objectif atteint. Tu gardes toujours au moins 51 % et la partie ne s'arrête jamais. Racheter tes actions coûte le cours du moment plus 20 % ; tout racheter fait quitter la bourse.

**Les plateformes** (onglet Marché) : d'autres studios vendent leurs jeux et applications à tes clients des 3 dernières années, et tu touches une commission. Jeu et Ordinateurs ouvrent dès 1984 (avec une console, avec un OS), Mobile dès 2008. Tu règles la commission une fois par an : à 10 %, le catalogue grandit et tes appareils se vendent mieux (jusqu'à +8 %) ; à 30 %, l'argent rentre vite, mais les studios partent.

**Les exclusivités** (onglet Marché) : sur une plateforme ouverte, un studio propose environ tous les 6 mois un titre à réserver. Son prix suit ta marge de l'année. Le titre sort 6 mois après la signature et augmente tes ventes de 2,5 à 25 % pendant 2 ans, selon une note connue seulement à la sortie. En moyenne, tu récupères à peu près ta mise : le studio et le moment font la différence.

**Les grands chantiers** (onglet Carrière) : 6 projets de plusieurs milliards, payés chaque semaine pendant 2 à 3 ans. Au plus deux à la fois ; s'il manque de l'argent pour un versement, le chantier se met en pause, sans dette. L'effet arrive à la fin, et 3 jalons d'héritage récompensent 1, 3 puis 6 chantiers terminés. Les chantiers se voient derrière les bâtiments : la structure monte avec l'avancement, sous une grue, puis le bâtiment fini prend sa forme.

| Chantier | Condition | Coût | Durée | Effet |
| --- | --- | --- | --- | --- |
| Fonderie de puces | usine, dès 1990 | 4 Md€ | 3 ans | plus de pénurie de composants, fabrication −10 % |
| Fondation | usine, dès 2000 | 3 Md€ | 2 ans | +300 000 fans chaque nouvelle année |
| Centre de données | usine, dès 2006 | 6 Md€ | 2 ans | recherche +30 % |
| Laboratoire d'IA | campus, dès 2012 | 8 Md€ | 2 ans | développement +25 % |
| Campus monumental | campus, dès 2015 | 10 Md€ | 3 ans | fans +50 % à chaque sortie, +0,2 sur chaque test |
| Constellation de satellites | campus, dès 2019 | 15 Md€ | 3 ans | +5 millions de fans |

Un investissement peut être arrêté : le bonus et l'entretien s'arrêtent, le prix n'est pas remboursé.

Dans **Statistiques**, les recettes des 48 dernières semaines sont ventilées entre produits, commissions, brevets, contrats, filiales et jalons. Chaque produit tient sur une ligne ; ouvre-la pour ses chiffres complets et ses actions. Le bénéfice de chaque produit déduit la fabrication, le développement, les modules, les campagnes et les rappels. Le catalogue affiche les produits en vente et dix retraits par page. Recherche un modèle, une gamme ou une année de sortie, puis déplie son historique pour voir les ventes semaine par semaine.

Dans **Statistiques**, ouvre **Bilan des ventes** pour ton premier produit. Dès la deuxième sortie, **Comparer** propose un autre modèle, en priorité son prédécesseur. Les sélecteurs incluent les anciennes générations, même si tu as filtré le catalogue. Choisis **Unités** ou **Recettes**, puis touche une barre ou utilise les flèches pour afficher une semaine. La première semaine correspond au lancement de chaque modèle. Si le premier a neuf semaines de vente et le second vingt, l’écart porte sur les neuf premières semaines des deux produits. Un tiret indique une valeur indisponible.

Le **bilan complet** garde toutes les semaines enregistrées pour chaque produit. Le prix moyen et la marge brute par unité tiennent compte des remises et des pénuries réellement subies. Le même bilan s’ouvre à la fin des ventes et en cas de retrait anticipé.

Dans **Carrière**, suis ta trésorerie et ton nombre de fans par rapport aux seuils du campus. Le défi facultatif « Nouveaux publics » consiste à obtenir au moins 7/10 auprès de trois clientèles différentes. Les contrats que ton équipe peut honorer sont estimés à partir de ses capacités actuelles. L’offre conseillée est la plus rapide parmi celles dont le délai paraît suffisant.

**Le produit dans la pièce** : le prototype posé sur l'établi a la forme du produit (calculatrice à plat, console et manette, baie, portable ouvert, téléphone debout…), à sa couleur et avec sa finition. Les affiches des trois derniers produits sortis, sur le mur, montrent leur dessin et leur note.

**Les animations** : le fondateur et l'équipe hochent la tête et clignent des yeux, le prototype se monte sur l'établi, une sortie lance des confettis et « +N fans », une pièce tombe chaque semaine de ventes, les écrans restent en phosphore vert avant 1984, un dossier attend sur le bureau pendant un contrat et un mégaphone s'agite après une campagne.

## Démarrer en local

Prérequis : Node.js 22 (ou plus récent) et npm.

```bash
npm ci
```

```bash
npm run dev
```

Puis ouvre l'adresse affichée (par défaut http://localhost:5173).

Autres commandes :

```bash
npm test
```

```bash
npm run lint
```

```bash
npm run build
```

```bash
npm run preview
```

`npm run build` produit le site statique dans `dist/`. `npm run preview` sert ce build sur http://localhost:8080 pour vérification.

Pour un écran haute densité ou un ordinateur qui chauffe, active **3D allégée** dans **Partie**. La scène utilise alors un pixel de rendu par pixel CSS et conserve les ombres de contact sous les bureaux et l’établi. Les ombres dynamiques sont désactivées. Cette préférence reste sur l’appareil, indépendamment de la sauvegarde et du réglage des animations.

Le premier colis d’un produit apparaît à sa première vente. Coche **Réduire les animations** dans **Partie** pour limiter les mouvements. La préférence de ton système est également prise en compte.

Pour comparer trois stratégies de 1970 à fin 2020, lance `node scripts/simulate-careers.mjs` depuis la racine du dépôt. Le script vérifie et recharge chaque fin d’année en mémoire sans toucher à tes parties. Ajoute `--until 2090` pour poursuivre les parties après 2020, là où arrivent les générations de composants.

L’option `node scripts/simulate-careers.mjs --benchmark` mesure aussi le temps de calcul d’une semaine, du renommage, du regroupement des gammes et du prochain jalon. Chaque valeur est la médiane de 31 exécutions après cinq essais de chauffe, sur le même état de fin de carrière. Les mesures excluent l’affichage et le stockage. Pour comparer deux révisions, utilise le même ordinateur et la même version de Node.

## Héberger avec Docker

Le `Dockerfile` multiétape lance les tests, construit le site puis le sert avec nginx sur le port 80 du conteneur. L'exemple Compose le publie sur le port 8080 de l'hôte.

```bash
docker compose up -d --build
```

Puis ouvre http://localhost:8080.

Sans Compose :

```bash
docker build -t idledatalab .
```

```bash
docker run -d --name idledatalab -p 8080:80 --restart unless-stopped idledatalab
```

Derrière un reverse proxy, sers le jeu en **HTTPS** si possible : la coordination entre onglets utilise alors la Web Locks API, réservée aux contextes sécurisés. Exemple de Caddyfile :

```
jeu.example.org {
    reverse_proxy 127.0.0.1:8080
}
```

## Version Linux de bureau (Debian/Ubuntu, Arch)

Chaque release fournit une application native construite avec [Tauri](https://tauri.app) : une fenêtre légère qui utilise le moteur WebKitGTK du système. Les parties sont conservées dans `~/.local/share/io.idledatalab.game`.

Télécharge les fichiers depuis la page **Releases** du dépôt, puis vérifie-les :

```bash
sha256sum -c SHA256SUMS --ignore-missing
```

Debian 13+ ou Ubuntu 24.04+ (paquet `idle-data-lab`), en remplaçant `X.Y.Z` par la version :

```bash
sudo apt install ./IdleDataLab_X.Y.Z_amd64.deb
```

Arch Linux (paquet `idledatalab`) :

```bash
sudo pacman -U idledatalab-X.Y.Z-1-x86_64.pkg.tar.zst
```

AppImage, pour les autres distributions récentes (glibc 2.39 ou plus) ; aucune installation ni mot de passe :

```bash
chmod +x IdleDataLab_X.Y.Z_amd64.AppImage
```

```bash
./IdleDataLab_X.Y.Z_amd64.AppImage
```

Le jeu apparaît dans le menu des applications (catégorie Jeux) ou se lance avec `idledatalab`.

### Construire les paquets soi-même

Prérequis Debian/Ubuntu : Rust stable, Node.js 22 et les bibliothèques de développement WebKitGTK.

```bash
sudo apt install libwebkit2gtk-4.1-dev librsvg2-dev patchelf file
```

```bash
npm ci
```

```bash
npm run desktop:build
```

Le paquet est créé dans `src-tauri/target/release/bundle/deb/`. Pour l'AppImage : `npx tauri build --bundles appimage`. Le paquet Arch se construit à partir de ce `.deb` dans un conteneur Arch (voir `packaging/arch/build.sh`).

## Version Windows (non signée)

Chaque release fournit aussi `IdleDataLab_X.Y.Z_x64-setup.exe`, un installeur pour Windows 10 et 11. Il installe le jeu pour ton compte, sans droits administrateur.

Il n'est pas signé par Microsoft, donc Windows avertit au premier lancement : sur « Windows a protégé votre ordinateur », clique sur « Informations complémentaires », puis « Exécuter quand même ».

Pour construire toi-même : `npx tauri build --bundles nsis` sous Windows.

macOS n'est plus pris en charge depuis la 0.54. La 0.53 reste téléchargeable, mais ne reçoit plus de mises à jour. Sur un Mac, joue à la version web, à héberger toi-même (voir « Héberger avec Docker ») ; exporte ta partie depuis l'application (bouton **Partie**), puis importe-la dans le navigateur.

## Où sont mes parties ?

Les parties sont conservées **dans le navigateur** (IndexedDB, clé `hardware-v1`), ou dans le profil de l'application de bureau. Elles ne sont jamais envoyées au serveur.

- Chaque décision et chaque semaine sont enregistrées immédiatement. Une copie de secours locale vérifiée (`hardware-v1-backup`) est créée au démarrage puis toutes les quatre semaines de jeu. Avant un import ou une nouvelle partie, la partie précédente sert de copie de secours.
- Si la sauvegarde est illisible ou incohérente, l’horloge et l’enregistrement automatique restent suspendus. Exporte les données d’origine si elles sont lisibles. Tu peux réessayer, restaurer une copie valide si elle existe, importer un fichier JSON ou confirmer un nouveau départ. La copie de secours se trouve dans le même navigateur. Exporte aussi un fichier avant de supprimer les données du site.
- Un seul onglet fait avancer le temps ; les autres sont en lecture seule et prennent le relais quand le premier se ferme.
- Export et import JSON depuis le bouton **Partie** en haut de l'écran. L’import vérifie le format, la version, les produits, les quantités et l’historique des ventes. Les recettes, les coûts de fabrication et la trésorerie doivent correspondre au grand livre.
- **Sur téléphone**, le jeu ajouté à l'écran d'accueil a son icône et s'ouvre dans le navigateur, avec la même partie. **Sur iPhone, depuis iOS 26**, un site ajouté s'ouvre par défaut comme une application, avec son propre stockage : tu y trouverais une partie vide. Au moment de l'ajout, désactive l'option qui l'ouvre comme une application ; ou exporte ta partie dans Safari, puis importe-la dans l'application.
- Les sauvegardes des anciens modes (carrière idle, « Ton hébergeur ») ne sont plus lues depuis la version qui recentre le jeu sur le hardware. Elles restent dans le navigateur, sans être effacées.

## Mises à jour

Le jeu vérifie s'il existe une nouvelle version : il interroge l'API des releases GitHub au plus une fois toutes les 6 heures, sans envoyer de données de partie. Les réglages sont dans **Partie** : vérification automatique, installation automatique (cochée par défaut) et « Vérifier maintenant ».

- **Application Linux** : avec l'installation automatique, une nouvelle version est téléchargée pour ta distribution (AppImage, .deb ou Arch), sa signature minisign est vérifiée avec la clé publique embarquée (`src-tauri/updater-key.pub`), puis elle est installée. Le jeu sauvegarde et redémarre après un compte à rebours de 10 secondes ; « Plus tard » l'annule. Pour le .deb et Arch, `pkexec` demande le mot de passe administrateur. Sans installation automatique, rien n'est installé sans ton clic. « Télécharger » ouvre la page de la release.
- **Application Windows** : même vérification de signature. La mise à jour est téléchargée en arrière-plan, puis installée au redémarrage, après la sauvegarde : l'installeur ferme le jeu et le relance. Aucun mot de passe.
- **Site hébergé** : le build publie `version.json`. Quand une nouvelle version est déployée, la partie est sauvegardée et la page se recharge après 10 secondes (ou sur clic si l'option est décochée). Pour mettre à jour une installation Docker construite depuis le dépôt :

```bash
git pull
```

```bash
docker compose up -d --build
```

Les nouveautés de chaque version viennent de `CHANGELOG.md`.

## Publier une version

Le workflow `.github/workflows/release.yml` tourne à chaque push sur `main`. Si la version de `package.json` n'a pas encore de tag `vX.Y.Z`, il teste, construit le `.deb`, le paquet Arch et l'archive du site, crée le tag sur le commit testé puis la release avec ses fichiers et `SHA256SUMS`.

Pour publier : augmente la version dans `package.json` **et** `src-tauri/Cargo.toml` (le workflow vérifie qu'elles sont identiques), ajoute une section `## [X.Y.Z]` dans `CHANGELOG.md`, puis fusionne sur `main`.

### Signature des mises à jour

La mise à jour en un clic n'installe que des paquets signés avec la clé minisign du projet. Une seule fois, sur ta machine (jamais dans le dépôt) :

```bash
npx --yes --package=@tauri-apps/cli@2.13.0 -- tauri signer generate -w ~/.tauri/idledatalab.key
```

Hors du dépôt, `npx tauri` seul télécharge un autre paquet npm nommé `tauri` et échoue (« could not determine executable to run ») : il faut nommer `@tauri-apps/cli`.

- Contenu de `~/.tauri/idledatalab.key` : secret GitHub `TAURI_SIGNING_PRIVATE_KEY` (Settings, Secrets and variables, Actions).
- Mot de passe choisi : secret `TAURI_SIGNING_PRIVATE_KEY_PASSWORD`.
- Contenu de `~/.tauri/idledatalab.key.pub` (public) : fichier `src-tauri/updater-key.pub` du dépôt.

Le workflow signe alors l'AppImage, le `.deb` et le paquet Arch, et publie `latest.json`. Sans clé, la release est publiée sans mise à jour en un clic. Si la clé privée est perdue, les versions déjà installées ne pourront plus se mettre à jour en un clic : il faudra réinstaller manuellement une version signée avec la nouvelle clé.

Les prochaines fonctionnalités prévues sont décrites dans [`docs/feuille-de-route.md`](docs/feuille-de-route.md).

## Architecture

| Dossier | Rôle |
| --- | --- |
| `src/content/hardware.ts` | Données d'équilibrage : architectures, clientèles, composants, styles, prix, courbe de ventes. |
| `src/game/` | Moteur pur : semaines, développement, note des testeurs, ventes, fans, grand livre ; sauvegarde vérifiée. `engine.ts` est la liste publique ; le code est rangé par thème dans `engine/`. |
| `src/storage/` | IndexedDB et élection de l'onglet rédacteur. |
| `src/update/` | Vérification des releases, installation signée (application de bureau : Linux et Windows). |
| `src/ui/` | Interface React : scène 3D (garage, atelier, usine, campus), styles rangés dans `game/css/`, fenêtres de décision, bureau (statistiques, entreprise, journal, partie), bannière de mise à jour. |
| `tests/` | Tests Vitest : moteur, sauvegardes, stockage, mises à jour. |
| `src-tauri/` | Application de bureau Tauri. |
| `packaging/` | Paquet Arch Linux, et script qui tire toutes les icônes de `public/favicon.svg`. |
| `docker/` | Configuration nginx de l'image. |

Le moteur ne dépend ni de React ni du navigateur. Chaque semaine n'est traitée qu'une fois et chaque écriture du grand livre a un identifiant unique : une vente ne peut pas être comptée deux fois. Le hasard (notes des testeurs) est tiré d'une graine fixe : la même partie donne les mêmes notes.

## Projet Datacenter

Le [dossier de conception](docs/datacenter/README.md) décrit un mode expérimental en préparation. Il contient le simulateur de la saison pilote et le [prompt du premier lot pour Codex](docs/datacenter/PROMPT_CODEX.md).

## Licence

IdleDataLab est un logiciel libre distribué sous licence [GNU AGPL v3](LICENSE). Si tu héberges une version modifiée pour d'autres personnes, tu dois leur donner accès à son code source.
