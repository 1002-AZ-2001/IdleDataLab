# IdleDataLab · Progression et équilibre

## Douze semaines de jeu

| Semaine | Type | Indice / 100 | Requêtes / min | Délai simulé | Décision |
|---:|---|---:|---:|---:|---|
| 1 | Étape | 0 | 300 | 90 s | Signer le devis des Docks |
| 2 | Étape | 2 | 305 | 89 s | Installer le ou les serveurs |
| 3 | Étape | 9 | 317 | 86 s | Essayer la charge ou la reprise |
| 4 | Jalon | 33 | 367 | 75 s | Diffuser le concert |
| 5 | Répit | 15 | 330 | 83 s | Publier une offre et vendre |
| 6 | Étape | 43 | 386 | 71 s | Préparer la copie du studio |
| 7 | Étape | 57 | 414 | 64 s | Répéter la restauration |
| 8 | Jalon | 85 | 470 | 52 s | Restaurer le fichier effacé |
| 9 | Étape | 82 | 463 | 53 s | Traiter le support et renouveler |
| 10 | Répit | 76 | 453 | 56 s | Réserver la capacité du pic |
| 11 | Étape | 98 | 495 | 46 s | Répéter l’ouverture du site |
| 12 | Jalon | 100 | 500 | 45 s | Ouvrir les inscriptions |

**Courbe en S** · 0 → 2 → 9 → 33 → 15 → 43 → 57 → 85 → 82 → 76 → 98 → 100. Les jalons sont en semaines 4, 8 et 12. Les semaines 5 et 10 servent de répit. Le délai mesure la performance du système simulé. Le joueur peut toujours réfléchir sans limite.

Les deux hausses les plus marquées valent 28 points, de 5 à 6 et de 7 à 8. Entre étapes ordinaires, le plus gros changement survient de 6 à 7, avec 386 à 414 requêtes par minute (+7 % arrondis) et 71 à 64 secondes (−10 % arrondis). Aucune alerte automatique sur cette courbe. Faire essayer les semaines 1, 6 et 12, puis observer en particulier la compréhension de la restauration.

Les indicateurs intermédiaires servent à visualiser un banc d’essai. Seuls les contrôles ci-dessous déclenchent un versement. Une unité de calcul représente ici 100 requêtes/min fictives. Arrondir au supérieur pour le concert et les inscriptions. Le studio vérifie un fichier sur une cible distincte, sans réservation de calcul supplémentaire.

## Règles des parcours de référence

1. **S1 à S4 · Concert.** Voir le plan initial pour la préparation. Le concert demande 4 unités. Standard choisit trois jetons Capacité, la baie A et l’essai de charge. Continuité choisit un jeton Capacité, deux Fiabilité et une reprise sur A+B en 60 secondes pour 75 permises. Encaisser l’acompte en S1 et le solde au début de S4. Toujours imputer 350 € à la clôture de chaque semaine, y compris S4. Le matériel du direct libère ses réservations après la diffusion.

2. **S5 · Catalogue.** Comparer deux parcours vendant une seule offre à la fois. Trois associations à 90 € par semaine occupent trois unités sur A. Deux organisateurs à 150 € demandent une référence de continuité validée et occupent deux unités sur chacun des deux hôtes. Six unités par serveur. Toutes les ventes remplissent la cohorte disponible dans le scénario de référence. Les abonnements sont payés en fin de semaine.

3. **S6 à S8 · Studio.** Le fondateur achète un NAS à 700 € et une cible distincte à 450 €. La répétition ramène la restauration de 68 à 48 secondes. Vérifier la lisibilité et un délai de 52 secondes maximum. Le test porte sur un volume de simulation isolé. Verser 1 600 € en cas de réussite. En cas d’échec, proposer une correction, dont le produit éventuel reste hors de la simulation.

