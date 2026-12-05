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

## Lot 2 — Atelier, usine et employés (fait)

- Lieux achetables selon l'argent et les fans : atelier (50 000 €, 1 000 fans), usine (300 000 €, 10 000 fans) ; annonce unique quand un lieu est à portée.
- Recrutement de 3 candidats (Technique, Design, salaire), 4 postes à l'atelier, 8 à l'usine ; licenciement.
- Usine : 2 produits en parallèle, fabrication −20 %, grands projets Console et Supercalculateur.
- Une pièce isométrique par lieu (chaîne de montage à l'usine), employés visibles avec leurs bulles.
- Sauvegarde v2, migration automatique des parties du lot 1.

Équilibrage simulé (bot qui joue parfaitement) : atelier vers la semaine 89, usine vers l'an 4. Un joueur réel ira moins vite.

Limite du lot 2 (après 7 ans, les notes baissaient faute de progression de l'équipe) : traitée par le lot 3.

## Lot 3 — Recherche (fait)

- Points de recherche : bulles R violettes pendant le développement (plus en conception) et chercheurs, rôle à part dès l'atelier, qui produisent chaque semaine.
- Onglet Recherche du bureau : composants (nouveaux chaque année jusqu'à l'an 6), architectures (après les fans), améliorations d'entreprise, formation des employés.
- Recherche d'un composant directement depuis la fenêtre Composants.
- Sauvegarde v3, migration des parties du lot 2 (ce qui était déjà débloqué reste acquis).

Équilibrage simulé sur 10 ans (bot qui achète les composants, recrute un chercheur pour 4 postes et forme les ingénieurs) : notes moyennes de 5 la première année, 8 à 9 en usine ; Console vers l'an 8, Supercalculateur vers l'an 10. Le même bot sans recherche s'effondre (notes sous 3 dès l'an 3) : la recherche est indispensable.

Limite connue : une Console très bien notée relève les attentes pour tous les produits (le record), donc un serveur sorti juste après plafonne vers 6. C'est voulu, mais à surveiller.
