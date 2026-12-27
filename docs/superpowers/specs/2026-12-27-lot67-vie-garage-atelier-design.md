# Lot 67 : vie au garage et à l'atelier (0.74.0)

Statut : validé et réalisé. Suite du lot 64.

## But

Le garage est la première image du jeu, et sa rue est vide : ni passant, ni voiture, ni livraison. L'atelier est pareil. Ce lot y met du monde, et ce monde montre où en est l'entreprise.

## Choix de l'utilisateur

- **L'activité décide** : quelques passants toujours, un client quand un contrat est en cours, des curieux quand un produit se vend, plus nombreux avec les fans.
- **Une fourgonnette de livraison**, nouveau modèle Blender avec le logo de l'entreprise, garée devant pendant les ventes, et un livreur près des cartons.
- **Une rue calme** : une voiture de temps en temps, dans un sens puis dans l'autre.

## Approches

1. **Scène calculée à partir de la partie (retenue).** Une fonction pure donne les personnes, la fourgonnette et les voitures. Le dessin des personnages du lot 64 sert tel quel. Rien n'est enregistré.
2. Personnages et véhicules posés dans les modèles du garage et de l'atelier. Plus simple, mais figés et sans lien avec la partie.
3. Vrais trajets : le client arrive en voiture, entre, repart. Plus vivant, mais il faut une recherche de chemin entre les meubles, pour un gain faible sur une scène de fond.

## Qui est là

Les mêmes règles au garage et à l'atelier.

| Élément | Quand | Où |
| --- | --- | --- |
| 3 passants | toujours | un sur le trottoir de l'entreprise, deux sur celui d'en face ; ils vont et viennent |
| 1 client | un contrat est en cours | dans la pièce, tourné vers l'équipe |
| 1 à 4 curieux | un produit est en vente | sur le trottoir, face à l'entreprise |
| Fourgonnette et livreur | un produit est en vente | place de parking libre ; le livreur se tient près des cartons |
| Voitures qui passent | toujours | une toutes les 12 secondes, un sens puis l'autre, en roulant à droite |

- **Curieux** : un dès qu'un produit est en vente, puis un de plus à 50 000, 200 000 et 1 000 000 de fans. L'atelier demande 200 000 fans et l'usine 2,5 millions : les paliers tombent donc pendant ces deux lieux.
- Tenues et places ne changent pas d'une semaine à l'autre. Le livreur a une tenue de travail.
- Une voiture qui passe change de couleur à chaque passage.
- Le colis animé qui sort lors d'une première vente garde son chemin libre.
- À l'atelier, si un étage est ouvert, la rue reste animée ; les personnes de la pièce sont cachées avec elle.

## Fourgonnette