4. **S9 · Support.** Après S5 à S8, traiter jusqu’à trois tickets. Le fondateur suffit. Une recrue facultative coûte 120 € à chaque clôture de S9 à S12 et libère le fondateur, sans revenu supplémentaire modélisé. Sans résolution, facturer la semaine de grâce S9 puis libérer les places avant S10. Sinon, renouveler pour S9 à S12. Mesurer les clients actifs à la fin de la dernière semaine servie, avant la prochaine échéance.

5. **S10 à S12 · Inscriptions.** Réserver en S10 et payer en S12 jusqu’à deux unités temporaires. Avec cinq unités demandées et les abonnements conservés, Standard loue deux unités simples à 200 € et Continuité une unité protégée à 250 €. Une unité protégée couvre aussi la perte de A. La charge préparée est suffisante pour les cinq unités dans ce scénario. La base vaut 1 600 €. La prime de 450 € exige une référence de continuité, une reprise validée en 40 secondes sur un maximum de 45 et un devis sous le plafond de 2 100 € inclus. Sans répétition, 60 secondes. Si la prime dépasse le plafond, seul le tarif de base est proposé. Si la capacité manque, aucun versement final.

## Résultats en euros

| Situation | Standard | Continuité | Écart C − S |
|---|---:|---:|---:|
| Référence | 9 410 | 9 450 | 40 |
| Sans prime | 9 410 | 9 000 | -410 |
| Test de reprise final omis | 9 410 | 9 000 | -410 |
| Surcoût B de 10 € par semaine | 9 410 | 9 370 | -40 |
| Sans location | 8 210 | 7 650 | -560 |
| Sans support | 9 000 | 8 800 | -200 |
| Sans copie du studio | 8 260 | 8 300 | 40 |
| Restauration non répétée | 7 810 | 7 850 | 40 |
| Recrue en S9 | 8 930 | 8 970 | 40 |
| Échec du secours au concert | 9 410 | 5 550 | -3 860 |

À huit semaines de ventes, la continuité gagne 240 € de plus en abonnements et économise 150 € en location. Son désavantage initial de 800 € tombe à 410 €. La prime de 450 € lui laisse 40 € d’avance. Cinq euros par semaine sur le serveur B, facturés uniquement de S5 à S12, annulent cette avance. Les tarifs du studio, des inscriptions et de la location sont des hypothèses pour essais.

La référence suppose zéro charge variable supplémentaire et aucune embauche. Les quatre événements financiers principaux sont l’acompte, le solde du concert, la livraison du studio et les inscriptions. Les clients ne se reportent jamais automatiquement vers un autre tarif. Le scénario de panne conserve le choix des organisateurs même si la référence manque. Il mesure le coût de cette décision sans simuler une réorientation commerciale. Le seuil de découverte requiert un concert livré au moins au niveau standard, un abonné actif et une trésorerie positive.

## Export CSV

```csv
semaine,rythme,indice,picParMinute,delaiSecondes,action,role
1,Étape,0,300,90,Signer le devis des Docks,Test indicatif sans facturation
2,Étape,2,305,89,Installer le ou les serveurs,Test indicatif sans facturation
3,Étape,9,317,86,Essayer la charge ou la reprise,Test indicatif sans facturation
4,Jalon,33,367,75,Diffuser le concert,4 unités de calcul et maintien optionnel du direct
5,Répit,15,330,83,Publier une offre et vendre,Test indicatif sans facturation
6,Étape,43,386,71,Préparer la copie du studio,Test indicatif sans facturation
7,Étape,57,414,64,Répéter la restauration,Test indicatif sans facturation
8,Jalon,85,470,52,Restaurer le fichier effacé,Restauration en 52 s ou moins sur le stockage isolé
9,Étape,82,463,53,Traiter le support et renouveler,Test indicatif sans facturation
10,Répit,76,453,56,Réserver la capacité du pic,Test indicatif sans facturation
11,Étape,98,495,46,Répéter l’ouverture du site,Test indicatif sans facturation
12,Jalon,100,500,45,Ouvrir les inscriptions,5 unités de calcul et reprise facultative en 45 s ou moins
```
