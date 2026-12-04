# IdleDataLab

Jeu incrémental de gestion de datacenter, en solo et en français. Il se joue dans le navigateur, s'installe sur Linux et s'auto-héberge facilement.

L'écran d'accueil propose deux modes :

- **Ton hébergeur** (nouveau, au tour par tour) : fonde un hébergeur régional, livre des projets sur mesure et transforme tes architectures en offres.
- **Ancienne carrière** (mode idle) : le jeu incrémental d'origine, qui tourne même pendant ton absence. Une sauvegarde existante reste intacte, jouable et exportable.

## Ton hébergeur : la saison pilote

Une saison de 12 semaines. Rien ne bouge pendant ton absence : le temps n'avance que quand tu cliques sur « Avancer d'une semaine ».

1. **Brief** : Camille Roussel veut diffuser le concert de la Salle des Docks en semaine 4, sur quatre unités de calcul.
2. **Devis** : standard (3 000 €) ou continuité (4 300 €), qui promet de tenir le direct si le circuit A tombe. L'acompte de 40 % est encaissé à la signature, le solde à la recette.
3. **Plan** : commande les machines (hôte 2U à 1 200 €, baie sur B à 900 €, NAS, cible de copie), choisis leur circuit et réserve leur capacité. Inès (conception, intégration, vente) et Malik (installation, essais, support) tiennent chacun un poste par semaine.
4. **Essais** : simule la coupure de A ou l'effacement d'une session. L'essai ne coûte rien et ne fait pas avancer le calendrier. Changer le plan rend la preuve périmée.
5. **Lancement** : la recette joue le service puis la coupure annoncée. Le débrief relie chaque fait à tes décisions, avec l'avis du client, de Malik et des abonnés. Une recette manquée ouvre une correction datée, solde en attente.

Ensuite, enregistre l'architecture comme **modèle** et publie une **offre** : nom, niveau de service et tarif hebdomadaire. Associations (jusqu'à 90 €/semaine), organisateurs (150 €, continuité validée exigée) et studios (70 €, restauration validée exigée) décident d'acheter, d'attendre une machine libre ou de refuser. Chaque abonné ouvre une demande de support au bout de 4 semaines : sans réponse, il ne renouvelle pas.

Deux autres briefs arrivent dans la saison : **Bande de nuit** (un studio de son veut pouvoir restaurer une session effacée ; une réplique sur un second hôte ne suffit pas) et **Ouverture des inscriptions** (une association, un pic de cinq unités, un budget plafonné).

En fin de saison, le bilan affiche la trésorerie, la marge du catalogue, le meilleur témoignage et la principale promesse manquée. Objectif de découverte : avoir livré un projet sur mesure, avoir au moins un abonné actif et finir avec une trésorerie positive. La partie reste ouverte ensuite.

Le plan de la salle est en 2D et se joue entièrement au clavier, sans WebGL. Les réglages (prix, durées, cohortes) sont dans `src/content/tycoon.ts`.

## Comment jouer à l'ancienne carrière (mode idle)

Tu démarres dans un garage avec une étagère et une prise. Clique pour traiter des requêtes, achète du matériel, agrandis ton installation palier après palier, et laisse tourner : ton datacenter gagne de l'argent pendant ton absence.

Une partie infinie inspirée des jeux incrémentaux :