- Taille d'un fourgon français de l'époque, le [Renault Estafette](https://en.wikipedia.org/wiki/Renault_Estafette) : 4,07 m de long et 1,78 m de large. Hauteur du [toit bas](https://www.planeterenault.com/1-gamme/1694-anciennes/12679-renault-estafette-1959-1980/) : 1,92 m. À l'échelle du jeu : 3,7 × 1,62 × 1,75 cases. Forme générique, sans marque.
- Garée comme les voitures, avant vers la rue, portes arrière vers les cartons.
- Le garage gagne une deuxième place de parking pour elle. L'atelier a déjà une place libre.
- Une partie de plus dans `postes.glb`, le seul fichier de modèles toujours chargé. Logo posé par le jeu sur le flanc visible, comme sur le camion.

## Mouvement

- Une voiture traverse à environ 4 cases par seconde, soit 16 km/h : plus lent qu'en vrai, pour rester calme. Elle grandit au bord du terrain et rapetisse à l'autre bout, car la rue s'arrête là.
- Passants : marche du lot 64, aller et retour. Client, curieux et livreur : petits gestes sur place.
- Pause du jeu : tout s'arrête sur place. Animations réduites : personnes immobiles, aucune voiture qui roule. « 3D allégée » : pareil.
- Le W3C demande qu'un mouvement automatique de plus de cinq secondes, affiché à côté d'autres contenus, puisse être [arrêté, mis en pause ou masqué](https://www.w3.org/WAI/WCAG22/Understanding/pause-stop-hide). Le bouton pause et le réglage y répondent.
- La description de la scène, pour les lecteurs d'écran, dit qui est là.

## Limites à tenir

- 24 appels de dessin et 45 000 triangles de plus au maximum, ombres comprises, scène la plus remplie.
- Fourgonnette : 4 000 triangles au plus. Modèles : 0,2 Mo de plus au plus.
- Temps de calcul par image mesuré avant et après.
- Contrepartie : le garage et l'atelier sont redessinés en continu quand le jeu tourne. Aujourd'hui, ils ne le sont que pendant un développement, une vente ou une promotion. En pause, animations réduites ou « 3D allégée », rien ne change.

## Hors du lot

Rue animée à l'usine et au campus, dont la carte est différente (cour des camions, port) ; clic sur une personne ; sons nouveaux ; effet sur les ventes ou les fans.

## Critères d'acceptation

- Aucune personne ne touche un meuble, un mur, un véhicule, un lampadaire, un arbre, le colis ou une autre personne : vérifié par des tests à partir des modèles et des trajets.
- Chaque règle du tableau est testée, avec ses paliers.
- La sauvegarde (v22) et l'équilibre sont inchangés.
- L'usine et le campus ont exactement la même scène qu'avant.
- Tests, lint et construction sans avertissement ; navigateur à 375 et 1 280 px, garage et atelier, nouvelle partie et partie avancée.

## Plan

### Tâche 1 : la fourgonnette

- [x] Tests, en échec d'abord (`models.test.ts`) : la partie `fourgonnette` existe, a la taille prévue, est posée au sol, 4 000 triangles au plus.
- [x] `modeles.py`, `modelNames.ts`, `postes.glb` refait ; les autres parties restent identiques ; commit.

### Tâche 2 : qui est là

- [x] Tests, en échec d'abord (`tests/street.test.ts`) : chaque ligne du tableau et ses paliers, places stables, liste vide à l'usine et au campus, aucune collision.
- [x] `street.ts` : `streetOf(partie, extérieur)` donne les personnes du dehors, celles de la pièce, la fourgonnette et le texte de description. `passing(t, rue)` donne la place, la taille et la couleur de chaque voiture. Deuxième place au garage dans `map.ts` ; commit.

### Tâche 3 : le rendu

- [x] Tests, en échec d'abord : les voitures restent dans leur voie et sur le terrain, arrêt en pause, absentes en animations réduites, rendu continu seulement quand il faut, description de la scène.
- [x] `parts/Street.tsx`, `Scene3D.tsx`, `animate.ts` ; captures relues ; commit.

### Tâche 4 : mesures et livraison

- [x] Appels de dessin, triangles et temps par image avant et après, comparés aux limites.
- [x] Navigateur : tailles, lieux et parties des critères, plus une vérification que l'usine et le campus n'ont pas changé.
- [ ] Résultat montré à l'utilisateur avant la PR.
- [x] Version 0.74.0, CHANGELOG, feuille de route, README, relecture complète, PR.

## Résultats

Scène la plus remplie, 1 290 px, à l'arrêt, ombres comprises.

| | Garage avant | Garage après | Atelier avant | Atelier après |
| --- | --- | --- | --- | --- |
| Appels de dessin | 62 | 75 | 95 | 108 |
| Triangles | 116 106 | 146 782 | 176 114 | 206 788 |

- Une voiture qui passe ajoute 4 appels et 4 856 triangles : 17 appels et 35 532 triangles en tout, sous les limites.
- Calcul par image quand le jeu tourne, médiane : 1,9 ms au lieu de 1,6 au garage, 2,1 au lieu de 1,9 à l'atelier. Mesures faites sans carte graphique : elles comparent les versions, elles ne prédisent pas la fluidité sur un vrai ordinateur.
- Fourgonnette : 3 076 triangles. `postes.glb` : 569 116 octets au lieu de 498 740.
- Usine et campus : images identiques au pixel près avant et après.

## Écarts avec le plan

- **Avant le premier projet, la rue vit déjà.** Le temps du jeu attend ce projet : la rue serait restée figée sur la première image, le contraire du but. Le bouton pause l'arrête.
- **Personne ne cache l'équipe.** Au premier essai, le client cachait le fondateur, et le livreur un employé. Un test le vérifie maintenant.
- Les cheveux des personnes de la rue se suivent dans l'ordre, comme les hauts : au hasard, la moitié était rousse.
