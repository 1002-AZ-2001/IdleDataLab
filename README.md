# IdleDataLab

Jeu idle de gestion de datacenter, en solo et en français, jouable dans un navigateur et auto-hébergeable.

Tu démarres dans un garage avec une baie 12U, un switch et un serveur d'occasion. Tu héberges des clients, tu observes la demande, tu planifies les travaux… et le site continue de tourner quand l'onglet est fermé.

## Le scénario : le week-end du tournoi

- Départ vendredi 18:00, bilan lundi 07:00 (61 h de jeu).
- **Une seconde réelle = une minute de jeu**, soit 61 minutes réelles pour le week-end complet.
- L'horloge ne démarre qu'à ta demande, une fois le serveur installé et le contrat gaming signé.
- « Avancer jusqu'au prochain événement » saute directement au prochain fait marquant, avec les mêmes règles de simulation.

Trois clients :

| Client | Travail | Paiement |
| --- | --- | --- |
| Communauté gaming | Service continu (4 unités de calcul, 8 pendant le tournoi samedi 20 h–22 h) | 2 €/h servie au prorata + 80 € si le tournoi est servi à 100 % |
| Studio photo | 378 Go à 420 Mbit/s, départ samedi 20 h, dimanche 02 h ou 05 h | 110 € si livré avant dimanche 07 h |
| Studio d'animation | Rendu de 16 unités-heures sur le calcul libre | 40 € si fini avant dimanche 18 h |

**Le dilemme** : samedi à 20 h, le tournoi (720 Mbit/s) et la sauvegarde (420 Mbit/s) demandent ensemble 1 140 Mbit/s sur une liaison de 1 000. Deux stratégies gagnent :

- **Planning** : décaler la sauvegarde à dimanche 02 h → bénéfice de 249,76 €.
- **Investissement** : passer la liaison à 2 500 Mbit/s (100 €) → bénéfice de 149,76 €.

« Essayer sur mon planning » montre l'effet d'un choix (bénéfice prévu, prime, saturation) avant de le confirmer.

Lundi 07:00, trois objectifs sont vérifiés : tournoi servi à 100 %, sauvegarde livrée à temps, bénéfice positif.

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

`npm run build` produit le site statique dans `dist/`. `npm run preview` sert ce build sur http://localhost:8080 pour vérification (ce n'est pas un serveur de production).

Option de développement : ajoute `?vitesse=60` à l'URL pour qu'une seconde réelle vaille une heure de jeu (de 1 à 3600).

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

### Derrière un reverse proxy

Le site est entièrement statique : n'importe quel reverse proxy convient. Exemple de Caddyfile :

```
jeu.example.org {
    reverse_proxy 127.0.0.1:8080
}
```

Sers le jeu en **HTTPS** si possible : la coordination entre onglets utilise alors la Web Locks API, réservée aux contextes sécurisés. En HTTP simple (hors `localhost`), le jeu bascule sur un verrou de secours dans `localStorage`.

## Version Linux de bureau (Debian/Ubuntu, Arch)

