# Lot 50 — Argent à court : alerte et redressement

Demande : « Aider une partie en difficulté », puis « Alerte + redressement ». L'attente de fans avant l'usine est un lot séparé. Version 0.57.0, sauvegarde inchangée (v21).

## Constat mesuré

Robots de 1970 à 1982, 16 à 30 parties par profil. « Hasard » choisit tout au hasard, « pressé » dépense tout ce qu'il a, « moyen » fait un bon choix sur 60 %, « sérieux » choisit toujours bien.

- Moyen et sérieux ne passent jamais sous zéro.
- Hasard : 15 parties sur 30 en dette, jusqu'à −52 M€. Pressé : 16 sur 16, jusqu'à −10,9 M€.
- La faillite n'arrive presque jamais : elle n'est pas déclarée tant qu'un contrat est proposé, même impossible à tenir. La dette grossit donc sans fin et sans issue.
- Licencier et prendre des contrats tenables dès 0 € : 46 parties sur 48 remontent, en 6 mois environ. À −5 M€ : 6 sur 11 en cinq ans.

Le jeu ne manque donc pas de moyens de s'en sortir. Il manque un avertissement à temps, et une issue quand c'est trop tard.

## Approches

| Approche | Pour | Contre |
|---|---|---|
| **Alerte + redressement (choisie)** | Traite les deux manques, la partie continue toujours | Un nouveau bandeau et une fenêtre |
| Alerte + prêt | Plus doux | Ne corrige pas des charges trop lourdes |
| Alerte + faillite | Clair | Fait perdre la partie |

## 1. Alerte

- **Quand** : la caisse est sous zéro, ou bien elle couvre moins de 8 semaines de charges fixes (loyer, salaires, entretien, logistique) et le solde moyen des 4 dernières semaines est négatif, hors investissements.
- **Où** : un bandeau sous la barre du haut, à la place des messages. « Argent à court : environ 5 semaines de caisse. » ou « En dette de 1,2 M€. », avec un bouton « Voir quoi faire ».
- Le temps continue. Le bandeau disparaît seul quand la situation s'améliore. Il ne remplit pas la boîte de messages.
- Le bouton ouvre la fenêtre « Argent à court » : les charges de la semaine ligne par ligne, puis jusqu'à trois conseils, le plus rentable d'abord. Chaque conseil a un bouton qui mène au bon onglet :
  - **Salaires** : « Ton équipe coûte 320 k€ par semaine. » → Entreprise.
  - **Contrat** : le mieux payé par semaine parmi ceux que l'équipe peut livrer à temps → Contrats. Absent si aucun n'est tenable ou si aucune place n'est libre.
  - **Entretien et logistique**, s'il y en a → Carrière ou Entreprise.

## 2. Redressement

- **Quand** : la dette dépasse 12 semaines de charges fixes, ou la partie est en faillite au sens actuel.
- **Comment** : la fenêtre « Argent à court » s'ouvre une fois d'elle-même et propose « Demander un redressement ». « Plus tard » la referme, le bandeau permet d'y revenir. Rien n'est jamais imposé. La fenêtre dit tout ce qui est perdu et gardé, puis demande une confirmation.
- **Perdu** : le lieu (retour au garage), l'équipe, les investissements, les routes, les contrats en cours (sans pénalité), un quart des fans, et les projets en développement sauf le plus avancé.
- **Gardé** : produits en vente, gammes, recherche, jalons, succès, filiales, plateformes, bourse, grands chantiers finis. Un chantier en cours est mis en pause.
- **Caisse de départ** : le plus grand de 1,5 M€ et de trois lancements du produit le moins cher. Une écriture « Redressement · dette effacée » garde le grand livre juste. Elle n'est pas comptée comme une vente.
- La fenêtre « Faillite » propose le redressement en premier, avant de recommencer.
- Racheter un lieu après un redressement coûte son prix normal. Aujourd'hui, un second achat du même lieu aurait le même identifiant au grand livre et serait gratuit : l'identifiant devient unique.

## Mesures du prototype

| Robot, 12 ans | Pire caisse sans rien | Pire caisse avec redressement |
|---|---|---|
| Hasard | −47,5 M€ | −4,5 M€, 7 redressements en 16 parties |
| Pressé | −10,9 M€ | −3,4 M€, 42 redressements en 16 parties |

- Réagir à l'alerte suffit : hasard ne passe plus jamais sous zéro, et pressé descend au pire à −0,2 M€. Aucun redressement nécessaire.
- L'alerte ne gêne pas les autres : elle s'affiche moins de 1 % du temps pour moyen et sérieux, soit 0,3 fois par partie au plus.

