# Lot 30 — Plus de recherche matériel (0.39.0)

## Intention

Le joueur veut plus de technologies matériel à rechercher. Il a choisi « les deux » : des composants intermédiaires entre les générations existantes (plus de choix par emplacement) et des technologies matériel qui donnent un bonus à un type de composant.

## Objectifs

1. **12 composants intermédiaires** (noms parodiques comme les autres, dates sourcées) :
   - Processeur : 80286 (1982), 486 avec cache intégré (1989), Athlon 64 (2003), Core « Sandy Bridge » (2011), Core « Skylake » (2015).
   - Mémoire : 16 Mo (1993), 1 Go (2004), 16 Go (2016) — capacités typiques de l'époque, interpolées entre les existantes.
   - Stockage : lecteur DVD (1996).
   - Connectique : Wi-Fi (1999), Thunderbolt (2011).
   - Écran : écran haute densité (2010).
   Technique interpolée entre les voisins ; coût par unité calculé par la même formule que les autres. Chaque nouveau composant se recherche après le précédent de son emplacement (chaîne existante).
2. **10 technologies matériel** (nouvelle famille « Matériel » dans la Recherche) :
   | Technologie | Année | Effet |
   | --- | --- | --- |
   | Mémoire cache intégrée | 1989 | Processeur : Technique +10 % |
   | Disques en RAID | 1988 | Stockage : Technique +10 % |
   | Compression audio MP3 | 1993 | Son : Technique +10 % |
   | Gestion d'énergie ACPI | 1996 | Batterie : Technique +15 % |
   | Mémoire DDR | 2000 | Mémoire : Technique +10 % |
   | Alimentations 80 PLUS | 2004 | Alimentation : coût par unité −15 % |
   | Processeur multicœur | 2005 | Processeur : Technique +15 % |
   | Calcul sur GPU | 2007 | Graphique : Technique +15 % |
   | Verre renforcé | 2007 | Écran : Technique +10 % |
   | Transistors 3D | 2012 | Processeur : coût par unité −10 % |
   Coût en points : de l'ordre des technologies datées existantes (≈ 400 + 88 × (année − 1976), arrondi à 50).
3. Les bonus de Technique s'appliquent aux points du prototype (et à la prévision des jauges) ; les baisses de coût au coût de fabrication (sortie, ventes, affichage), pas au prix de vente.

## Sources des dates

- 80286 le 1er février 1982, 486 annoncé le 10 avril 1989 avec cache de 8 Ko sur la puce (Wikipedia, Tom's Hardware).
- Athlon 64 le 23 septembre 2003 (WikiChip) ; Sandy Bridge le 9 janvier 2011 (Wikipedia) ; Skylake le 5 août 2015 (Wikipedia, AnandTech).
- Premiers processeurs double cœur grand public : avril–mai 2005 (Pentium Extreme Edition 840, Pentium D, Athlon 64 X2 ; Tom's Hardware, Betanews).
- Transistors Tri-Gate 22 nm annoncés en mai 2011 (Intel, AnandTech), premiers en volume avec Ivy Bridge (2012).
- CUDA : SDK public en février 2007 (PC Perspective, Jon Peddie Research).
- Verre du premier iPhone (juin 2007), marque Gorilla Glass dévoilée en février 2008 (Wikipedia).
- RAID : article de Patterson, Gibson et Katz, SIGMOD juin 1988 (Computer History Museum).
- MP3 : ISO/IEC 11172-3 publiée en 1993 (Library of Congress, Fraunhofer).
- ACPI 1.0 : révision du 22 décembre 1996 (UEFI Forum, Microsoft).
- DDR : norme JEDEC JESD79 en juin 2000.
- 80 PLUS : programme lancé en 2004 par Ecos Consulting (Wikipedia, NEEA).
- Wi-Fi : IEEE 802.11b approuvée en 1999 ; Thunderbolt : MacBook Pro du 24 février 2011 (Apple) ; écran Retina de l'iPhone 4 annoncé le 7 juin 2010 (Apple) ; lecteur DVD Toshiba SD-3000 le 1er novembre 1996 au Japon (Toshiba).

## Hors périmètre

- Pas de nouvel emplacement, pas de changement des composants existants.

## À éviter

- Bloquer une partie : un joueur qui a déjà recherché un composant garde l'accès, même si un nouveau composant s'insère avant lui dans la chaîne.
- Doublons avec les technologies existantes (montage en surface, puces maison, etc.).

## Approches

1. **Composants + technologies (retenu par le joueur).**
2. Composants seuls. 3. Technologies seules.

## Décisions (constructeur)

- Nouveaux effets `slotTech` et `slotCost` (`UpgradeDef.target` = identifiant d'emplacement), cumulés par `bonusFor`.
- `phasePoints` et `unitCostOf` reçoivent une fonction de bonus par emplacement (optionnelle, 0 par défaut) ; le moteur leur passe les bonus de la partie.
- Identifiants des nouveaux composants : suffixe `b`/`c` comme `g3b` et `ps2b`.
- Pas de changement de version de sauvegarde (identifiants nouveaux, état inchangé).