Chaque release fournit une application de bureau native construite avec [Tauri](https://tauri.app) : une fenêtre légère qui utilise le moteur WebKitGTK du système. La partie est conservée dans `~/.local/share/io.idledatalab.game`.

Télécharge les fichiers depuis la page **Releases** du dépôt, puis vérifie-les :

```bash
sha256sum -c SHA256SUMS --ignore-missing
```

Debian 13+ ou Ubuntu 24.04+ (paquet `idle-data-lab`) :

```bash
sudo apt install ./IdleDataLab_0.1.0_amd64.deb
```

Arch Linux (paquet `idledatalab`) :

```bash
sudo pacman -U idledatalab-0.1.0-1-x86_64.pkg.tar.zst
```

Le jeu apparaît ensuite dans le menu des applications (catégorie Jeux) ou se lance avec `idledatalab`.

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

Le paquet est créé dans `src-tauri/target/release/bundle/deb/`. Le paquet Arch se construit à partir de ce `.deb` dans un conteneur Arch (voir `packaging/arch/build.sh`) :

```bash
docker run --rm -v "$PWD:/src" -w /src archlinux:base-devel bash packaging/arch/build.sh src-tauri/target/release/bundle/deb/IdleDataLab_0.1.0_amd64.deb out
```

## Publier une version

Le workflow `.github/workflows/release.yml` tourne à chaque push sur `main`. Si la version de `package.json` n'a pas encore de tag `vX.Y.Z`, il teste, construit le `.deb`, le paquet Arch et l'archive du site, crée le tag sur le commit testé puis la release avec ses fichiers et `SHA256SUMS`.

Pour publier : augmente la version dans `package.json` **et** `src-tauri/Cargo.toml` (le workflow vérifie qu'elles sont identiques), puis fusionne sur `main`.

## Où est ma partie ?

L'hébergement du site et la sauvegarde du joueur sont indépendants : la partie est conservée **dans ton navigateur** (IndexedDB), pas sur le serveur.

- Sauvegarde automatique après chaque action confirmée, toutes les 10 secondes et quand l'onglet est masqué.
- À la réouverture, le temps réel écoulé est simulé (borné à lundi 07:00) et un récit « Pendant ton absence… » résume ce qui s'est passé.
- Un seul onglet écrit à la fois ; les autres sont en lecture seule et prennent le relais quand le premier se ferme.
- Menu **Partie** : export JSON, import (le fichier est validé avant de remplacer quoi que ce soit) et nouvelle partie.

Pour changer de navigateur ou d'appareil, exporte puis importe la sauvegarde.

## Architecture

| Dossier | Rôle |
| --- | --- |
| `src/content/` | Scénario, catalogue, contrats, tarifs et profil horaire. Toutes les valeurs d'équilibrage sont ici. |
| `src/game/` | Moteur pur : état, commandes du joueur, `advanceTo(state, target)`, prévision et bilan. Aucun accès à React, au navigateur ni à l'heure système. |
| `src/storage/` | Format de sauvegarde versionné, validation, reprise après absence, IndexedDB, élection de l'onglet rédacteur. |
| `src/ui/` | Interface React : baie, planning SVG, contrats, boutique, journal, bilan. |
| `tests/` | Tests Vitest du moteur, des commandes, de la reprise et de l'import. |
| `docker/` | Configuration nginx de l'image. |
| `src-tauri/` | Application de bureau Tauri (fenêtre native). |
| `packaging/` | Icône source et paquet Arch Linux. |
| `.github/workflows/` | CI sur les PR et publication des releases. |

Le même moteur sert à la partie visible, au retour après absence et à la prévision (qui travaille sur une copie de l'état). La simulation avance par intervalles bornés par les changements de demande, les débuts et fins de tâches, les échéances et la fin du scénario.

Règles de partage :

- **Réseau** : toutes les demandes actives sont multipliées par le même facteur `min(1, capacité / demandeTotale)`.
- **Calcul** : le gaming est servi en premier, le rendu prend le reliquat (4 unités au maximum).

## Ce que vérifient les tests

- Prévision du samedi : pic de 1 140 Mbit/s, dépassement de 140, débit servi plafonné à 1 000.
- Les deux stratégies gagnantes, avec énergie à 2,24 € et bénéfices de 249,76 € et 149,76 €.
- Livraison exacte à dimanche 07:00, payée une seule fois.
- Rendu en pause pendant le tournoi et reprise exacte à 22 h.
- Placement impossible sans unités contiguës, fonds insuffisants, essais annulés sans effet.
- Équivalence entre une avance unique, un découpage arbitraire, des sauts et une fermeture d'onglet.
- Réouverture immédiate et deux onglets sans double paiement ; import invalide sans perte.

## Limites de cette première version

- Un seul scénario (une baie, trois clients). Refroidissement détaillé, onduleurs, équipes, salles multiples et migrations sont prévus pour la suite.
- Pas de synchronisation entre appareils : utilise l'export/import.
- Les appareils installés restent allumés.