Dans la réalité aussi, le redressement judiciaire vise une entreprise qui ne peut plus payer ses dettes, laisse l'activité continuer et peut comporter des licenciements ([service-public.gouv.fr](https://entreprendre.service-public.gouv.fr/vosdroits/F37434)). Le jeu simplifie : la dette est effacée, au lieu d'être étalée sur dix ans au plus.

## Hors périmètre

Prêt bancaire, seuil de fans de l'usine, changement des charges ou des prix.

# Plan

## Tâche 1 — Moteur

- `src/content/business.ts` : `DISTRESS = { warnWeeks: 8, netWeeks: 4, offerWeeks: 12, fans: 0.25, launches: 3 }`.
- `src/game/distress.ts` (nouveau, lecture seule) : `fixedCosts(s)`, `cashAlert(s): { debt: number; weeks: number | null } | null`, `cashAdvice(s): { id: 'salaires' | 'contrat' | 'entretien' | 'logistique'; amount: number }[]`.
- `src/game/engine.ts` : `restructureLock(s): string | null`, `restructure(s): Result`, identifiant unique dans `moveTo`.

- [x] `tests/distress.test.ts`, d'abord en échec : pas d'alerte dans une partie neuve ; alerte juste sous 8 semaines avec un solde négatif, pas avec un solde positif ; dette ; conseil de contrat seulement s'il est tenable et qu'une place est libre.
- [x] Redressement refusé juste avant 12 semaines de dette et accepté juste après ; accepté en faillite ; tout ce qui est perdu et gardé ; caisse égale au grand livre ; `validateSave` accepte la partie obtenue depuis l'atelier, l'usine et le campus, avec trois projets en cours, routes, investissements, chantier et bourse.
- [x] Le second achat de l'atelier est payé. Deux redressements dans la même partie fonctionnent.
- [x] Implémenter, suite complète verte, commit.

## Tâche 2 — Interface

- [x] `tests/distress-ui.test.ts`, d'abord en échec : bandeau et son texte ; fenêtre avec charges et conseils ; boutons vers les bons onglets ; redressement absent sous le seuil, confirmation obligatoire ; ouverture automatique une seule fois par passage du seuil ; fenêtre « Faillite » avec les deux choix ; rien d'actif en lecture seule.
- [x] `src/ui/game/CashAlert.tsx` (nouveau : bandeau et fenêtre), branchement dans `GameApp.tsx`, `BankruptDialog` complété. Commit.

## Tâche 3 — Mesures, documentation, version

- [x] Relancer les quatre profils avec le vrai moteur. Cibles : aucune caisse sous −6 M€ avec redressement, alerte au plus 1 % du temps pour moyen et sérieux.
- [x] Vérifier que les robots du lot 47 (10 départs) donnent les mêmes résultats qu'avant.
- [x] Navigateur à 375 et 1280 px : bandeau, fenêtre, confirmation, retour au garage en 3D et en 2D. Zones tactiles de 44 px, aucun débordement.
- [x] CHANGELOG, feuille de route, README si besoin, version 0.57.0, vérifications complètes, relecture, PR.

## Points à surveiller

- Un projet retiré ne doit pas laisser de référence dans la boîte de messages ou les exclusivités.
- Une partie cotée en bourse redescend au garage : l'objectif annuel continue, sans erreur.
- Le bandeau ne doit pas clignoter d'une semaine à l'autre au point de déplacer la scène sur téléphone.
- L'alerte est calculée à chaque semaine : elle ne doit pas relire tout le grand livre d'une partie longue.

# Résultats

| Robot, 30 parties de 12 ans, moteur final | Pire caisse | Redressements |
|---|---|---|
| Hasard | −6,1 M€ | 17 |
| Pressé | −3,4 M€ | 74, dont 7 au plus dans une partie |
| Hasard, en suivant l'alerte | −0,1 M€ | 0 |
| Pressé, en suivant l'alerte | −0,3 M€ | 0 |
| Moyen | −1,0 M€ | 1 |
| Sérieux | +0,8 M€ | 0 |

- Cible de −6 M€ manquée de 0,1 M€ dans une partie au hasard sur 30. Seuil gardé : l'écart vient de la dernière semaine avant le redressement.
- Alerte sous 1 % du temps pour moyen et sérieux. Robot de référence, 10 départs : résultats identiques.
- Écart avec la spec : le bandeau compte en semaines de charges et non de pertes. Avec une perte minuscule, l'autre calcul annonçait des milliers de semaines.
- Ajoutés à la relecture : le guide des premiers pas ne revient pas après un redressement, et le récapitulatif de carrière nomme correctement un lieu racheté.
