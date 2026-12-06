# Lot 7 — Carrière : jalons et investissements de prestige (0.16)

## Pourquoi

La partie n'a pas de but au-delà du prochain produit. L'argent s'accumule sans usage : 48,9 M€ en 2000 pour le bot du lot 6, et plus rien d'important à acheter après l'usine et la recherche.

Le joueur a laissé le choix du thème. Proposition retenue : donner des buts à long terme et un usage à l'argent, sans fin de partie.

## Décisions du joueur (QCM du 2026-12-06)

- Fin de partie = **pas de fin**. Aucun bilan daté, le jeu reste ouvert. Les jalons donnent le but.
- Objectifs = **jalons de carrière** : une liste fixe d'environ 25 jalons, chacun avec une petite récompense.
- Argent = **investissements de prestige** : des achats chers qui donnent un bonus permanent modeste.
- Coût = **prix d'achat + entretien chaque semaine**.
- Construction = **liste à part + `bonus()` étendu** : nouveau champ `investments`, contenu `INVESTMENTS`, effets passant par `bonus()`.
- Interface = **onglet « Carrière »** au bureau, plus un bandeau non bloquant à chaque jalon atteint.

## Objectifs

- Le joueur a toujours un prochain jalon visible, avec sa progression.
- L'argent du milieu et de la fin de partie sert à quelque chose : chaque investissement est un choix, car son entretien coûte chaque semaine.
- Les jalons récompensent la variété : architectures, gammes, contrats, salons, marché. Pas seulement l'argent.

## Non-objectifs

- Fin de partie, score final, classement ou rang.
- Défis annuels tirés au hasard.
- Rachat de concurrents.
- Revente d'un investissement.
- Succès Steam ou de plateforme.

## Anti-objectifs

- Un jalon ne doit pas casser l'équilibre : les récompenses restent petites face aux revenus de l'époque.
- Les investissements ne doivent pas rendre le jeu trivial : bonus modestes, du même ordre que les améliorations de recherche.
- Aucune fenêtre ne bloque le temps à cause d'un jalon. Le bandeau est une information, comme les nouvelles des concurrents (lot 6).
- Une sauvegarde v6 ne doit pas recevoir d'un coup 15 récompenses et 15 bandeaux au chargement.

## Contraintes

- Règles communes de la feuille de route :
  - moteur pur et déterministe ;
  - chaque écriture du grand livre a un identifiant unique ;
  - rien n'avance jeu fermé ;
  - migration testée.
- Valeurs d'équilibrage dans `src/content/` (nouveau fichier `src/content/career.ts`).
- Les conditions des jalons ne lisent que des données gardées dans la partie. Les contrats finis et les vieilles sorties sont élagués : un compteur sur ces données passe par le grand livre, qui est complet, ou par un champ dédié.

## Approches envisagées

### Jalons

1. **Jalons atteints stockés, conditions pures vérifiées à chaque semaine.** **Retenue (seule voie sensée).** Il faut garder la date d'obtention, et donner la récompense une seule fois.
2. Jalons recalculés à la volée sans stockage. Rejetée : pas de date d'obtention, et la récompense unique devient fragile.

### Investissements

1. **Liste à part `GameState.investments` + `bonus()` étendu.** **Retenue (choix du joueur)** : la sauvegarde reste claire et les formules existantes changent peu.
2. Investissements rangés comme des recherches payées en euros. Rejetée : deux monnaies dans l'arbre de recherche, écran plus chargé.

### Coût

1. **Prix d'achat + entretien hebdomadaire.** **Retenu (choix du joueur)** : l'argent continue de servir, et un investissement qui ne rapporte pas coûte.
2. Prix unique. Rejeté : l'argent redevient inutile une fois tout acheté.

## Conception

### Jalons (`src/content/career.ts`)

- `MilestoneDef { id; label; blurb; group; reward: { cash?: number; fans?: number } }`.
- La condition et la progression sont calculées dans le moteur, pas dans le contenu : `milestoneProgress(s, id) → { value, target }`.
- `group` sert au rangement dans l'onglet : Produits, Argent, Fans, Marché, Entreprise, Investissements.
- Liste proposée (environ 25, liste finale au constructeur) :

