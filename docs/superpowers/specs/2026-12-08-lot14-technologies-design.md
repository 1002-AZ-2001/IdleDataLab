# Lot 14 — Plus de technologies de recherche (conception)

## Intention

Constat de l'utilisateur : « les points s'accumulent sans rien à acheter en fin de partie ».

Le robot d'équilibrage le confirme. Il achète chaque recherche dès que possible, sans formation, sur 50 ans :

| Année | Points par semaine | Stock de points | Recherches faites |
| --- | --- | --- | --- |
| 1980 | 16 | 3 301 | 27 |
| 2000 | 14 | 18 758 | 69 |
| 2020 | 20 | 31 543 | 104 |

Dès 1978, le jeu donne environ 900 points par an. Les nouveautés n'en coûtent que 100 à 200. Les 6 améliorations d'entreprise (40 à 200 points) sont achetées les premières années.

Le même robot montre que les notes moyennes baissent : 9,2 en 1980, 5,5 en 2010. Une recherche de fin de partie qui aide la qualité a donc un double intérêt, à doser.

## Décision de l'utilisateur

Approche **C** : un arbre de technologies d'entreprise daté, plus une recherche fondamentale rachetable sans fin.

## Objectifs

1. À chaque époque, des technologies d'entreprise nouvelles à acheter, chères et avec un vrai effet.
2. Une ligne sans fin qui absorbe le surplus jusqu'à la fin de partie : plus jamais de points inutiles.
3. Garder les anciennes sauvegardes intactes et la recherche de début de partie inchangée.

## Hors périmètre

- Nouveaux composants ou architectures.
- Nouveau type d'effet dans le moteur : on réutilise `dev`, `fab`, `sales`, `fans`, `rp` et `review`.
- Refonte de l'onglet Recherche au-delà de ce qu'il faut pour afficher les nouveautés.

## Anti-objectifs

- Une ligne sans fin qui rend le jeu trivial (notes de 10 partout) ou qui devient le seul bon choix dès 1975.
- Une sauvegarde 0.22 qui ne se charge plus.
- Un nom de marque dans les textes.

## Approches considérées

- **A. Niveaux sans fin seulement** : toujours un usage, mais répétitif et sans saveur historique.
- **B. Arbre daté seulement** : de vrais choix à chaque époque, mais il s'épuise vers 2020.
- **C. Arbre daté et recherche fondamentale (choisie)** : les choix de B, plus une ligne sans fin à petit effet pour absorber le surplus. C'est la plus grosse à équilibrer.

## Conception

### Technologies d'entreprise datées

- `UpgradeDef` reçoit un champ optionnel `year` (année du calendrier).
- Une technologie est verrouillée avant son année : « Disponible en YYYY. » Elle peut aussi demander une technologie précédente (`requires`, déjà existant).
- Identifiants : `up:<id>`, comme les 6 améliorations actuelles. Les effets passent par `bonus()`, déjà existant.

Proposition de contenu (mon choix ; les valeurs et coûts sont des points de départ, réglés au robot) :

| Année | Technologie | Effet | Coût de départ |
| --- | --- | --- | --- |
| 1976 | Contrôle qualité statistique | note +0,25 (`review`) | 400 |
| 1978 | Laboratoire de mesure | points de recherche +10 % | 500 |
| 1981 | Composants montés en surface | fabrication −10 % | 700 |
| 1983 | Publicité télévisée | ventes +10 % | 800 |
| 1985 | Production juste-à-temps | fabrication −5 % | 900 |
| 1987 | Conception de puces maison | développement +10 % | 1 100 |
| 1990 | Réseau de distributeurs | ventes +10 % | 1 300 |
| 1993 | Site web de l'entreprise | fans +15 % | 1 400 |
| 1995 | Vente en ligne | ventes +15 % | 1 700 |
| 1998 | Forum d'entraide en ligne | fans +15 % | 1 800 |
| 2000 | Tests automatisés | note +0,25 | 2 000 |
| 2003 | Usines sous-traitées | fabrication −10 % | 2 300 |
| 2006 | Calcul dans le nuage | points de recherche +15 % | 2 500 |
| 2007 | Réseaux sociaux | fans +20 % | 2 600 |
| 2010 | Mises à jour à distance | note +0,25 | 2 900 |
| 2012 | Apprentissage profond | développement +10 % | 3 200 |
| 2014 | Impression 3D des prototypes | développement +10 % | 3 400 |
| 2017 | Conception assistée par IA | développement +15 % | 3 800 |
| 2019 | Usine autonome | fabrication −10 % | 4 200 |

