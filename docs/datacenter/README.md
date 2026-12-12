# IdleDataLab · Mode Datacenter

**Statut** — Projet de mode expérimental. La carrière de fabrication reste celle du jeu actuel. Ce dossier regroupe les documents de conception et un modèle de calcul indépendant du jeu.

**Objectif de la saison pilote** — Livrer un concert depuis un garage, transformer l’installation en offre d’hébergement, puis utiliser le même matériel pour honorer deux autres contrats. La décision structurante du premier soir est de financer ou non un second circuit.

## Commencer

Consulter le [dossier illustré de neuf pages](IdleDataLab_Conception.pdf). Pour comparer les deux stratégies, télécharger le [simulateur HTML](IdleDataLab_Simulateur.html) avec le bouton de téléchargement du fichier, puis l’ouvrir localement dans un navigateur avec JavaScript activé. Ce fichier fonctionne hors ligne avec les paramètres de référence intégrés. Les réglages sont temporaires. « Exporter le CSV » donne les douze soldes des deux parcours en centimes.

Un premier essai utile consiste à faire varier la prime de 450 à 410 €. Les deux offres doivent alors terminer à 9 410 €. Rétablir 450 € et augmenter le coût hebdomadaire du serveur B à 5 € produit la même égalité.

## Commencer avec Codex

Ouvrir une branche de travail qui contient ce dossier. Le [prompt du premier lot](PROMPT_CODEX.md) fixe le périmètre, les résultats attendus et les vérifications. Le premier parcours se termine après la signature du devis et la reprise de la sauvegarde à la préparation du concert.

> Dans ce dépôt, lis `docs/datacenter/PROMPT_CODEX.md` et implémente le premier lot du mode Datacenter. Exécute les vérifications et rends le parcours testable sur une branche de travail.

## Fichiers utiles

| Emplacement | Usage |
|---|---|
| [`IdleDataLab_Plan_Codex.md`](IdleDataLab_Plan_Codex.md) | Le plan initial du concert et de la première vente. Ses estimations couvrent ce prototype. Le temps réel dépend de l’expérience, de la réutilisation et des outils. |
| [`02_Ressources.md`](02_Ressources.md) | Les 61 ressources ou lots, groupés par famille, et l’export CSV en texte. |
| [`03_Equilibrage.md`](03_Equilibrage.md) | Les 12 semaines, les règles de versement, les paliers, les écarts et les hypothèses. |
| [`donnees/ressources.csv`](donnees/ressources.csv) | Identifiant stable, lot, type, cible, images, phase, travail à prévoir et critère de validation. |
| [`donnees/progression.csv`](donnees/progression.csv) | Indice, charge, délai et rôle de chaque semaine. |
| [`donnees/reglages.json`](donnees/reglages.json) | Tarifs en centimes, capacités, durées et paramètres de simulation. |
| [`donnees/comptes_centimes.csv`](donnees/comptes_centimes.csv) | Les 24 clôtures de référence. Les colonnes de dépenses indiquent des montants positifs à soustraire. |
| [`donnees/variantes_centimes.csv`](donnees/variantes_centimes.csv) | Les dix comparaisons, avec écart égal à Continuité moins Standard. |
| [`verification/`](verification/) | Modèle de calcul autonome, lanceur et tests. |

Les CSV du dossier utilisent la virgule comme séparateur et l’encodage UTF-8. Le CSV du simulateur utilise le point-virgule pour les tableurs en français. Dans les deux cas, les montants comptables sont exprimés en centimes.

## Reproduire les calculs

Depuis la racine du dépôt, avec Node.js 22 ou plus récent, lancer les commandes suivantes. Aucune installation de dépendances n’est nécessaire.

```bash
node docs/datacenter/verification/simuler.mjs
node --test docs/datacenter/verification/modele.test.mjs
node docs/datacenter/verification/simuler.mjs --json
```

Le lanceur relit `donnees/reglages.json` à chaque exécution. Le PDF, les exports CSV et le simulateur autonome représentent les paramètres d’origine. Conserver une copie de référence pour les 20 tests chiffrés. Une modification des paramètres peut légitimement changer les résultats attendus.

## Ce que couvre le modèle

Le calendrier des trois contrats, les dates de signature et le choix d’un seul public par parcours sont fixes. Les seuils de demande sont fictifs. L’indice de difficulté est indicatif, sans multiplicateur appliqué au prix ni au temps de réflexion. Les deux semaines de répit sont S5 et S10. Les contrats utilisent la charge de S4 et S12 et les délais de S4, S8 et S12. Les autres valeurs de charge et de délai sont des prévisions d’essai.

Le modèle compare deux parcours et leurs variantes, dont une panne non corrigée. Il ne simule ni conversion automatique des clients, ni chantier supplémentaire, ni revenus liés à la disponibilité de la recrue. Le simulateur n’ouvre aucune sauvegarde. Les éléments visuels et sonores sont des spécifications de production. Les modèles, textures et pistes audio ne sont pas inclus.

Les 20 tests couvrent les calculs de référence, dont 512 combinaisons dans le dernier test. Le jeu reste à tester en conditions réelles pour le ressenti, l’accessibilité, le temps jusqu’au premier direct et le comportement des sauvegardes.

## Repères du dépôt

Le [modèle de la scène](../../src/ui/game/scene/sceneModel.ts) décrit un garage de 7 × 6 cases. Conserver le sol abricot `#F4B98A` et les murs bleu-vert `#5F9EA0` et `#4F8B8E`. Les éléments du [décor](../../src/ui/game/scene/parts/Room.tsx) et les [icônes](../../src/ui/common/Icon.tsx) donnent les premiers points de réemploi. Relire la branche en cours avant intégration.
