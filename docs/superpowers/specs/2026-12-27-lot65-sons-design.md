# Lot 65 : sons et ambiance (0.72.0)

Statut : validé et réalisé. Suite du lot 64.

## But

Le jeu est muet. Ce lot ajoute des sons courts aux moments importants et un fond discret propre à chaque lieu, pour qu'on sente que l'entreprise vit, même sans regarder l'écran.

## Choix de l'utilisateur

- **Style sobre**, choisi à l'oreille parmi trois maquettes : cloches feutrées et nappe douce.
- **Événements et ambiance**, avec deux volumes séparés et un bouton muet. Pas de musique.
- **Activé au départ**, à volume doux.

## Approches

1. **Sons calculés par le jeu (retenue).** Une fonction pure calcule chaque son une fois, le garde en mémoire, puis la [Web Audio API](https://www.w3.org/TR/webaudio-1.1/) le joue. Aucun fichier à charger, aucune licence à suivre, et les tests peuvent mesurer chaque son : durée, niveau, début et fin sans claquement. Les maquettes validées sont faites ainsi.
2. Fichiers libres, par exemple ceux de [Kenney](https://kenney.nl/assets/interface-sounds), en CC0. Plus riches, mais il faudrait en trouver une dizaine qui aillent ensemble et avec le style choisi, et ils demanderaient un décodeur de plus sous Linux.
3. Notes jouées en direct par des oscillateurs, comme dans l'ancien jeu (0.3). Moins de mémoire, mais rien de mesurable dans les tests.

## Les sons

Un seul son par action ou par semaine : le premier de cette liste qui s'applique.

| Son | Quand |
| --- | --- |
| Alerte | L'entreprise passe en dette, ou l'avertissement « Argent à court » apparaît |
| Réussite | Succès débloqué, jalon atteint ou grand chantier terminé |
| Sortie | Un produit arrive en vente |
| Décision | Un produit ou un message attend une réponse, et le temps s'arrête |
| Recherche | Une recherche est achetée |
| Vente | Au début de chaque mois du jeu s'il y a eu des ventes, ou à la livraison d'un contrat |

- La vente ne sonne pas plus d'une fois toutes les 12 secondes réelles : à la vitesse ×4, un mois dure 4 secondes et lasserait vite.
- Charger, importer ou commencer une partie ne déclenche rien : seules les actions et les semaines jouées comptent.
- La maquette contenait aussi un son de clic. Il n'est pas repris : sur chaque bouton, il fatiguerait.

## L'ambiance

| Lieu | Fond |
| --- | --- |
| Garage | Accord grave et souffle léger |
| Atelier | Accord plus ouvert, petits coups d'outil espacés |
| Usine | Souffle plus présent, battement lent de machine |
| Campus | Accord clair et aérien |

- Une boucle de 16 secondes, sans raccord audible. Passage de l'une à l'autre en 2 secondes au déménagement.
- Moitié moins forte quand le temps est arrêté ou qu'une fenêtre est ouverte. Silence quand l'onglet est caché.

## Réglages

- **Bouton muet** dans la barre du bas, à côté des vitesses, toujours visible.
- **Deux curseurs** dans l'onglet Partie : « Sons courts » (50 % au départ) et « Ambiance » (30 %). Bouger le premier joue un son d'essai.
- Gardés sur l'appareil, hors de la sauvegarde. Un seul onglet joue : celui qui fait avancer la partie.

## Contraintes vérifiées

- **Premier clic.** Un navigateur [suspend le son](https://developer.chrome.com/blog/web-audio-autoplay) tant que le joueur n'a rien touché. Le contexte audio n'est donc créé qu'au premier clic ou à la première touche.
- **Accessibilité.** Un fond de plus de 3 secondes demande un moyen de l'arrêter ou d'en régler le volume : [WCAG 2.2, critère 1.4.2, niveau A](https://www.w3.org/WAI/WCAG22/Understanding/audio-control.html). Chaque son accompagne une information déjà écrite à l'écran : jouer sans son ne prive de rien.
- **Linux, AppImage.** Sans l'option `bundleMediaFramework`, les [composants audio ne sont pas inclus](https://v2.tauri.app/distribute/appimage/). Le fichier va grossir ; la documentation ne dit pas de combien.
- **Linux, Arch.** `webkit2gtk-4.1` ne fait que [proposer `gst-plugins-good`](https://archlinux.org/packages/extra/x86_64/webkit2gtk-4.1/), qui [contient la sortie audio](https://archlinux.org/packages/extra/x86_64/gst-plugins-good/files/). Notre paquet doit le demander.
- **Linux, Debian et Ubuntu.** `libwebkit2gtk-4.1-0` en dépend déjà (vérifié avec `apt-cache depends`).
- **Windows et web.** Rien à ajouter. La règle de sécurité (CSP) ne change pas, car aucun fichier audio n'est chargé.
- Sans carte son, ou si l'audio échoue, le jeu reste muet, sans message d'erreur.

Au passage : la description du paquet Arch parle encore de « gestion de datacenter », l'ancien jeu. Elle est corrigée.

## Limites à tenir

- Chaque son : 2,5 s au plus, début et fin à zéro, aucune saturation même si deux sons se chevauchent sur l'ambiance.
- Calcul d'un son : 20 ms au plus. Calcul d'une ambiance : 50 ms au plus, une fois par lieu.
- Fichiers du site : 10 Ko compressés de plus au maximum.
- AppImage : si elle grossit de plus de 20 Mo, je te demande avant de livrer.

## Hors du lot

Musique, voix, sons de clic, sons selon l'époque, et son placé dans l'espace de la scène 3D.

## Critères d'acceptation

- Chaque ligne du tableau « Les sons » est couverte par un test, avec la priorité entre deux sons et le délai de 12 secondes.
- Muet : aucun son ni calcul audio. Le choix et les volumes sont retrouvés au rechargement.
- La sauvegarde reste en v22 et l'équilibre ne change pas.
- **Tu écoutes les sons définitifs avant la PR**, en MP3. Je sais mesurer un niveau ou une durée, pas dire si un son est agréable.

## Plan

### Tâche 1 : les sons

- [x] Tests, en échec d'abord : durée, niveau, début et fin à zéro, boucle sans saut, quatre ambiances différentes, temps de calcul.
- [x] `src/audio/synth.ts` (pur) : `renderSound(id, rate)` et `renderAmbience(lieu, rate)` ; commit.

### Tâche 2 : quand sonner

- [x] Tests, en échec d'abord : chaque déclencheur, priorité, délai des ventes, rien au chargement ni à l'import.
- [x] `src/audio/cues.ts` (pur) : `cueOf(avant, après, succès)` ; appel depuis `useGameSession.run` ; commit.

### Tâche 3 : lecture et réglages

- [x] Tests, en échec d'abord, avec un faux contexte audio : création au premier geste, muet, volumes, onglet caché, onglet lecteur, déménagement, audio absent.
- [x] `src/audio/player.ts`, `soundPrefs.ts`, bouton de la barre du bas et curseurs de l'onglet Partie ; commit.

### Tâche 4 : Linux

- [x] Tests, en échec d'abord : option `bundleMediaFramework` et dépendance `gst-plugins-good` présentes.
- [x] `tauri.conf.json`, `PKGBUILD` ; `build.sh` vérifie que la sortie audio existe après installation. Taille de l'AppImage comparée à la 0.71.

### Tâche 5 : écoute et livraison

- [x] Son réellement capté dans Chromium : niveau, saturation, silence en muet. Essai avec WebKitGTK, le moteur de l'application Linux.
- [x] Navigateur à 375 et 1 280 px : barre du bas sans débordement, clavier, lecteur d'écran. Aucune erreur ni avertissement.
- [x] MP3 des sons définitifs envoyés ; tes retouches faites.
- [x] Version 0.72.0, CHANGELOG, feuille de route, README, relecture complète, PR.

## Résultats

| Mesure | Limite | Obtenu |
| --- | --- | --- |
| Calcul d'un son | 20 ms | 2 à 14 ms |
| Calcul d'une ambiance | 50 ms | 27 à 45 ms |
| Site compressé | +10 Ko | +3,2 Ko |
| AppImage | +20 Mo | +9,6 Mo (94,2 au lieu de 84,7) |

- **Essai réel** avec l'AppImage, un vrai clic et une carte son virtuelle : silence complet avant le clic (−91 dB), ambiance ensuite (−46 dB en moyenne, temps arrêté). Même résultat avec le navigateur de WebKitGTK ; dans Chromium, sons et ambiance sont mesurés avant la carte son.
- **Pas essayé** : l'application Windows et le paquet Arch, faute de machine. La construction du paquet Arch vérifie que la sortie audio est installée.
- **Défaut trouvé à la mesure** : un pic au démarrage, cinq fois plus fort que l'ambiance. Le volume était relu juste après avoir été programmé, et [cette lecture donne encore l'ancienne valeur](https://developer.mozilla.org/en-US/docs/Web/API/AudioParam/value). Première idée : mettre la valeur à zéro directement. Solution gardée : [`setTargetAtTime`](https://developer.mozilla.org/en-US/docs/Web/API/AudioParam/setTargetAtTime), qui part du niveau en cours sans le relire. Un test vérifie que tout part du silence.
- Les notes les plus graves du garage et de l'usine ont été montées : un petit haut-parleur les rend mal.
- Sons et ambiances écoutés et validés par l'utilisateur avant la PR.
