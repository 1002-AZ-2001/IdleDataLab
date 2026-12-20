# Lot 36 — Grands chantiers (0.44.0)

## Intention

L'audit montre une fin de partie sans enjeu : en 2020, le robot a 16,8 Md€ et gagne environ 195 M€ par semaine, sans rien à acheter (les investissements plafonnent à 600 M€). L'utilisateur veut de **grosses dépenses dans la même partie** (pas de prestige/remise à zéro), au rendu **mixte** : un effet utile qui ne multiplie pas les revenus, plus du prestige.

## Objectifs

- 6 **grands chantiers** de plusieurs milliards, **payés chaque semaine** pendant 1 à 3 ans (option B validée), avec barre d'avancement, pause possible, effet à la fin.
- Chacun apporte un effet de jeu modéré (jamais un bonus direct de ventes) et des fans.
- 3 jalons d'héritage : 1, 3 et 6 chantiers terminés.
- Section « Grands chantiers » dans l'onglet Carrière.

## Non-objectifs

- Remise à zéro / prestige (écarté par l'utilisateur).
- Nouveau bâtiment 3D (suite possible).
- Réglage fin de l'économie générale (lot 38).

## Anti-objectifs

- Un chantier qui ruine la partie : jamais de dette, un versement impossible met le chantier en pause.
- Un chantier qui relance l'emballement des revenus (pas d'effet `sales`).
- Une statistique ou une sauvegarde cassée par les versements (grand livre archivé du lot 34).

## Approches

- A. Nouveaux investissements achetés d'un coup — simple, mais pas de chantier à suivre.
- **B. Chantiers payés chaque semaine — retenue par l'utilisateur.**
- C. Chantier occupant un poste de projet — bloque la production, écartée.

## Les chantiers (valeurs de départ, réglées au robot)

| id | Nom | Dès | Lieu | Coût total | Durée | Effet à la fin |
|---|---|---|---|---|---|---|
| `fonderie` | Fonderie de puces | 1990 | usine | 4 Md€ | 144 sem. | plus de pénurie de composants ; fabrication −10 % |
| `fondation` | Fondation | 2000 | usine | 3 Md€ | 96 sem. | +300 000 fans à chaque nouvelle année (réglé au robot ; 1 M au départ) |
| `datacenter` | Centre de données | 2006 | usine | 6 Md€ | 96 sem. | recherche +30 % |
| `labo-ia` | Laboratoire d'IA | 2012 | campus | 8 Md€ | 96 sem. | développement +25 % |
| `campus-monumental` | Campus monumental | 2015 | campus | 10 Md€ | 144 sem. | fans à chaque sortie +50 % ; +0,2 sur chaque test |
| `satellites` | Constellation de satellites | 2019 | campus | 15 Md€ | 144 sem. | +5 M de fans à la fin |

Repères réels (ordres de grandeur, cités dans les descriptions) : première usine TSMC en Arizona annoncée à 12 Md$ (2020), plus de 65 Md$ pour trois usines ; Apple Park ≈ 5 Md$ (estimation, non confirmée par Apple) ; campus de centres de données de 1 à 10 Md$.

## Règles

- Au plus **2 chantiers en cours** (en construction ou en pause) à la fois.
- Versement hebdomadaire = coût / durée (le dernier solde l'arrondi), écriture `w<n>:chantier-<id>` (genre `investissement`), regroupée par l'archivage du lot 34 (`archive:chantier-<id>`).
- Trésorerie insuffisante pour un versement → chantier mis en pause + nouvelle ; reprise manuelle.
- Pause/reprise libres ; pas d'annulation ni de remboursement.
- Effets branchés sur `bonus()` (`fab`, `rp`, `dev`, `fans`, `review`) ; fonderie → `shortageFactor = 1` ; fondation → fans au changement d'année ; satellites → fans à la fin.
- Jalons `chantier-1`, `chantiers-3`, `chantiers-6` (fans).

## Sauvegarde

v17 : `megaprojects: { id, paid, status: 'building' | 'paused' | 'done' }[]` (défaut `[]`). Vérification : ids connus et uniques, `0 ≤ paid ≤ coût`, `done` ⇔ `paid = coût`, au plus 2 non terminés, et Σ écritures du chantier (détaillées + archive) = −`paid`.

## Décisions du constructeur (mes choix)

Prix, durées et lieux ci-dessus réglés au robot (cible : tous les chantiers finissables avant 2020 par un joueur efficace, sans faillite) ; libellés ; place exacte dans l'onglet Carrière.