| Groupe | Jalons |
| --- | --- |
| Produits | premier produit sorti ; 10 produits sortis ; 50 produits sortis ; une note ≥ 8 ; une note ≥ 9 ; une note de 10 |
| Argent | 100 k€ en caisse ; 1 M€ ; 10 M€ ; 100 M€ |
| Fans | 10 000 fans ; 100 000 ; 1 000 000 |
| Marché | 25 % de part d'une architecture (12 dernières semaines, fenêtre de l'onglet Marché) ; 50 % ; produits sortis sur 5 architectures |
| Entreprise | atelier ; usine ; 10 employés ; 25 recherches faites ; 10 contrats livrés ; 5 stands réservés aux salons |
| Gammes | une gamme de 3 produits ; une gamme de 5 produits ; une gamme de réputation ≥ 8 |
| Investissements | premier investissement ; tous les investissements actifs en même temps |

- Récompenses : fans ou argent, modestes, croissantes avec le jalon. Exemple : 2 000 € pour le premier produit, 500 000 € pour 100 M€ en caisse. Chiffres au constructeur, avec le bot.

### État et moteur

- `GameState.milestones: { id: string; week: number; retro?: boolean }[]`.
- `tick` (après les ventes et les salons) appelle `checkMilestones(n)`. Pour chaque jalon non atteint dont la condition est vraie :
  - ajoute `{ id, week }` ;
  - récompense en argent par `post(n, \`ms:${id}\`, cash, …)` (identifiant unique) ;
  - ajoute les fans à `n.fans` ;
  - ajoute une ligne au journal ;
  - ajoute une entrée inbox `'milestone'`, non bloquante.
- Les actions du joueur (`releaseProduct`, `buyInvestment`, recrutement…) appellent aussi `checkMilestones`. Un jalon atteint par un clic s'affiche tout de suite, sans attendre la semaine suivante.
- Nouvelles de jalon : même mécanique que les nouvelles de concurrents. `nextAction` les exclut. On en garde au plus 3.
  - Proposition : le bandeau `.g-news` affiche la plus récente des nouvelles, concurrent ou jalon.
  - Le kicker de l'entrée inbox est « Jalon ».

### Investissements (`src/content/career.ts`)

- `InvestmentDef { id; label; blurb; price; upkeep; effect: UpgradeEffect; value; year?; location?; fans? }`.
- `UpgradeEffect` gagne deux effets :
  - `'rp'` : recherche par semaine × (1 + bonus), appliqué dans `researchPerWeek` à la part équipe et à la part développement ;
  - `'review'` : + `value` point sur la note de chaque testeur, bornée à 10, appliqué là où la note de chaque test est tirée.
- Liste proposée (prix et effets au constructeur, avec le bot) :

| Investissement | Condition | Prix | Entretien / semaine | Effet |
| --- | --- | --- | --- | --- |
| Bureau d'études | atelier | 1,5 M€ | 1 500 € | dev +10 % |
| Laboratoire R&D | atelier | 3 M€ | 3 000 € | recherche +25 % |
| Centre de design | atelier | 2 M€ | 2 000 € | notes +0,2 |
| Réseau de boutiques | usine | 5 M€ | 5 000 € | ventes +10 % |
| Usine automatisée | usine | 8 M€ | 8 000 € | fabrication −10 % |
| Siège emblématique | usine, 100 000 fans | 10 M€ | 10 000 € | fans +20 % |
| Musée de l'informatique | usine, 1990 | 20 M€ | 20 000 € | fans +30 % |

- Entretien ≈ 0,1 % du prix par semaine (5,2 % par an).
- Chiffres retenus après le bot d'équilibrage (`src/content/career.ts`) : prix divisés par 2,5 à 3 (de 500 000 € à 6 M€), développement, ventes et fabrication à 15 %. Le jalon « 50 % de part » devient « 75 % », et « note de 10 » devient « trois produits notés 10 ». Le jalon « 10 employés » devient « 8 employés », car l'usine n'a que 8 postes.
- `GameState.investments: string[]` : ids actifs.
- `bonus(s, effect)` additionne les améliorations de recherche faites et les investissements actifs.
- `buyInvestment(s, id)` :
  - erreurs : « Investissement inconnu. », « Déjà acquis. », condition non remplie (message comme pour la recherche), « Pas assez d'argent. » ;
  - achat : `post(n, \`inv:${id}\`, -price, 'investissement', …)` ;
  - si le même investissement a déjà été acheté puis arrêté, l'identifiant du grand livre reçoit un suffixe pour rester unique (voir l'arrêt ci-dessous).
