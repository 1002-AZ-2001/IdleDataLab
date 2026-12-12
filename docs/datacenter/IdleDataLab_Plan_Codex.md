# IdleDataLab · Le direct des Docks

**Plan de développement pour Codex** · Mode Datacenter · Prototype jouable · 12 décembre 2026

Dans un garage de Rouen, tu dois assurer la diffusion d’un concert. Une seule machine suffit pour le direct. Une seconde, sur une alimentation différente, permet de promettre la continuité. Le soir du concert, la coupure du circuit A révèle la valeur de ta décision. Après le bilan, les machines restent dans la salle et peuvent accueillir tes premiers abonnés.

**But du prototype** — Un nouveau joueur doit pouvoir livrer le concert en 3 à 5 minutes, expliquer la conséquence de son choix, puis signer un premier abonnement. Cette durée est un objectif à mesurer.

## 1. Première consigne à donner à Codex

> Dans le dépôt `1002-AZ-2001/IdleDataLab`, développe le premier lot de ce plan sur une branche de travail. Inspecte d’abord la révision ouverte, les consignes du dépôt et les tests existants. Préserve le travail en cours et la carrière de fabrication de matériel.
>
> Ajoute un accès « Datacenter » depuis le jeu et un retour au mode actuel. Dans le nouveau mode, affiche un garage, 8 000 €, la semaine 1, une baie de 8U sur A et la demande « Le direct des Docks ». Présente les deux devis et leur acompte. Dès la signature, enregistre le choix et la nouvelle trésorerie. Après rechargement, reprends à la préparation avec le même solde. Une vue 2D simple suffit pour ce lot.
>
> Monte uniquement la session du mode actif. Utilise une clé, un format d’export, un verrou et un canal distincts pour le mode Datacenter. Garde la possibilité de sauvegarder et d’exporter avant une mise à jour. Teste les deux devis, les doubles clics, le rechargement, deux onglets et le retour à la partie de fabrication.
>
> Exécute les contrôles de la section 5. Rends le parcours testable avec les commandes locales, les fichiers modifiés, les résultats obtenus, une capture du garage si possible et les limites observées. Ne publie rien.

**Vérification en une minute** — Ouvrir Datacenter, signer le devis Continuité, constater 9 720 €, actualiser deux fois et retrouver exactement 9 720 €. Revenir à la fabrication et vérifier que le produit en cours est intact.

## 2. Développement par lots

Le chiffrage de départ porte sur le prototype navigateur. Il représente un ordre de grandeur de travail de développement et de vérification. La durée réelle dépend de l’expérience, de la réutilisation du code et des outils. Le temps de calcul de Codex et le temps personnel à y consacrer restent à mesurer.

| Lot | Travail à confier à Codex | Critère de fin | Repère |
| --- | --- | --- | ---: |
| 1 | Isoler la session, créer le garage et gérer la signature | Recharger conserve l’acompte et les deux carrières restent indépendantes | 8 h |
| 2 | Programmer les trois phases, les emplacements et la coupure | À charge identique, la configuration A+B testée maintient le direct après la coupure de A | 12 h |
| 3 | Relier la mission au bilan et au catalogue | Le joueur lit le résultat, nomme une offre, fixe son tarif et voit la place occupée par son premier abonné | 8 h |
| 4 | Animer le garage isométrique et sonoriser les événements | Le départ du fondateur vers la baie, la coupure et la reprise sont lisibles, y compris sans son | 9 h |
| 5 | Faire essayer les parcours, corriger les blocages et retester | Les deux formules sont jouables au clavier, en 2D et en 3D. Aucune facture ne se répète | 9 h |
| 6 | Préparer la version web auto-hébergeable et contrôler la compatibilité bureau | La version compilée reprend la partie. Les plateformes réellement essayées sont consignées | 5 h |
| | **Total indicatif** | **Prototype limité au concert et à une première vente** | **51 h** |

### Exemple de calendrier sans échéance

La base de 10 h par semaine sert uniquement à visualiser l’ordre des travaux. On peut enchaîner les lots dès que les vérifications passent.

