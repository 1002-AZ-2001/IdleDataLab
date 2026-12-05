# Feuille de route

Depuis le recentrage, IdleDataLab porte uniquement sur la conception de hardware : architecture, composants, esthétique, sortie et ventes. Les anciens modes (carrière idle 3D, « Ton hébergeur ») sont retirés. Chaque version passe par une PR, la CI, puis une release automatique.

Règles communes :

- Le moteur reste pur et déterministe : une semaine n'est traitée qu'une fois, chaque écriture du grand livre a un identifiant unique, le hasard vient d'une graine fixe.
- Rien n'avance quand le jeu est fermé.
- Les valeurs d'équilibrage vont dans `src/content/hardware.ts`.
- Une sauvegarde d'une version précédente du jeu hardware doit toujours se charger, grâce à une migration testée.

## Lot 1 — Le garage (fait)

- Boucle complète : architecture (PC, Serveur, OS) et clientèle, conception, composants et effort, prototype, esthétique avec aperçu, finitions, quatre testeurs, prix, ventes en barres vertes et rouges, fans, part de marché, rapport de fin de vie.
- Temps continu avec pause et vitesses ×1, ×2, ×4 ; arrêt à chaque décision.
- Composants débloqués chaque année ; Serveur et OS débloqués par les fans.
- Mise à jour et installation automatiques (application Linux) ou rechargement automatique (web), après sauvegarde et compte à rebours.

## Lot 2 — Atelier, usine et employés (prévu)

- Lieux achetables selon le succès : garage, puis atelier, puis usine.
- Employés à partir de l'atelier, avec leurs points de Technique et de Design.
- Plusieurs produits en développement à l'usine.
