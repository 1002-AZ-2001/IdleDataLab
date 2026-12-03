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

## 0.6.0 — Mise à jour sur demande

- **Retrait du mode Mission** : le jeu se concentre sur la carrière. Les bonus et succès de mission déjà gagnés sont conservés.
- **Mise à jour en un clic** dans l'application Linux, seulement quand le joueur la demande :
  - AppImage : téléchargement, vérification de la signature, installation et redémarrage ;
  - paquets .deb et Arch : téléchargement, vérification du SHA-256, puis installation avec `apt` ou `pacman` après saisie du mot de passe administrateur.

## 0.7.0 — Équipe, contrats clients et SLA (en cours)

- **Équipe à embaucher**, avec un salaire par seconde :
  - techniciens : réparation automatique plus rapide, prévention des pannes ;
  - opérateurs : clics automatiques ;
  - commerciaux : meilleurs contrats.
- **Contrats clients** : des offres à signer, chacune avec un débit, un revenu et un engagement de disponibilité (SLA).
- **SLA** : une prime si le service reste au-dessus de 99,9 % sur la période, une pénalité pendant les pannes et les saturations. Le tableau de bord indique la disponibilité de chaque client.

Impact sur le moteur : la disponibilité est intégrée par segment, avec une borne à chaque début ou fin de panne et de saturation.

Règles retenues (valeurs dans `src/content/career.ts`, `TEAM` et `CONTRACTS`) :

- Salaire du k-ième employé d'un rôle : salaire de base × croissance^k ; frais d'embauche de 60 s de salaire ; aucun remboursement au départ.
- Solde à zéro : salaires et effets suspendus, reprise quand le solde couvre 120 s de salaires. Le solde ne devient jamais négatif, même hors ligne.
- Offres renouvelées toutes les 10 min (2 + une par commercial), 3 contrats au plus. Débit demandé : 15 à 40 % du débit des machines ; revenu : environ 10 à 50 % de leur production.
- Service dégradé (panne en cours ou saturation) : le contrat paie 50 % × le facteur de service. Prime de fin de 25 % du revenu prévu si la disponibilité atteint 99,9 %.
- La levée de fonds remet l'équipe et les contrats à zéro.

## 0.8.0 — Recherche

- **Points de R&D** produits par la carrière et par certains bâtiments.
- **Arbre technologique** en quatre branches :
  - efficacité énergétique ;
  - refroidissement (liquide, puis immersion) ;
  - réseau (fibre, peering) ;
  - automatisation (supervision, scripts).
- Les recherches remplacent progressivement les améliorations ponctuelles en fin de partie, et donnent un objectif après le campus.

## 0.9.0 — Version anglaise

- Interface traduisible (fichiers de textes français et anglais), langue choisie dans Système ou d'après le navigateur.
- Nombres, monnaie et dates formatés selon la langue.
- Possibilité d'une édition internationale sous le nom « Rackshift ».

## Plus tard

- **Accessibilité** : vérification complète au clavier et au lecteur d'écran de la carrière, et contraste vérifié.
- **Synchronisation des parties** entre appareils, sans serveur (export ou import par QR code ou fichier).
- **Défis du jour** et **classement** : proposés mais non retenus pour l'instant ; un classement demanderait un serveur.