- **Clic** : chaque clic sur le matériel de la vue 3D (ou sur « Traiter une requête ») rapporte de l'argent.
- **Matériel** : du microserveur à la grille neuronale, sept machines qui produisent en continu. Achat ×1, ×10, ×100 ou Max ; le prix de chaque machine augmente de 15 % à chaque achat.
- **Améliorations** : multiplicateurs de clic, de production globale ou par machine, et gains d'efficacité. Elles se débloquent au fil de la partie.
- **Infrastructure** : électricité, liaison opérateur et refroidissement. Quand une ressource sature, toute la production est multipliée par le même facteur `min(1, capacité / demande)`. Des baies 42U ajoutent de la place.
- **Paliers** : Garage, Première baie, Local loué, Salle serveur, Immeuble technique, Campus. Chaque palier agrandit la pièce en 3D et débloque du matériel.
- **Pics de trafic** : un paquet orange apparaît de temps en temps. Saisis-le pour un rush (production ×5 pendant 30 s) ou un contrat éclair.
- **Pannes** : à partir de la première baie, la climatisation, le disjoncteur ou la fibre lâchent parfois. La capacité touchée chute : clique 15 fois sur le gyrophare rouge (ou sur « Réparer »), sinon le technicien d'astreinte répare en 5 minutes, ce qui limite la perte pendant ton absence.
- **Énergie** : une journée de jeu dure 24 minutes. La facture d'électricité dépend de l'heure (heures creuses, pleines, pointe) ; des panneaux solaires et des batteries l'allègent. L'onglet Statistiques montre la production, la facture et les pannes des dernières heures.
- **Équipe** (dès la première baie) : techniciens (pannes plus courtes et plus rares), opérateurs (une requête par seconde chacun) et commerciaux (contrats mieux payés, une offre de plus). Chacun coûte un salaire par seconde ; si le solde tombe à zéro, l'équipe s'arrête jusqu'à ce que la caisse couvre 2 minutes de salaires.
- **Clients et SLA** : de nouvelles offres toutes les 10 minutes. Un contrat occupe du débit réseau et rapporte un revenu fixe pendant 15 à 45 minutes. Pendant une panne ou une saturation, il paie moitié moins ; si la disponibilité atteint 99,9 % à la fin, une prime de 25 % du revenu prévu est versée.
- **Revente** : le mode « Revendre » rend 50 % du prix des dernières unités achetées, pour faire de la place à du matériel plus rentable.
- **Succès** : chacun ajoute 1 % de production.
- **Levée de fonds** : après 1 milliard d'euros gagnés, repars de zéro avec des investisseurs (+2 % de production chacun).
- **Hors ligne** : la production continue pendant ton absence, plafonnée à 8 heures.
- **Guide et sons** : un guide de démarrage propose la prochaine étape (il se masque et se réactive dans l'onglet Système). Les sons sont synthétisés dans le navigateur ; le bouton « Couper le son » les coupe.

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
npm run build
```

```bash
npm run preview
```

`npm run build` produit le site statique dans `dist/`. `npm run preview` sert ce build sur http://localhost:8080 pour vérification.

La vue 3D utilise WebGL. Sans WebGL, le jeu reste jouable avec le bouton « Traiter une requête ». Dans l'onglet Système, « Qualité 3D réduite » allège le rendu sur les machines modestes.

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

## Où sont mes parties ?

Les parties sont conservées **dans le navigateur** (IndexedDB), ou dans le profil de l'application Linux. Elles ne sont jamais envoyées au serveur.

- Sauvegarde automatique après chaque action, toutes les quelques secondes et quand l'onglet est masqué.
- À la réouverture, le temps écoulé est simulé et un récit résume ce qui s'est passé.
- Un seul onglet écrit à la fois ; les autres sont en lecture seule et prennent le relais quand le premier se ferme.
- Export et import JSON dans l'onglet **Système**. Un fichier invalide est refusé sans toucher à la partie en cours.
- **Ton hébergeur** a sa propre sauvegarde (`tycoon-v1`), son propre verrou d'onglet et son propre export (onglet **Journal**). Chaque décision est enregistrée aussitôt : la partie reprend à la même semaine et au même choix. Un import vérifie le mode, la version et la cohérence de la trésorerie avant toute écriture.
- L'accueil lit les deux sauvegardes sans les modifier et permet d'exporter l'ancienne carrière.

## Mises à jour

Le jeu vérifie s'il existe une nouvelle version : il interroge l'API des releases GitHub au plus une fois toutes les 6 heures, sans envoyer de données de partie. Quand une version plus récente existe, une bannière affiche ses nouveautés, le lien de téléchargement et la commande d'installation. La vérification automatique se désactive dans l'onglet **Système**, qui propose aussi « Vérifier maintenant ».

- **Application Linux** : le bouton « Installer la mise à jour » télécharge le paquet de ta distribution (AppImage, .deb ou Arch), vérifie sa signature minisign avec la clé publique embarquée (`src-tauri/updater-key.pub`), l'installe puis propose de redémarrer. Rien n'est installé sans ton clic. Pour le .deb et Arch, `pkexec` demande le mot de passe administrateur. Sinon, « Télécharger » ouvre la page de la release. Les parties sont conservées.
- **Site hébergé** : le build publie `version.json`. Quand une nouvelle version est déployée, les joueurs voient un bouton « Recharger » ; la partie est sauvegardée avant. Pour mettre à jour une installation Docker construite depuis le dépôt :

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
npx tauri signer generate -w ~/.tauri/idledatalab.key
```

- Contenu de `~/.tauri/idledatalab.key` : secret GitHub `TAURI_SIGNING_PRIVATE_KEY` (Settings, Secrets and variables, Actions).
- Mot de passe choisi : secret `TAURI_SIGNING_PRIVATE_KEY_PASSWORD`.
- Contenu de `~/.tauri/idledatalab.key.pub` (public) : fichier `src-tauri/updater-key.pub` du dépôt.

Le workflow signe alors l'AppImage, le `.deb` et le paquet Arch, et publie `latest.json`. Sans clé, la release est publiée sans mise à jour en un clic. Si la clé privée est perdue, les versions déjà installées ne pourront plus se mettre à jour en un clic : il faudra réinstaller manuellement une version signée avec la nouvelle clé.

Les prochaines fonctionnalités prévues sont décrites dans [`docs/feuille-de-route.md`](docs/feuille-de-route.md).

## Architecture

| Dossier | Rôle |
| --- | --- |
| `src/content/` | Données d'équilibrage de la carrière (`career.ts`) et de la saison Tycoon (`tycoon.ts`). |
| `src/career/` | Moteur pur de la carrière : `advanceCareer`, commandes, sauvegarde. |
| `src/tycoon/` | Moteur pur de « Ton hébergeur » : semaines, devis, réservations, essais, recettes, catalogue, grand livre. |
| `src/scene3d/` | Vue isométrique three.js, chargée à la demande. |
| `src/storage/` | IndexedDB et élection de l'onglet rédacteur. |
| `src/ui/` | Accueil, interfaces React (`career/`, `tycoon/`) et bannière de mise à jour. |
| `tests/` | Tests Vitest : moteurs, équivalence temporelle, sauvegardes, bot d'équilibrage. |
| `src-tauri/` | Application de bureau Tauri. |
| `packaging/` | Icône source et paquet Arch Linux. |
| `docker/` | Configuration nginx de l'image. |

Les moteurs ne dépendent ni de React ni du navigateur. Leur résultat ne dépend pas du découpage du temps : avancer d'une heure d'un coup ou seconde par seconde donne le même état, ce que vérifient les tests.

Le mode Carrière reprend les idées du prototype « réacteur » des débuts : microserveur, grille neuronale, signal amplifié, collecte parallèle, horloge optimisée, réseau synchronisé et gain hors ligne plafonné à 8 heures.

## Licence

IdleDataLab est un logiciel libre distribué sous licence [GNU AGPL v3](LICENSE). Si tu héberges une version modifiée pour d'autres personnes, tu dois leur donner accès à son code source.
