# Premier lot du mode Datacenter

Implémente le premier parcours jouable de **« Le direct des Docks »** dans `1002-AZ-2001/IdleDataLab`. Travaille sur une branche de développement issue de la révision contenant ce dossier. Inspecte d’abord les instructions du dépôt, l’état de la branche et les tests. Préserve les modifications en cours. Passe ensuite à l’implémentation et vérifie le parcours dans le jeu.

## Résultat attendu

Le joueur ouvre Datacenter, nomme son premier projet, signe un devis et retrouve le même contrat après actualisation. Il peut revenir à sa carrière de fabrication sans perdre le produit en cours.

1. Conserve l’ouverture habituelle du jeu pour une partie existante. Ajoute une entrée « Datacenter » visible et accessible au clavier ainsi qu’un retour « Fabrication ». Lors du changement de mode, termine l’écriture de la partie active et libère sa session. Rouvre le dernier mode choisi après rechargement.
2. Affiche un garage isométrique lisible à 1 280 × 720, avec un fondateur, un bureau, une baie de 8U sur le circuit A et un emplacement libre pour B. Une vue 2D suffit pour ce lot. Réutilise les éléments compatibles du jeu. Affiche la semaine 1 et une trésorerie de 8 000 €.
3. Depuis le bureau, ouvre la demande de diffusion du concert à Rouen. Présente les deux offres, ce que le client attend en cas de coupure, le prix intégral et l’acompte de 40 %. Confirmer la signature une seule fois.
4. Affiche « Préparation » avec le nom du projet, le devis signé, le solde restant dû et la trésorerie. La signature ne clôture pas la semaine. Enregistrer immédiatement le choix. Après rechargement, rester à cette étape et empêcher une deuxième signature.

| Devis | Engagement | Prix | Acompte | Reste dû | Caisse juste après signature |
|---|---|---:|---:|---:|---:|
| Standard | Servir quatre unités en fonctionnement normal | 3 000 € | 1 200 € | 1 800 € | 9 200 € |
| Continuité | Maintenir quatre unités après la perte de A | 4 300 € | 1 720 € | 2 580 € | 9 720 € |

Les charges de 350 € interviennent à la clôture de la semaine. Les essais, la panne réelle dans le scénario, la perception du solde et les abonnements appartiennent aux lots suivants. Termine le premier lot sur un état sauvegardé et jouable, sans commandes factices.

## Intégration dans le dépôt

- Lis le [plan](IdleDataLab_Plan_Codex.md), les [ressources du prototype](02_Ressources.md) et les [règles économiques](03_Equilibrage.md). Vérifie les valeurs dans [reglages.json](donnees/reglages.json). L’unité monétaire du moteur est le centime entier. Ne déduis pas le solde juste après signature d’une ligne de fin de semaine.
- Examine [Root.tsx](../../src/ui/Root.tsx), [GameApp.tsx](../../src/ui/game/GameApp.tsx) et [useGameSession.ts](../../src/ui/game/useGameSession.ts). Ne monte que la session du mode actif. Relie la bannière de mise à jour aux fonctions de sauvegarde et d’export de cette session.
- Isole le moteur Datacenter de l’affichage. Garde son état, ses données et sa validation distincts de la fabrication. Une commande de signature rejouée ou reçue dans la mauvaise phase ne doit jamais recréditer l’acompte. Donne à chaque écriture un identifiant stable par projet et événement.
- Conserve la clé `hardware-v1`, son format et ses parties. Prévois pour Datacenter une clé `tycoon-v1`, un format versionné distinct, un verrou et un canal dédiés. Appuie-toi sur [le stockage](../../src/storage/idb.ts) et [le verrou entre onglets](../../src/storage/writerLock.ts). Un seul onglet peut écrire pour une partie. Valide les imports avant écriture et refuse un fichier de l’autre mode sans altérer la partie.
- Réutilise le [garage 2D](../../src/ui/game/Garage.tsx) et le [modèle de scène](../../src/ui/game/scene/sceneModel.ts) selon leur compatibilité. Garde les libellés en français. Préserve les modes de rendu existants de la fabrication.
- Le [simulateur](verification/modele.mjs) fournit des résultats de comparaison. Il calcule la saison entière. Garde son exécution indépendante de l’application et ne modifie pas les résultats attendus pour faire passer les tests.

## Vérifications avant livraison

Ajoute dans `tests/` des fichiers `*.test.ts` exécutés par la suite du dépôt. Couvre les deux devis, le double clic, la répétition de la commande, la réouverture de la sauvegarde et le rejet d’un import du mauvais mode. Vérifie que le retour en fabrication conserve une partie existante.

Depuis la racine du dépôt, installe les dépendances avec `npm ci` si nécessaire, puis exécute les contrôles suivants.

```bash
node --test docs/datacenter/verification/modele.test.mjs
npm test
npm run typecheck
npm run build
```

Démarre le jeu avec `npm run dev` et teste le parcours dans deux onglets. Signe Continuité, actualise deux fois et retrouve 9 720 € en semaine 1. Vérifie la lecture seule du second onglet, puis le passage de relais après fermeture du premier. Reviens en fabrication et vérifie le produit en cours. Teste aussi Standard sur une partie de test distincte.

Livre un résumé des fichiers modifiés, les commandes réellement exécutées, leurs résultats, les limites éventuelles et une capture du garage si possible. Laisse la branche prête à relire sans fusion, publication de version ni déploiement.
