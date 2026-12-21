# Lot 43 — Première partie guidée (design)

## Intention

Un nouveau joueur ne doit pas rester bloqué devant l'écran de départ. Le guide lui apprend le jeu en jouant : il montre une étape courte à la fois, la coche dès que le joueur a fait l'action, et met en évidence le bouton à utiliser. Le joueur qui connaît déjà le jeu peut masquer le guide d'un clic, et le relancer plus tard.

Repères : apprendre en faisant plutôt qu'en lisant, le texte pousse vers l'action (Smashing Magazine, « Rethinking Mobile Tutorials ») ; ne pas tout enseigner d'un coup et laisser le joueur montrer qu'il a compris (Apple, « Onboarding for Games » ; Roblox, « Onboarding »).

## Objectifs

- Une carte « Premiers pas » avec 8 étapes, de la première calculatrice au premier employé.
- Le bouton de l'étape en cours pulse doucement.
- Chaque étape est validée par l'état de la partie, dans n'importe quel ordre.
- Le guide se masque, et se relance depuis l'onglet Partie.

## Hors sujet

- Aucun changement d'économie, d'équilibrage ou de format de sauvegarde (reste v19).
- Pas de fenêtre bloquante, pas de bulles flottantes qui visent les boutons, pas de voix off.
- Pas de récompense pour les étapes (les succès du lot 41 existent déjà).

## À éviter (échec même si « ça marche »)

- Un guide qui arrête le temps ou empêche une action.
- Un guide qui réapparaît dans une partie avancée déjà jouée.
- Un pulse qui bouge quand le système demande moins d'animations.
- Une carte qui cache le bouton principal, la date ou les panneaux à 375 px comme à 1280 px.

## Approches

- **A. Étapes calculées à partir de la partie (choisie par l'utilisateur).** Liste fixe d'étapes ; chacune porte une règle pure « faite ? » sur `GameState`. Rien n'est sauvegardé dans la partie ; seul « guide masqué » est gardé sur l'appareil.
- B. Avancement gardé dans la sauvegarde : sauvegarde v20 et migration, fragile pour les étapes faites dans le désordre ou déjà faites dans une vieille partie. Écartée.
- C. Détection par le journal : casse dès qu'un message est reformulé. Écartée.

## Choix de l'utilisateur

- Forme : liste « Premiers pas » + bouton éclairé.
- Longueur : jusqu'au premier employé (8 étapes).
- Approche A.

## Étapes

Contenu dans `src/content/guide.ts`, logique pure dans `src/game/guide.ts`.

| # | id | Titre | Aide (une phrase) | Faite quand | Bouton éclairé |
|---|---|---|---|---|---|
| 1 | `produit` | Lance ta calculatrice | Clique sur Nouveau produit et choisis la calculatrice. | `products.length > 0` | bouton principal (`g-main`) |
| 2 | `composants` | Choisis ses composants | Prends des pièces qui tiennent dans ton budget. | un produit a dépassé `conception` et `needHardware` | bouton principal |
| 3 | `esthetique` | Choisis son esthétique | Le style plaît à ton public. | un produit a dépassé `prototype` et `needStyle` | bouton principal |
| 4 | `sortie` | Sors-la | Fixe le prix et la garantie, puis lance la vente. | un produit est `market` ou `retired` | bouton principal |
| 5 | `contrat` | Accepte un contrat | Un petit client paie vite et donne des points de recherche. | un contrat n'est plus `offer` | accès aux contrats (bouton de la carte d'attente, onglet Contrats) |
| 6 | `recherche` | Dépense tes points de recherche | Une technologie rend tes prochains produits meilleurs. | `researched.length > 0` | icône Recherche, bouton des points, onglet Recherche |
| 7 | `atelier` | Déménage dans l'atelier | L'atelier ouvre quatre postes pour une équipe. | `location !== 'garage'` | icône Entreprise, bouton Déménager |
| 8 | `employe` | Recrute ton premier employé | Un ingénieur fait avancer tes projets plus vite. | `staff.length > 0` ou `hires > 0` | icône Entreprise, boutons Recruter |

Les textes exacts restent ajustables par le constructeur, au tutoiement, une phrase courte chacun.

## Comportement

- **Étape en cours** : la première étape pas encore faite, dans l'ordre du tableau. Une étape faite en avance est cochée.
- **Une étape cochée le reste** : les produits ne sont jamais retirés de la partie, les 20 derniers contrats finis sont gardés (`CONTRACT.keep`), et `hires` compte les recrutements même après un départ.
- **Carte** : coin de l'écran, titre « Premiers pas · x/8 », l'étape en cours (titre + aide), les étapes faites cochées et les suivantes en gris, compactes. Bouton ✕ « Masquer le guide ».
- **Attente de l'atelier** : quand l'étape en cours est `atelier` et que le déménagement est encore verrouillé (`moveLock`), la carte se réduit à une ligne : « Prochain cap : l'atelier » suivi de la raison donnée par `moveLock`. Pas de pulse pendant cette attente.
- **Pulse** : les éléments qui mènent à l'étape en cours portent une marque (`data-guide="<id>"`) ; seuls ceux de l'étape en cours pulsent. Sous `prefers-reduced-motion: reduce`, un contour fixe remplace le pulse.
- **Fin** : quand les 8 étapes sont faites, la carte disparaît. Une partie avancée déjà jouée a tout validé : rien ne s'affiche.
- **Masquer / relancer** : ✕ masque le guide sur cet appareil (clé IndexedDB `guide-v1`, à côté de `achievements-v1`, lue au chargement). L'onglet Partie propose « Afficher le guide » quand il est masqué. Une nouvelle partie ne le réaffiche pas d'office (choix du constructeur, pour ne pas gêner le joueur qui connaît le jeu).
- **Lecture seule** : la carte s'affiche aussi, sans rien écrire sur l'appareil.
- **Accessibilité** : `<aside aria-label="Premiers pas">`, changement d'étape annoncé poliment (`aria-live="polite"`), ✕ avec libellé, la carte ne prend pas le focus.

## Contraintes

- Moteur pur : `guide.ts` ne touche pas à l'état, pas de React.
- Aucun changement de `GAME_VERSION` ni de sauvegarde.
- Tests : règles des 8 étapes et étape en cours (ordre libre, partie neuve, partie finie, attente de l'atelier) ; interface : carte affichée en partie neuve, masquage gardé, pulse sur le bouton principal à l'étape 1, rien en partie finie.
- Vérification navigateur à 375 et 1280 px : la carte ne cache rien d'essentiel.
- Version 0.51.0, CHANGELOG, feuille de route (lot 43), README.

## Laissé au constructeur

- Position exacte de la carte et style, dans les jetons CSS existants.
- Comment poser les marques `data-guide` (attribut direct ou petite fonction d'aide).
- Texte exact des aides.
