# Lot 52 — Tout en 3D, et une 3D qui se relance

Demande : retirer la scène 2D, puis améliorer fortement les graphismes, les icônes et les logos. Choix faits par questions : objets modélisés sur mesure avec Blender ; message et bouton « Relancer la 3D » si la 3D est impossible ; d'abord une 3D fiable, ensuite les graphismes. Version 0.59.0, sauvegarde inchangée (v21).

## La suite des lots

| Lot | Contenu |
|---|---|
| **52 (celui-ci)** | 3D fiable, scène 2D retirée |
| 53 | Atelier refait avec Blender : bureaux, ordinateurs par époque, personnages, lumière précalculée |
| 54 | Icônes en couleur, logo de ton entreprise et de tes concurrents |
| Ensuite | Garage, usine, campus et grands chantiers avec Blender |

Chaque lot a sa propre spec. Essai déjà fait : Blender 5.3 tourne dans l'environnement de travail, un bureau complet a été modélisé, exporté et calculé en 22 secondes. Son fichier pèse 0,9 Mo : le lot 53 fixera un poids maximum.

## Constat

La capture envoyée montre « La 3D s'est arrêtée : scène en 2D jusqu'au prochain lancement », case bloquée. Reproduit au navigateur, de deux façons :

1. **Décocher « Scène en 3D »** suffit. La scène se ferme, react-three-fiber libère volontairement le contexte 3D (`forceContextLoss`), et le jeu prend cette fermeture normale pour une panne. Impossible de recocher.
2. **Une coupure passagère** du contexte 3D a le même effet. three.js sait reprendre tout seul quand le navigateur rend le contexte, mais le jeu a déjà supprimé la scène.

Laquelle s'est produite chez l'utilisateur n'est pas connu. Une troisième cause reste possible sous Linux : la documentation de [Tauri](https://v2.tauri.app/develop/debug/linux-graphics/) décrit des défauts d'affichage entre WebKitGTK et certains pilotes, surtout NVIDIA. Elle conseille de ne pas imposer de contournement sans avoir vérifié que l'application est touchée, car il ralentit tout le monde. Ce lot n'en impose donc aucun.

## Approches

| Approche | Pour | Contre |
|---|---|---|
| **Reprise automatique, puis bouton (choisie)** | Une coupure passagère ne se voit presque plus ; une seule scène à dessiner | Sans WebGL 2, il n'y a plus de décor |
| Garder la 2D en secours caché | Un décor partout | Chaque objet serait dessiné deux fois, ce qui bloque le passage à Blender |
| Retirer la 2D sans rien d'autre | Très court | Une coupure laisserait un écran vide |

## 1. Une 3D qui se relance

- Une fermeture normale de la scène ne compte plus comme une panne.
- Contexte perdu : la scène reste en place et attend 3 secondes que le navigateur le rende. three.js reprend alors seul, et l'angle et le zoom choisis sont gardés.
- Sinon la scène est recréée. Après 3 essais ratés en une minute, les essais s'arrêtent et le panneau de secours s'affiche.
- Une erreur de rendu suit le même chemin.

## 2. Panneau de secours

À la place de la scène, quand la 3D est arrêtée ou indisponible :

- Titre : « La 3D s'est arrêtée » ou « Ton système n'affiche pas la 3D ».
- Texte : « Ta partie continue normalement. » et, après un arrêt, le conseil d'activer « 3D allégée ».
- Bouton « Relancer la 3D », et les trois boutons de la scène (bureau, établi, mur) pour que tout reste accessible.
- Pendant le chargement : « Chargement de la 3D… », avec les mêmes trois boutons. Le panneau n'apparaît qu'après 0,4 seconde, pour ne pas clignoter à chaque lancement.

## 3. Retrait de la 2D

- `Garage.tsx` (l'ancienne scène), `iso.ts`, la case « Scène en 3D », `prefs.ts` et les styles qui ne servaient qu'à la 2D sont supprimés.
- L'ancien choix « 2D » enregistré sur l'appareil est effacé : ces joueurs retrouvent la 3D.
- « 3D allégée » reste toujours visible dans Partie. « Réduire les animations en 2D et en 3D » devient « Réduire les animations ».
- Les aperçus de produits et les affiches restent des dessins : ce ne sont pas des scènes 2D.

## 4. Corrigé au passage

Le bouton « Renommer » de l'onglet Partie affiche son crayon au-dessus du texte. Il passe sur une ligne.

# Plan

## Tâche 1 — Reprise de la 3D

- [x] `tests/scene-recovery.test.ts`, d'abord en échec : perte puis retour avant 3 s, pas de nouvelle scène ; perte sans retour, nouvelle scène ; 3 échecs en une minute, arrêt ; échecs espacés, le compteur repart ; « Relancer » remet à zéro ; fermeture normale ignorée.
- [x] `src/ui/game/scene/recovery.ts` (pur) : `createRecovery({ now, wait }): { lost(); restored(); failed(); retry(); close(); state }`, avec `state: 'ok' | 'attente' | 'arret'` et un numéro de scène. Commit.

## Tâche 2 — Panneau et retrait de la 2D

- [x] `tests/scene-ui.test.ts`, d'abord en échec : textes et boutons du panneau, ancien choix « 2D » ignoré, réglages de Partie.
- [x] `SceneView.tsx` (chargement, scène, secours) remplace le montage dans `GameApp.tsx`. Types `Bubble` et `GarageTarget` déplacés dans `scene/types.ts`. Suppressions du point 3. Commit.

## Tâche 3 — Vérifications, documentation, version

- [x] Navigateur à 375 et 1280 px, sur les quatre lieux : perte passagère, perte définitive, trois pertes, relance, navigateur sans WebGL. Aucune erreur, angle de vue gardé après une reprise.
- [x] Comparer l'image 3D des quatre lieux avant et après : identique.
- [x] CHANGELOG, feuille de route, README, version 0.59.0, vérifications complètes, relecture, PR.

## Points à surveiller

- Le mode strict de React monte la scène deux fois en développement : la première fermeture ne doit rien compter.
- Un onglet caché peut perdre son contexte et ne le retrouver qu'au retour : l'attente de 3 secondes ne court que si l'onglet est visible.
- Les tests qui lisaient la 2D (`tests/garage.test.ts`, `tests/game.test.ts`) gardent leurs contrôles sur le modèle de scène, utilisé par la 3D. Seuls ceux qui ne testent que la 2D partent avec elle.

## Hors périmètre

Nouveaux objets 3D, icônes et logos (lots 53 et 54), contournement propre aux pilotes graphiques.