| Semaine de travail | Répartition | Résultat à regarder |
| --- | --- | --- |
| 1 | Lot 1 · 8 h, début du lot 2 · 2 h | Les deux devis sont disponibles et la sauvegarde reprend au bon choix |
| 2 | Fin du lot 2 · 10 h | Une panne simulée distingue une installation compacte d’une installation avec secours |
| 3 | Lot 3 · 8 h, début du lot 4 · 2 h | Premier parcours complet, du devis au premier abonné |
| 4 | Fin du lot 4 · 7 h, début du lot 5 · 3 h | La salle et les compteurs expliquent le résultat sans ouvrir de fiche technique |
| 5 | Fin du lot 5 · 6 h, début du lot 6 · 4 h | Les défauts observés en partie sont corrigés et la version web est prête à vérifier |
| 6 | Fin du lot 6 · 1 h | Dernier essai de reprise et compte rendu de compatibilité |

## 3. Règles à implémenter pour le concert

Les semaines ci-dessous se déroulent **dans le jeu**. Les prix et les durées sont des réglages de départ fictifs, à regrouper dans les données du scénario.

1. **Devis.** Nommer le projet. Choisir Standard à 3 000 € ou Continuité à 4 300 €. Encaisser 40 % à la signature. Le direct demande quatre unités de charge. Seule la formule Continuité engage le joueur à maintenir ces quatre unités après la perte du circuit A.
2. **Préparation, semaine 1.** Répartir trois jetons entre Capacité et Fiabilité. La charge préparée vaut trois plus les jetons Capacité. Les jetons Fiabilité donnent des points de finition. Afficher la demande et les conséquences avant validation.
3. **Installation, semaine 2.** Le plan compact ajoute un serveur 2U à 1 200 € dans la baie A. Le plan de secours installe un serveur sur A, une baie sur B à 900 € et un second serveur sur B, soit 3 300 €. Un serveur fournit six unités. En mode protégé, réserver la même charge sur les deux hôtes.
4. **Essais, semaine 3.** L’essai de charge prépare une unité de plus dans la limite physique. L’essai de reprise valide la bascule si le matériel le permet et ajoute un point de finition, plafonné à trois. Un changement de circuit invalide le résultat précédent. Une simulation seule ne verse rien et ne consomme aucune semaine supplémentaire.
5. **Direct, début de semaine 4.** Mesurer la capacité normale puis couper A. La charge servie dépend du minimum entre la préparation et la capacité physique utilisable. Encaisser le solde correspondant au résultat. Si le service de base échoue, garder le solde en attente et proposer une correction. Le bilan libère les réservations temporaires et donne une note sur dix. Compter quatre points pour le service de base, trois pour la promesse intégralement tenue et jusqu’à trois pour la finition. Expliquer le résultat par un fait observé pendant le direct.
6. **Catalogue.** Donner un nom et un tarif à l’offre. Tester trois associations jusqu’à 90 €/semaine chacune et deux organisateurs jusqu’à 150 €/semaine chacun avec une référence de continuité validée. Chaque abonné occupe une unité sur chaque hôte nécessaire. Afficher les refus pour prix, référence ou capacité. Facturer les semaines effectivement servies.

Chaque phase de travail dure de 6 à 10 secondes à vitesse normale. Le joueur peut accélérer. Les choix, les semaines facturées et les paiements restent identiques. Le temps s’arrête pendant les décisions et à la fermeture du jeu.

## 4. Résultats attendus des tests

Ces montants servent à vérifier le futur moteur. Ils incluent trois semaines de charges fixes à 350 € et excluent les coûts variables et abonnements. L’acompte est compris dans le prix du contrat.

| Scénario | Acompte | Matériel | Solde client | Caisse au bilan |
| --- | ---: | ---: | ---: | ---: |
| Standard, un serveur sur A, direct réussi | 1 200 € | 1 200 € | 1 800 € | **8 750 €** |
| Continuité, A+B, reprise validée | 1 720 € | 3 300 € | 2 580 € | **7 950 €** |
| Continuité, A+B, direct assuré mais reprise non validée | 1 720 € | 3 300 € | 1 280 € | **6 650 €** |

**Décision à observer en test** — Le secours coûte 2 100 € de plus et rapporte 1 300 € de plus au concert. Il reste donc 800 € à récupérer. Si le joueur vend une seule offre, trois associations à 90 € rapportent 270 € par semaine, contre 300 € pour deux organisateurs à 150 €. Avec huit semaines intégralement facturées et des coûts variables égaux, l’écart de trésorerie reste de 560 € en faveur du compact. Tester un deuxième contrat qui valorise la continuité avant de modifier les tarifs.

