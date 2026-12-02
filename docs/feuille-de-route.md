# Feuille de route

Les idées retenues pour les prochaines versions, dans l'ordre prévu. Chaque version passe par une PR, la CI, puis une release automatique.

Règles communes à toutes les fonctionnalités :

- Le moteur reste pur et déterministe : même résultat qu'on avance le temps d'un coup ou seconde par seconde, ce que vérifient les tests d'équivalence.
- Le gain hors ligne reste plafonné à 8 heures, et toute pénalité doit être bornée pendant l'absence, comme les pannes réparées par le technicien.
- Les valeurs d'équilibrage vont dans `src/content/`, et le bot d'équilibrage des tests surveille le rythme des paliers.
- Une sauvegarde d'une version précédente doit toujours se charger, grâce à une migration testée.

## 0.5.0 — Énergie, jour/nuit et statistiques (livrée)

- **Cycle jour/nuit** : une journée de jeu dure 24 minutes réelles. La lumière de la scène 3D suit l'heure.
- **Prix de l'électricité variable** : il est cher en journée et moins cher la nuit. La facture devient une dépense de la carrière.
- **Panneaux solaires et batteries** : les panneaux produisent le jour, les batteries stockent pour la nuit et réduisent la facture.
- **Statistiques** : historique sur 24 heures (production, facture, pannes, saturations) dans un onglet Statistiques dédié.

Impact sur le moteur : nouvelles bornes d'intégration à chaque changement d'heure de jeu et à chaque changement d'état de charge des batteries.

## 0.6.0 — Équipe, contrats clients et SLA

- **Équipe à embaucher**, avec un salaire par seconde :
  - techniciens : réparation automatique plus rapide, prévention des pannes ;
  - opérateurs : clics automatiques ;
  - commerciaux : meilleurs contrats.
- **Contrats clients** : des offres à signer, chacune avec un débit, un revenu et un engagement de disponibilité (SLA).
- **SLA** : une prime si le service reste au-dessus de 99,9 % sur la période, une pénalité pendant les pannes et les saturations. Le tableau de bord indique la disponibilité de chaque client.

Impact sur le moteur : la disponibilité est intégrée par segment, comme le débit servi dans la mission.

## 0.7.0 — Recherche

- **Points de R&D** produits par la carrière et par certains bâtiments.
- **Arbre technologique** en quatre branches :
  - efficacité énergétique ;
  - refroidissement (liquide, puis immersion) ;
  - réseau (fibre, peering) ;
  - automatisation (supervision, scripts).
- Les recherches remplacent progressivement les améliorations ponctuelles en fin de partie, et donnent un objectif après le campus.

## 0.8.0 — Nouvelles missions

- **Black Friday** : un pic e-commerce de 48 heures. Il faut tenir la charge sans dépasser le budget.
- **Canicule** : le refroidissement baisse d'heure en heure. Il faut choisir quelles charges délester.
- **Migration de nuit** : déménager des baies vers une nouvelle salle sans couper les clients.
- Le moteur de mission sera généralisé : scénarios décrits par des données, objectifs paramétrables, bonus de carrière par mission.

## 0.9.0 — Version anglaise

- Interface traduisible (fichiers de textes français et anglais), langue choisie dans Système ou d'après le navigateur.
- Nombres, monnaie et dates formatés selon la langue.
- Possibilité d'une édition internationale sous le nom « Rackshift ».

## Plus tard

- **Accessibilité** : vérification complète au clavier et au lecteur d'écran de la carrière, et contraste vérifié.
- **Synchronisation des parties** entre appareils, sans serveur (export ou import par QR code ou fichier).
- **Défis du jour** et **classement** : proposés mais non retenus pour l'instant ; un classement demanderait un serveur.
