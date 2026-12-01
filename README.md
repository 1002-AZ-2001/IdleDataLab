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