### Parcours à automatiser

- [ ] Trois jetons Capacité, plan compact, essai de charge. Le direct passe, la coupure arrête le service et le devis Standard est payé intégralement. Note attendue de 7/10.
- [ ] Un jeton Capacité, deux Fiabilité, plan A+B, essai de reprise. Quatre unités restent servies après la coupure et la finition atteint trois points. Note attendue de 10/10 pour le devis Continuité.
- [ ] Deux serveurs sur A. La coupure laisse zéro unité. Une ancienne preuve de reprise ne doit plus être valide.
- [ ] Sauvegarde avant le direct, réouverture huit heures plus tard, double clic sur le bilan et second onglet. Une seule facture est comptabilisée.
- [ ] Préremplir cinq unités sur un hôte de six. Deux clients admissibles demandent chacun une unité. Accepter le premier et expliquer au second le manque de place.
- [ ] Importer une sauvegarde dans le mauvais mode. Refuser avant écriture et conserver la partie active.

## 5. Repères techniques et vérifications

La branche `main` consultée déclare la version `0.25.0`. Relire la branche de travail avant modification. Les liens ci-dessous renvoient au code existant.

| Point d’entrée | Consigne |
| --- | --- |
| [Racine de l’interface](https://github.com/1002-AZ-2001/IdleDataLab/blob/main/src/ui/Root.tsx) | La racine monte actuellement `GameApp` avec `useGameSession`. Séparer les composants de session et transmettre à la bannière les fonctions du mode actif |
| [Session et écriture](https://github.com/1002-AZ-2001/IdleDataLab/blob/main/src/ui/game/useGameSession.ts) | Conserver `hardware-v1`. Créer par exemple `tycoon-v1`, `idledatalab-tycoon-writer` et `idledatalab-tycoon` pour la nouvelle session |
| [Sauvegardes](https://github.com/1002-AZ-2001/IdleDataLab/blob/main/src/game/save.ts) et [stockage](https://github.com/1002-AZ-2001/IdleDataLab/blob/main/src/storage/idb.ts) | Valider le format et la version avant import. Enregistrer en centimes et identifier chaque écriture par projet, événement et semaine |
| [Garage 2D](https://github.com/1002-AZ-2001/IdleDataLab/blob/main/src/ui/game/Garage.tsx) et [scène 3D](https://github.com/1002-AZ-2001/IdleDataLab/blob/main/src/ui/game/scene/Scene3D.tsx) | Réutiliser les éléments compatibles. Les deux vues affichent le même état du moteur. Prévoir un cadrage fixe dans Datacenter et un parcours clavier à 1 280 × 720 |
| [Scripts du dépôt](https://github.com/1002-AZ-2001/IdleDataLab/blob/main/package.json) et [construction du conteneur](https://github.com/1002-AZ-2001/IdleDataLab/blob/main/Dockerfile) | Garder les commandes existantes. Relever les erreurs déjà présentes avant de commencer les changements |

Depuis la racine du dépôt, initialiser les dépendances dans la copie de travail puis lancer le jeu.

```bash
npm ci
npm run dev
```

Effectuer les contrôles suivants à la fin de chaque lot.

```bash
npm test
npm run typecheck
npm run build
```

Au dernier lot, essayer le site compilé avec `npm run preview`, puis arrêter la prévisualisation avant de tester `docker compose up -d --build` dans un environnement local dédié. Les deux utilisent par défaut le port 8080. Vérifier la reprise après actualisation et consigner séparément les essais sur ordinateur. Une compilation web ne valide pas à elle seule une version de bureau.

## 6. Après le prototype

Aucune date butoir. Garder la suite de la saison hors du chiffrage initial et réestimer les lots après les premiers essais.

1. **Bande de nuit** — Le studio demande de restaurer un fichier effacé. Le joueur découvre la différence entre un service redondant et une copie restaurable.
2. **Ouverture des inscriptions** — L’association annonce un pic de charge. Les places déjà vendues limitent le devis que le joueur peut accepter.
3. **Saison de douze semaines** — Ajouter le support, le renouvellement des abonnements, la première recrue et les modèles réutilisables. Vérifier les deux parcours jusqu’au bilan.
4. **Extension du site** — Débloquer de nouvelles salles puis le campus quand la capacité, les contrats et le coût de l’équipe justifient un déménagement.
