# Lot 34 — Correctifs de l'audit (0.42.0)

## Intention

L'audit du 20/12/2026 a trouvé un moteur sain (aucun écart de trésorerie, aucune exception sur 50 ans de robot et 400 années de parties aléatoires) mais sept défauts. Ce lot corrige ceux que le joueur ressent : la sauvegarde qui grossit sans fin, les onglets inaccessibles aux flèches, la trésorerie au centime, l'onglet Marché vide, le blocage au lancement, et l'absence de vérification du code.

## Objectifs

1. **Grand livre archivé.** Les écritures hebdomadaires de plus de 2 ans (96 semaines) sont regroupées : une ligne par produit pour ses ventes et une pour sa fabrication, une ligne par type pour loyers, salaires, entretien, logistique, filiales et brevets. Le regroupement a lieu à chaque changement d'année. La règle trésorerie = départ + Σ écritures reste exacte. La vérification de sauvegarde garde le contrôle ventes ↔ grand livre : chaque semaine récente une à une, les semaines archivées par somme.
2. **Onglets au clavier.** ←/→ passent à l'onglet voisin (en boucle), Début/Fin au premier/dernier, et l'activent (activation automatique, motif APG). Seul l'onglet actif est dans l'ordre de tabulation. Concerne les onglets du bureau et les catégories de « Nouveau produit ».
3. **Trésorerie lisible.** L'en-tête n'affiche jamais de centimes. Au-delà de 10 M€, forme courte (« 16,8 Md€ ») ; le montant exact reste au survol.
4. **Marché vide expliqué.** Quand aucune vente n'est connue sur 12 semaines, « Parts du marché » affiche « Aucune vente connue sur les 12 dernières semaines. »
5. **Lancement plus fluide.** La 3D se monte quand le navigateur est inactif (le plan 2D s'affiche avant) ; three.js part dans un fichier à part.
6. **Vérification du code.** oxlint, version exacte, avec règles React hooks ; script `npm run lint` et étape CI.

## Non-objectifs

- Réécrire les anciens textes du journal (montants d'avant ×100) : le journal ne garde que 200 lignes, ils disparaissent en jouant ; une sauvegarde v15 ne dit plus quelles lignes sont anciennes.
- Alléger l'historique des produits (1,3 Mo en 2020) : il nourrit le bilan des ventes du lot 33.
- Ne plus écrire les ventes au grand livre (option 2 écartée par l'utilisateur).

## Anti-objectifs

- Une statistique qui change de valeur après l'archivage (32 dernières semaines, recettes par origine sur 48 semaines, dépenses par produit, résultat de la semaine, compteurs de jalons).
- Une sauvegarde valide refusée, ou une sauvegarde trafiquée acceptée.

## Approches (grand livre)

1. **Archiver le passé** — retenue par l'utilisateur. Garde le grand livre comme source de la trésorerie ; migration v16 légère (champ `ledgerCut`).
2. Ne plus écrire les ventes au grand livre, trésorerie déduite de l'historique — gain plus grand, mais refonte de la règle d'argent, des statistiques et de la vérification.

## Décisions de construction (mes choix)

- `GameState.ledgerCut` : première semaine encore détaillée (1 = rien d'archivé). Migration v15 → v16 : `ledgerCut = 1` ; l'archivage se fait au changement d'année suivant.
- Identifiants d'archive : `${pid}:archive:vente` (vente), `${pid}:archive:fab` (fabrication), `archive:${type}` pour `charges|salaires|entretien|logistique` (charges) et `filiales|brevets` (vente). Semaine de l'archive = `ledgerCut − 1`. Les archives sont placées en tête du grand livre.
- Seules les écritures hebdomadaires sont regroupées : `${pid}:w${n}:vente|fab`, `w${n}:charges|salaires|entretien|logistique`, `filiales:${n}`, `brevets:${n}`. Contrats, salons, routes, jalons, rappels, développement restent intacts (compteurs de jalons).
- Linter : **oxlint** au lieu d'ESLint. typescript-eslint exige TypeScript < 6.1 alors que le projet est en TypeScript 7 ; oxlint analyse TypeScript sans dépendre du paquet `typescript`. Version 1.96.0 épinglée (publiée le 30/11/2026, plus de 2 semaines).
- Montant d'en-tête : nouvelle fonction `hudEur(cents)`.
- Onglets : petite aide partagée `tabKeys` dans `src/ui/game/tabs.ts`.

## Laissé au constructeur

Libellés des lignes d'archive, découpage exact des fichiers JS, règles oxlint supplémentaires si elles ne lèvent pas de faux positifs.
