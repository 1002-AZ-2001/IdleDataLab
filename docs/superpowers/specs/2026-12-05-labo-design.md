# Labo : concevoir, publier et suivre ses produits

## Intention

Le joueur veut la boucle d'un studio qui conçoit ses consoles : développer du matériel par phases, puis une offre d'hébergement, les publier et voir les ventes monter en barres vertes.

## Approches considérées

- **A. Remplacer les projets clients** : boucle de produits pure. Plus simple, mais la saison v0.8.0 serait perdue.
- **B. Ajouter le labo comme boucle principale, garder les projets comme contrats** : choix du joueur.
- **C. Labo débloqué tard** : fidèle au modèle, mais visible trop tard.

## Conception (B)

- **Produit** : un serveur ou un hébergement, avec un segment, 3 phases d'une semaine et 6 points par phase sur 3 axes (4 au plus par axe).
- **Note** : `max(1, round(10 × Σ max(0, 6 − écart) / 18))`, où l'écart est la somme des écarts absolus à l'attente du marché.
  - Un retour par phase : l'axe le plus éloigné, qui devient ensuite connu.
- **Publication** : prix bas, juste ou premium. Elle ne coûte pas de semaine.
- **Ventes** : calcul déterministe.
  - Demande = marché × courbe(âge) × (note/7)² × demande du prix × notoriété.
  - Un report fractionnaire est enregistré d'une semaine à l'autre.
  - Écritures `pdN:wW:*` uniques ; l'historique compte au plus une entrée par semaine.
- **Serveur** : retiré du catalogue après 16 semaines.
- **Hébergement** : capacité de 12 abonnés par machine. Les départs dépendent de la note.
- **Exclusivité** : un seul chantier à la fois. Pas de projet client pendant le labo, et inversement.
- **Sauvegarde** : version 3. Une partie en version 2 est migrée avec un labo vide.

## Hors périmètre (lots suivants)

Temps continu, hasard, saisons sans fin, arbre de recherche, paliers garage → local → datacenter, prêts, équipe, météo, décoration.