Chaque technologie a une phrase d'explication, sans nom de marque. Repères des dates principales :
- montage en surface, passé en production dans les années 1980 ([Wikipédia, Surface-mount technology](https://en.wikipedia.org/wiki/Surface-mount_technology)) ;
- juste-à-temps, adopté en Occident dans les années 1980 ([EBSCO, Just-in-time manufacturing](https://ebsco.com/research-starters/business-and-management/just-time-manufacturing)) ;
- fondeurs « purs », à partir de 1987, qui rendent la conception de puces sans usine viable ([Britannica, TSMC](https://britannica.com/topic/Taiwan-Semiconductor-Manufacturing-Co)) ;
- Web libre de droits, depuis le 30 avril 1993 ([CERN](https://home.cern/30-years-free-and-open-web/)) ;
- calcul à la demande, lancé publiquement en 2006 ([AWS](https://aws.amazon.com/blogs/aws/happy-15th-birthday-amazon-ec2/)) ;
- percée de l'apprentissage profond en 2012 ([Wikipédia, AlexNet](https://en.wikipedia.org/wiki/AlexNet)).

### Recherche fondamentale (sans fin)

- Une seule ligne, « Recherche fondamentale », disponible dès 1980.
- Chaque niveau donne développement +2 %, cumulé avec les autres bonus de développement.
- Coût du niveau N (N ≥ 1) : `round(600 × 1,15^(N−1) / 10) × 10`. Il croît pour rester un débouché sans devenir le seul.
- Enregistrement : une entrée `fond:N` par niveau dans `researched`. Le niveau atteint est le nombre de ces entrées. Aucun nouveau champ de sauvegarde.

### Sauvegardes

- Pas de changement de format : `GAME_VERSION` reste 10.
- La validation accepte les nouveaux `up:<id>` et les entrées `fond:1` à `fond:N` consécutives et sans doublon. Elle refuse `fond:0`, les trous et les doublons.
- Une sauvegarde 0.22 se charge telle quelle.

### Interface (onglet Recherche, partie Améliorations)

- Les technologies datées sont triées par année. Une technologie à venir affiche « Disponible en YYYY. »
- La ligne « Recherche fondamentale » affiche le niveau actuel, le bonus total (« développement +N % ») et le coût du niveau suivant, avec un bouton « Rechercher ».
- Le reste de l'onglet ne change pas.

### Équilibrage (cibles au robot, 50 ans)

- Stock de points en 2020 : sous 3 000 (contre 31 543 aujourd'hui).
- Notes moyennes de fin de partie : amélioration modeste, de +0,5 à +1,5 point par rapport à 0.22, sans dépasser 8 en moyenne.
- Trésorerie 2000 et 2010 : dans ±25 % de 0.22.
- Robot : il achète aussi les nouvelles technologies, puis la recherche fondamentale avec le surplus.

### Version

0.23.0.

## Vérification

- Tests unitaires :
  - verrouillage par année ;
  - effets des technologies ;
  - coût et niveau de la recherche fondamentale ;
  - validation des sauvegardes (`fond:` consécutifs, ids inconnus refusés) ;
  - chargement d'une sauvegarde 0.22.
- Robot d'équilibrage : comparaison avant et après, sur les cibles ci-dessus.
- Vérification de l'onglet Recherche dans le navigateur, à 1280 px et 375 px.

## Laissé au constructeur

- Les phrases d'explication de chaque technologie.
- Le réglage fin des coûts et effets au robot, dans les cibles ci-dessus.
- La mise en page exacte de la ligne « Recherche fondamentale » dans le style de l'onglet.

## Résultat (0.23.0)

Valeurs retenues après équilibrage au robot (les coûts du tableau ne changent pas) :
- recherche fondamentale : développement **+1 %** par niveau (au lieu de 2 %) ;
- notes : +0,15 (au lieu de 0,25) ;
- ventes : +3 %, +3 % et +5 % ;
- fabrication : −5 %, −3 %, −5 % et −5 % ;
- fans : +10 %.

Le robot achète toute recherche disponible, sans formation, sur 50 ans :

| Mesure | 0.22 | 0.23 | Cible |
| --- | --- | --- | --- |
| Points en stock en 2020 | 31 543 | 1 929 | < 3 000 ✅ |
| Notes moyennes 2010-2020 | 5,4 | 6,4 (+1,0) | +0,5 à +1,5 ✅ |
| Trésorerie 2000 | 37,7 M€ | 53,9 M€ (+43 %) | ±25 % ❌ |
| Trésorerie 2010 | 54,3 M€ | 86,4 M€ (+59 %) | ±25 % ❌ |

Les cibles de notes et de trésorerie sont incompatibles : sans aucun effet de la recherche fondamentale, la trésorerie fait déjà +31 % et +40 %, car de meilleures notes font vendre plus. Choix : respecter le stock de points et les notes, et signaler la trésorerie.

Tests : 163 (dont 6 nouveaux). Vérification dans le navigateur à 1280 px et 375 px : verrou « Disponible en 1998. », niveau 1 → 2, points débités, pas de débordement.
