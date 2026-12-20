# Lot 35 — Début de partie sans perte (0.43.0)

## Intention
L'audit montre qu'un nouveau joueur perd 30 000 € par semaine (loyer du garage) pendant qu'il découvre l'écran : 30 % du capital en une minute à ×1. Le temps doit attendre le premier projet.

## Décision
- Le temps reste arrêté tant que l'entreprise n'a lancé ni produit ni contrat (`firstProjectPending(s)` : aucun produit et aucun contrat autre qu'une offre). Raison affichée à côté du bouton lecture : « Lance un premier projet ».
- Dès le premier produit ou contrat, l'horloge part normalement. Les parties existantes ne changent pas.
- Pas de changement de sauvegarde.

## Approches écartées
- Pause manuelle par défaut : le joueur doit penser à relancer le temps, et la raison est moins claire.
- Garage gratuit la première année : change l'économie de départ (équilibrage prévu au lot 38).

## Non fait
- Lancement de la 3D (`compileAsync`) : gain non mesurable ici (extension `KHR_parallel_shader_compile` absente du navigateur de test, absente de Firefox) ; laissé de côté à la demande de l'utilisateur.