- `stopInvestment(s, id)` : arrête l'entretien et le bonus, sans remboursement. Un rachat plus tard repaie le prix complet. Les ids d'achat suivants portent un suffixe : `inv:<id>:2`.
- Entretien : `post(n, \`w${week}:entretien\`, -Σ upkeep, 'charges', 'Entretien · N investissement(s)')` dans `tick`, à côté du loyer. Il compte dans les charges des statistiques.
- `bankrupt` : l'entretien est une charge. Le constructeur vérifie que la règle de faillite reste juste. Proposition : pas de changement, car `bankrupt` ne regarde pas les charges.
- `LedgerEntry.kind` gagne `'investissement'`. Les statistiques le rangent à part, ou avec les charges ; choix au constructeur.

### Sauvegarde

- `GAME_VERSION = 7`.
- Migration v6 → v7 :
  - `investments = []` ;
  - `milestones` = les jalons déjà vrais au chargement, avec `week` = semaine courante et `retro: true`, sans récompense ni inbox. C'est l'anti-objectif « pas 15 bandeaux d'un coup ».
- Validation :
  - jalons : ids connus et uniques, `week` entier, `retro` booléen optionnel ;
  - investissements : ids connus et uniques ;
  - grand livre : nouveau `kind`.

### Interface

- Bureau, nouvel onglet **« Carrière »** après Marché. Icône à choisir dans le jeu d'icônes existant. Deux sections :
  - **Jalons**, par groupe :
    - atteint : date, et « (avant la 0.16) » si `retro` ;
    - à faire : barre de progression `value / target` et récompense.
  - **Investissements**, une ligne chacun :
    - nom, effet, prix, entretien par semaine ;
    - bouton « Investir », ou « Arrêter » s'il est actif ;
    - raison du blocage si la condition n'est pas remplie.
    - « Arrêter » demande une confirmation qui nomme l'investissement et dit que le prix n'est pas remboursé.
- En haut de l'onglet : « Prochain jalon » = le jalon non atteint le plus avancé en pourcentage.
- Bandeau `.g-news` : affiche aussi les jalons (« Jalon atteint : 1 M€ en caisse · +20 000 € »), avec la même croix.
- Mêmes règles que les autres onglets : rien qui déborde à 320 px, animations coupées avec « réduire les animations ».

## Ce qui est laissé au constructeur

- Liste finale des jalons et des investissements, chiffres exacts (récompenses, prix, entretien, effets), réglés avec le bot d'équilibrage. Cibles :
  - le bot qui investit dès que l'achat laisse au moins 6 mois de charges en caisse finit 2000 au moins au niveau de la 0.15 (48,9 M€), et la dépasse en 2010 ;
  - tous les investissements sont achetables avant 2010 dans une partie du bot ;
  - les récompenses de jalons cumulées restent sous 5 % de l'argent du bot en 2000 ;
  - le bot atteint 15 à 20 jalons sur 30 ans. Les plus durs (note de 10, 1 M de fans, 50 % de part) restent rares.
- Les conditions exactes de chaque jalon. Elles doivent n'utiliser que des données gardées (grand livre complet, compteurs, état courant).
- L'icône de l'onglet et la mise en page, dans le style des onglets existants.

## Choix faits sans le joueur (à vérifier)

- Le thème lui-même : le joueur a laissé le choix.
- Un investissement peut être arrêté sans remboursement. Un rachat repaie le prix complet.
- Nouveaux effets `'rp'` (recherche) et `'review'` (+ points sur chaque test).
- Les jalons déjà vrais au chargement d'une partie v6 sont marqués « avant la 0.16 », sans récompense.
- Les nouvelles de jalon partagent le bandeau des nouvelles de concurrents.
- Pas d'écran de fin, pas de score : la progression des jalons sert de mesure.

## Sources

- Game Dev Tycoon :
  - le score est calculé à la fin de l'histoire, puis on peut continuer à jouer : [FAQ Greenheart Games](https://sites.fastspring.com/greenheartgames), [GameGrin](https://www.gamegrin.com/reviews/game-dev-tycoon-review/) ;
  - après la fin, plus de nouvelles consoles ni de faillites de concurrents : [forum Greenheart](https://forum.greenheartgames.com/t/how-to-get-aaa-and-end-of-game-question/5996).
- Ces références montrent le modèle écarté (« bilan puis libre »). Le joueur a choisi « pas de fin ».
