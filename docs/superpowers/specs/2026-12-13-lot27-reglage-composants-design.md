# Lot 27 — Réglage Éco / Normal / Perf des composants (0.36.0)

## Intention

Le joueur trouve le système d'effort peu utile : on répartit des crans à somme fixe (2 par emplacement), chaque cran ne change que la Technique de l'emplacement (×0,6 à ×1,3), et le bon choix est toujours le même (tout sur le composant le plus fort). Il veut un choix qui demande de réfléchir, et un écran de composants plus simple.

## Objectifs

1. Chaque emplacement a un réglage parmi **Éco**, **Normal**, **Perf** (plus de total à répartir) :
   - Éco : Technique ×0,8, coût par unité du composant ×0,7 ;
   - Normal : ×1, ×1 ;
   - Perf : Technique ×1,25, coût par unité du composant ×1,3.
2. **Composants clés** : chaque clientèle tient à 2 emplacements, marqués d'une étoile. Perf sur un emplacement clé ajoute 0,4 à la note des testeurs ; Éco en retire 0,4. Le premier testeur le commente.
3. **OS** (logiciel, sans coût par unité) : le réglage multiplie le coût des modules payé à la conception (×0,7 en Éco, ×1,3 en Perf).
4. **Écran plus simple** : cartes de composants compactes, un sélecteur Éco / Normal / Perf par emplacement avec son effet (« Tech +25 % · +30 % €/u »), l'étoile et la raison (« les Joueurs y tiennent »). Plus de pastilles d'effort ni de « Tout l'effort est réparti ».
5. **Sauvegarde** : `GAME_VERSION` 14. Migration 13 → 14 : `effort` devient `tune` (3 crans ou plus → Perf, 1 ou moins → Éco, sinon Normal) ; un produit sans matériel garde `null`.

## Hors périmètre

- Pas de changement des composants, de leurs prix ou de leur Technique de base.
- Pas d'événements pendant le prototype (idée « décisions » non retenue).

## À éviter

- Un réglage dominant : Perf partout doit coûter assez cher pour que la marge baisse ; Éco partout doit faire perdre de la note.
- Casser l'équilibre : avec tout en Normal, les points et les coûts sont exactement ceux de la 0.35 (Normal = l'ancien effort de 2 crans).

## Approches

1. **Réglage par composant (retenu par le joueur).**
2. Priorités du public seules, en gardant les crans : change peu, reste un curseur.
3. Décisions pendant le prototype : le plus interactif, le plus coûteux ; écarté pour ce lot.

## Décisions

- `TUNE` dans `src/content/hardware.ts` : `{ eco: { tech: 0.8, cost: 0.7 }, normal: { tech: 1, cost: 1 }, perf: { tech: 1.25, cost: 1.3 }, review: 0.4 }` ; type `Tune = 'eco' | 'normal' | 'perf'`.
- Préférences des clientèles (ordre de priorité, les 2 premiers présents dans l'architecture sont les emplacements clés ; s'il en manque, on complète dans l'ordre des emplacements de l'architecture) :
  - Bureau : carte mère, stockage, interface, noyau, mémoire, écran, batterie, processeur, E/S ;
  - Joueurs : graphique, son, pilotes, processeur, écran, mémoire ;
  - Créateurs : écran, stockage, interface, graphique, processeur, mémoire ;
  - Entreprises : processeur, E/S, noyau, alimentation, stockage, mémoire, carte mère.
- `Product.effort` est remplacé par `Product.tune: Tune[] | null`. `chooseHardware(s, pid, parts, tune)`. `prefillHardware` garde le réglage du prédécesseur s'il a la même longueur, sinon tout Normal.
- `EFFORT` et `effortTotal` sont retirés ; la migration lit l'ancien `effort` directement.

## Laissé au constructeur

- Textes exacts du commentaire des testeurs et des libellés de l'écran.
- Vérification au robot : tout en Normal = 0.35 ; stratégie « Perf sur les clés, Éco ailleurs » sans explosion de trésorerie.
