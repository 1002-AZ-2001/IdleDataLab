# Lot 17 — UI compacte (0.26.0)

## Intention

Le joueur doit défiler pour voir l'essentiel :

- dans la conception (Composants / Modules), le total Technique et le compteur d'effort sont tout en bas ;
- dans l'onglet Carrière, les 27 jalons occupent deux lignes chacun.

Le but est de garder l'essentiel visible sans défiler, et de mieux comprendre la note.

## Objectifs

1. **Barre fixe en haut de la conception** (fenêtres Composants, Modules et Style). Elle reste visible quand le contenu défile et contient deux jauges, Technique et Design :
   - partie pleine : les points déjà gagnés par le produit (`p.tech`, `p.design`) ;
   - partie claire : ce que la phase va ajouter, d'après les choix et l'équipe ;
   - trait « visé » : ce que les testeurs attendent pour ce public.
     - Technique visée = `expectedTotal(s) × weeksMult × aud.tech` ;
     - Design visé = le même total × `(1 − aud.tech)`.
   - texte : « 412 / 520 visés ».
   - Composants / Modules : le compteur d'effort (pastilles + « N crans à placer ») et le coût remontent dans la barre.
   - Style : le coût unitaire remonte dans la barre.
2. **Carrière compacte** :
   - le « Prochain jalon » reste en tête ;
   - jalons atteints : pastilles « ✓ Nom » par catégorie, avec la date au survol (`title`) et lisible au clavier et au lecteur d'écran ;
   - jalons en cours : une ligne avec la barre de progression ;
   - investissements : lignes courtes (nom, effet, prix · entretien, bouton) ;
   - à 1280×800, la section Jalons tient sans défiler pour une partie à 19 jalons sur 27.

## Non-objectifs

- Aucun changement de règles, d'équilibrage ou de format de sauvegarde.
- Les autres onglets du Bureau ne changent pas.

## Anti-objectifs

- Le trait « visé » ne doit pas mentir : il utilise exactement la formule de la note (`baseScore`).
- Pas de défilement horizontal à 375 px.

## Approches considérées

- **A. Prop `bar` dans `Modal`**, rendue entre l'en-tête et le corps défilant. Retenue : la barre ne défile pas, les autres fenêtres n'en ont pas.
- **B. `position: sticky` dans le corps.** Fragile avec les ombres et les marges du corps.
- **C. Repli des emplacements en accordéon.** Plus de clics, et cache les choix.

## Décisions de l'utilisateur

- Ordre : UI → produits → scène.
- Lot 17 validé avec le trait « visé ».

## Choix du constructeur

- Fonctions pures dans le moteur :
  - `targetPoints(s, p)` ;
  - `phaseForecast(s, draft, phase)` = points de la phase plus part de l'équipe, en tenant compte de `STAFF.focus`, du nombre de projets et du bonus de développement.
- Le partage de l'équipe compte le produit en cours plus les autres projets actifs, comme le fait `tick`.
- Jauge : barre CSS, échelle max(visé × 1,25, acquis + prévu), soit le plafond de qualité de la note.

## Vérification

- Tests unitaires :
  - `targetPoints` : Technique + Design = attendu × weeksMult ;
  - `phaseForecast` : égal à la somme des points réellement ajoutés par `tick` pendant la phase, à une semaine près d'arrondi.
- Navigateur à 1280 et 375 px :
  - la barre reste visible après défilement ;
  - Carrière sans défilement de la section Jalons à 1280×800 ;
  - pas de débordement horizontal.

## Résultat (0.26.0)

- Moteur : `targetPoints` et `phaseForecast`. Le calcul hebdomadaire de `tick` passe dans `weekPoints`, partagé avec la prévision. 4 tests, et la prévision égale les points réellement ajoutés.
- Navigateur (sauvegarde usine 1991, 19 jalons) :
  - le bandeau reste visible après défilement, à 1280 px comme à 375 px ;
  - la section Jalons tient à 1280×800 (bas à 739 px pour une zone visible jusqu'à 743 px) ;
  - aucun débordement horizontal, aucune erreur console.
- Écart avec la conception : pour tenir sans défiler, le « Prochain jalon » et le texte d'introduction sont passés dans l'en-tête de la section Jalons, et l'explication des investissements dans leur propre section.
