# Lot 18 — Six nouveaux produits (0.27.0)

## Intention

Aujourd'hui, le jeu propose 8 produits, et le dernier, le Smartphone, arrive en 2007. Le milieu et la fin de partie manquent de nouveautés, et le campus n'a pas de produit à lui. L'utilisateur veut plus de produits à créer et à développer.

## Décisions de l'utilisateur

- Les 6 produits sont retenus.
- Le lieu requis est échelonné :
  - petits objets dès l'atelier ;
  - console portable et tablette à l'usine ;
  - casque VR au campus.

## Produits

Les années de sortie correspondent à de vrais produits, dont les sources sont citées.

| id | Libellé | Année | Lieu | Réalité (source) |
| --- | --- | --- | --- | --- |
| `handheld` | Console portable | 1989 | usine | Game Boy, sorti au Japon le 21 avril 1989 ([Wikipedia](https://www.wikipedia.org/wiki/Game_Boy)) |
| `camera` | Appareil photo numérique | 1995 | atelier | Casio QV-10, premier appareil grand public à écran LCD, annoncé en novembre 1994, vendu en 1995 ([PetaPixel](https://petapixel.com/2012/09/05/casio-qv-10-the-first-digital-camera-that-offered-an-lcd-screen-and-live-view)) |
| `player` | Baladeur numérique | 2001 | atelier | iPod, annoncé le 23 octobre 2001 ([Apple](https://www.apple.com/newsroom/2001/10/23Apple-Presents-iPod/)) |
| `tablet` | Tablette | 2010 | usine | iPad, en vente aux États-Unis le 3 avril 2010 ([Apple](https://www.apple.com/newsroom/2010/04/05Apple-Sells-Over-300-000-iPads-First-Day)) |
| `watch` | Montre connectée | 2013 | atelier | Pebble, née sur Kickstarter en 2013 ; Apple Watch le 24 avril 2015 ([TidBITS](https://tidbits.com/2015/02/24/pebble-time-announced-before-apple-watch/)) |
| `vr` | Casque de réalité virtuelle | 2016 | campus | Oculus Rift, livré à partir du 28 mars 2016 ([TechCrunch](https://techcrunch.com/2016/01/06/oculus-rift-headset-priced-at-599-for-consumers-ships-in-march/)) |

### Valeurs de départ

Le robot ajustera ces valeurs (voir Équilibrage).

| id | Emplacements | Affinité bureau / joueurs / créateurs / entreprises | market | weeksMult |
| --- | --- | --- | --- | --- |
| handheld | cpu, ram, board, screen, sound, battery | 1 / 3 / 0 / 0 | 10 | 1,2 |
| camera | cpu, ram, board, storage, screen, battery | 2 / 1 / 3 / 1 | 6 | 1 |
| player | cpu, ram, board, storage, sound, battery | 3 / 2 / 2 / 0 | 12 | 1 |
| tablet | cpu, ram, board, storage, screen, battery | 3 / 2 / 3 / 2 | 15 | 1,2 |
| watch | cpu, ram, board, screen, battery, io | 2 / 1 / 1 / 1 | 8 | 1 |
| vr | cpu, ram, board, gpu, screen, sound | 0 / 3 / 2 / 1 | 5 | 1,5 |

Règles pour les autres champs (coût de développement, recherche, fans requis, concurrents anonymes, unitMult) : ils se placent entre ceux des produits existants de même taille.

- Portable : 500 000 €.
- Smartphone : 2,5 M€, 250 points, 20 000 fans.
- Le casque VR coûte plus cher que le smartphone.

## Ce que chaque produit apporte

1. Une entrée `ARCHS` et un `ArchId`. Ses emplacements sont dans `ARCH_SLOTS`, et ne réutilisent que les familles existantes.
2. Un catalogue de styles dans `STYLES` (formes, finitions, détails). Toute option datée garde une année plausible ; une date précise affichée dans le jeu doit être sourcée.
3. Des dessins d'aperçu 2D dans `Preview.tsx` (une silhouette par forme) et un volume de prototype dans `protoVolumes.ts`.
4. Des concurrents parodiques :
   - Nintendou : console portable « Jeu Garçon » dès 1989 ;
   - Sonix : appareil photo dès 1996 ;
   - Pomme : baladeur « jePod » 2001, tablette « jePad » 2010, montre « jeMontre » 2015 ;
   - Samsong : tablette 2011 ;
   - une nouvelle entreprise, « Oculeux », pour le casque VR, dès 2016.
5. Une icône par produit, dans la liste d'icônes existante.
6. La sauvegarde ne change pas de format : `GAME_VERSION` reste 11. Les anciennes parties gagnent les nouveaux produits à leur date.

## Non-objectifs

- Pas de nouvelle famille de composants : les capteurs pourraient venir plus tard.
- Pas de scène 3D propre à chaque produit : c'est le lot 19.
- Pas de nouveau public (clientèle).

## Équilibrage

Robot sur 50 ans, comparé à 0.26 :

- chaque nouveau produit est développé au moins une fois par le robot quand il est rentable ;
- trésorerie 2020 au plus +25 % ;
- aucune faillite ;
- le casque VR ne se recherche qu'au campus.

## Vérification

- Tests unitaires :
  - chaque nouvelle architecture apparaît à son année, avec son lieu requis (`archLock`) ;
  - ses emplacements sont valides ;
  - un produit se développe de bout en bout (comme `buildPc`) ;
  - une partie 0.26 se charge sans changement ;
  - les concurrents sortent leurs modèles.
- Rendu des aperçus de chaque forme (`renderToStaticMarkup`), sans erreur.
- Navigateur : fenêtre Nouveau produit, Composants et Esthétique pour un produit neuf, à 1280 et 375 px.

## Laissé au constructeur

- Les valeurs exactes après réglage au robot.
- Les noms des formes, finitions et détails, et le dessin des silhouettes.
- Les textes de présentation (`blurb`).

## Résultat (0.27.0)

- Valeurs de départ gardées après le robot : trésorerie 2020 entre −14 % et +9 % selon la stratégie, chaque nouveau produit sorti dans au moins une stratégie, aucune faillite (détail dans la feuille de route).
- Options de style propres sans date, pour ne pas afficher de dates non sourcées.
- Bug corrigé au passage : « Il faut l’campus. ». Les 5 messages de lieu passent par `needLocation`.
- Navigateur, 1280 et 375 px :
  - 14 produits dans « Nouveau produit », sans débordement ;
  - un casque VR lancé jusqu'à l'Esthétique, avec ses 6 emplacements et son aperçu ;
  - aucune erreur console.
