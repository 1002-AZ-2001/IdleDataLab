# Lot 66 : une icône pour le jeu (0.73.0)

Statut : validé et réalisé. Suite du lot 65.

## But

L'icône montre encore la baie de serveurs sombre de l'ancien jeu. Ce lot la remplace partout par un dessin qui parle du jeu actuel.

## Choix de l'utilisateur

- **Dessin C, « l'ordinateur »** : un ordinateur rétro beige sur fond bleu-vert, avec des ventes qui montent à l'écran. Choisi sur planche, en grand et à 48, 32, 24 et 16 pixels, parmi quatre pistes.
- **Aussi sur téléphone** : icône, nom et couleurs du jeu quand on l'ajoute à l'écran d'accueil. Le jeu ne devient pas jouable hors connexion.

## Approches

1. **Un seul dessin SVG et le générateur de Tauri (retenue).** La commande [`tauri icon`](https://v2.tauri.app/develop/icons/), déjà installée avec le projet, produit toutes les tailles, dont les six couches demandées dans le fichier Windows (16, 24, 32, 48, 64 et 256 pixels). Rien à installer, et un changement de dessin se refait en une commande.
2. Un dessin retouché à la main pour chaque taille. Plus net à 16 pixels, mais il faudrait tout refaire à chaque changement. À reprendre seulement si la version générée est floue.
3. Un modèle Blender, comme les lieux du jeu. Beau en grand, mais les petits détails se perdent : [Microsoft conseille](https://learn.microsoft.com/windows/apps/design/iconography/app-icon-design) des formes simples et un seul sujet, sans texte.

## Ce qui change

| Où | Aujourd'hui | Après |
| --- | --- | --- |
| Application Windows et Linux | Baie de serveurs | Ordinateur, coins transparents |
| Installateur Windows | Aucune icône réglée | L'icône du jeu |
| Fenêtre sous Linux | Image de 32 pixels, agrandie | Image de 128 pixels |
| Onglet du navigateur | Baie de serveurs | Ordinateur |
| Écran d'accueil d'un téléphone | Rien de prévu | Ordinateur sur fond plein, nom « IdleDataLab » |
| Couleur autour de la page | Presque noire, comme l'ancien jeu | Beige du jeu |

La description du site et celle du paquet parlent de « PC, serveurs et systèmes » : elles passent à « du hardware, de 1970 à nos jours », comme le README.

## Sur téléphone

- Un fichier `manifest.json` donne le nom, les couleurs et trois images : 192 et 512 pixels, plus une version pour Android dont le dessin tient dans [le cercle central de 80 %](https://web.dev/articles/maskable-icon), car le système découpe les bords. L'iPhone reçoit une image de 180 pixels à fond plein.
- **Le raccourci ouvre le jeu dans le navigateur, et non comme une application séparée** (`display: browser`). Sur iPhone, une application d'écran d'accueil a [son propre stockage](https://web.dev/articles/storage-for-the-web) : le joueur y trouverait une partie vide.
- **Limite** : depuis iOS 26, l'iPhone ouvre par défaut [tout site ajouté comme une application](https://webkit.org/?p=16993). Le site ne peut pas l'empêcher. Le README explique donc deux solutions : désactiver cette option au moment de l'ajout, ou exporter la partie puis l'importer.

## Hors du lot

Jeu hors connexion, nouvelle icône pour le logo de l'entreprise du joueur, icône animée, macOS. Moteur, équilibre et sauvegarde (v22) ne changent pas.

## Limites à respecter

- Moins de 60 Ko d'images ajoutées au site, dont aucune chargée au démarrage à part celle de l'onglet.
- Reconnaissable à 16 pixels sur fond clair et sur fond sombre, vérifié sur les vrais fichiers produits.

## Plan

Chaque tâche commence par un test qui échoue.

- [x] **Tâche 1 : les fichiers.** `public/favicon.svg` (le seul dessin) et `packaging/icon/build.mjs`, qui en tire les fichiers de `src-tauri/icons` et de `public`, à la place de l'ancienne source rangée dans `packaging/icon`. Tests : tailles et transparence de chaque image, six couches du `.ico`, coins transparents pour le bureau et opaques pour le téléphone, dessin dans le cercle central.
- [x] **Tâche 2 : le site.** `public/manifest.json`, liens et couleurs dans `index.html`. Tests : chaque image citée existe et a la taille annoncée, adresses relatives (le jeu peut être hébergé dans un sous-dossier), couleurs identiques à celles du jeu.
- [x] **Tâche 3 : le bureau.** Icône de l'installateur, image de 128 pixels en premier pour la fenêtre Linux, descriptions. Tests sur la configuration.
- [x] **Tâche 4 : contrôle réel.** Planche des fichiers produits aux tailles réelles, fenêtre de l'AppImage, icône lue dans le paquet Linux, page servie par la configuration Docker, poids ajouté. L'installateur Windows est construit par GitHub, qui ne le publie qu'à la release : son icône se contrôle à ce moment.
- [x] **Tâche 5 : livraison.** Planche finale montrée à l'utilisateur avant la PR, documents, version 0.73.0, relecture, PR.

## Résultats

- **Poids** : 21,5 Ko d'images ajoutées au site (limite : 60). Aucune image de téléphone n'est chargée au démarrage.
- **Lisible à 16 pixels** sur fond clair et sur fond sombre, vérifié sur les fichiers produits, puis validé par l'utilisateur.
- **AppImage lancée** : la fenêtre reçoit l'image de 128 pixels, et le fichier `.DirIcon` aussi. Avant, c'était celle de 32 pixels.
- **Paquet Debian** : quatre tailles, de 32 à 512 pixels.
- **Site servi avec `docker/nginx.conf`**, à la racine et dans un sous-dossier : Chromium lit le manifeste sans erreur et trouve les trois images.
- Relancer `packaging/icon/build.mjs` redonne les mêmes fichiers, octet pour octet.

**Contrôlé sur la release 0.73.0** : l'installateur Windows contient les six tailles de l'icône, et celle de 256 pixels est identique à la nôtre. Celui de la 0.72.0 n'avait que l'icône générique.

**Pas essayé** : un vrai téléphone, faute d'appareil.

**Écarts avec le plan**

- Le dessin source est `public/favicon.svg`, et non une copie de plus. Le script remplace l'ancienne source oubliée dans `packaging/icon`.
- La documentation de Tauri conseille de placer la couche de 32 pixels en premier dans le `.ico`. Le générateur met celle de 16 en premier, et c'est sans effet : cette version laisse Windows choisir la taille dans le fichier.
