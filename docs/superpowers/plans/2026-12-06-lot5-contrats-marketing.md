# Lot 5 — Contrats, marketing et salons : plan d'implémentation

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal :** ajouter les contrats de développement, les campagnes de marketing avec hype, et les salons datés, avec la sauvegarde v5.

**Architecture :**
- Le contenu (clients, tailles, campagnes, salons, stands, constantes) va dans un nouveau fichier `src/content/business.ts`.
- Le moteur pur `src/game/engine.ts` gagne `contracts` et `shows` dans `GameState`, plus `hype` et `campaigns` dans `Product`.
- La boucle `tick` fait avancer les contrats actifs avec les produits actifs : l'équipe se partage entre tous les projets actifs.
- Les montants suivent l'époque avec `money(era) = round(base × era^0.6 / 100) × 100` (centimes), où `era = eraTech(calYear) / eraTech(1970)`.

**Tech Stack :** TypeScript, React 19, Vitest, Playwright (vérifs).

**Spec :** `docs/superpowers/specs/2026-12-06-lot5-contrats-marketing-design.md`

## Global Constraints

- Moteur pur et déterministe : hasard via `seeded(...)`, écritures du grand livre à identifiant unique, pas de double traitement d'une semaine.
- Montants en centimes, entiers.
- `GAME_VERSION = 5`. Migration v4 → v5 : `contracts: []`, `shows: []`, produits `hype: 0, campaigns: []`.
- Textes en français, ton du jeu. Noms parodiques.
- Un projet = un produit en développement OU un contrat actif. Limite = `locationDef(loc).parallel` (1 garage/atelier, 2 usine).
- Pénalité contrat = 30 % du paiement. Déception : note < 6 et hype ≥ 40 → perte de `hype × 10` fans (sans passer sous 0).
- Ventes : multiplicateur `1 + hype/100 × (1 − âge/6)` pour âge 0 à 5.
- Salons : CEX 1970→ janvier ; COMDIX 1979→2003 novembre ; E4 1995→2021 juin. Annonce 4 semaines avant.
- Animations coupées avec `prefers-reduced-motion`.

## Review Focus

1. Sauvegarde 0.13 (v4) avec un produit en développement : elle doit s'ouvrir, le produit garde son état, `hype = 0` (test de migration, tâche 1).
2. Contrat accepté alors qu'un produit est en cours au garage : refus clair « Un projet est déjà en cours. » (tâche 2).
3. Contrat dont les points sont atteints la semaine même de l'échéance : il est livré, pas raté (tâche 2).
4. Salon annoncé puis ignoré (message fermé) : rien n'est payé, aucune réannonce la même année (tâche 4).
5. Campagne achetée sans assez d'argent, ou deux fois : refus (tâche 3).

---

### Tâche 1 : contenu + état + sauvegarde v5

**Files :**
- Create: `src/content/business.ts`
- Modify: `src/content/hardware.ts` (GAME_VERSION 5), `src/game/engine.ts` (types, createGame), `src/game/save.ts` (migrate, checkWorld, versions acceptées)
- Test: `tests/game.test.ts` (describe « Lot 5 »)

**Interfaces (produits) :**
- `business.ts` :
  - `ClientDef { id; label; year; tech: number; design: number; job: string }` ;
  - `CLIENTS` : banque 1970, faculte 1970, ministere 1970, spatial 1970, arcade 1978, auto 1980, telecom 1985, web 1997, mobile 2008, cloud 2010 ;
  - `ContractSize = 'petit' | 'moyen' | 'grand'` ;
  - `CONTRACT_SIZES: { id; label; weeks; points; pay; location: LocationId }[]` (petit 4 sem, moyen 8, grand 12 et atelier) ;
  - `CONTRACT = { offers: 3, every: 12, founder: 7, penalty: 0.3, research: 2, fans: [5, 15, 40] }` ;
  - `CampaignDef { id; label; year; cost; hype; blurb }` et `CAMPAIGNS` (presse 1970 +10, tele 1980 +25, web 1995 +20, social 2007 +30) ;
  - `ShowDef { id; label; from; to: number | null; month; blurb }` et `SHOWS` ;
  - `StandDef { id: 'petit' | 'moyen' | 'grand'; label; location; cost; hype; fans }` et `STANDS` ;
  - `HYPE = { max: 100, weeks: 6, letdownScore: 6, letdownHype: 40, letdownFans: 10 }`.
- `engine.ts` :
  - `Contract { id; client; size; tech; design; techDone; designDone; weeks; pay; penalty; status: 'offer' | 'active' | 'done' | 'failed'; offeredWeek; startWeek: number | null; dueWeek: number | null; dev: { week; tech; design; research }[] }` ;
  - `ShowBooking { key: string; week: number; stand: StandDef['id']; done: boolean }` ;
  - `GameState.contracts: Contract[]`, `GameState.shows: ShowBooking[]`, `Product.hype: number`, `Product.campaigns: string[]` ;
  - `InboxItem.kind` gagne `'show'` ;
  - `money(s: GameState, base: number): number` (montant à l'époque).

- [ ] Test `migre une partie 0.13` : objet v4 avec un produit en `prototype` → `validateSave` ok, `version 5`, `contracts` vide, `shows` vide, produit `hype 0`, `campaigns []`.
- [ ] Test `refuse une hype hors bornes` : produit `hype: 150` → `validateSave` échoue.
- [ ] Lancer `npx vitest run tests/game.test.ts` → les deux échouent.
- [ ] Écrire contenu, types, `createGame` (offres initiales générées par la tâche 2 : ici `contracts: []`), migration, validation (contrat : statuts, entiers ≥ 0, client et taille connus ; booking : clé `show:<id>:<année>`, stand connu ; `hype` entier 0..100 ; campagnes connues et uniques).
- [ ] Mettre à jour les fixtures de tests existantes qui construisent des produits (ajouter `hype: 0, campaigns: []`).
- [ ] `npx tsc --noEmit -p . && npx vitest run` → tout passe.
- [ ] Commit `feat(lot5): contenu, état et sauvegarde v5`.

### Tâche 2 : contrats dans le moteur

**Files :** `src/game/engine.ts`, `tests/game.test.ts`

**Interfaces :**
- Consomme : tâche 1.
- Produit :
  - `refreshOffers(n: GameState): void` (interne, appelé par `createGame` et par `tick` quand `(week - 1) % CONTRACT.every === 0`) ;
  - `contractOffers(s): Contract[]` ;
  - `activeContracts(s): Contract[]` ;
  - `projectCount(s): number` (produits en dev + contrats actifs) ;
  - `contractLock(s, c): string | null` ;
  - `acceptContract(s, cid): Result` ;
  - `abandonContract(s, cid): Result` ;
  - `NextAction` gagne `{ kind: 'contract'; contract: Contract }`.

**Règles :**
- Offres tirées avec `seeded(\`offer:${week}:${i}\`)` parmi les clients de l'année. Taille au hasard parmi celles permises par le lieu.
- Demande = `round(points × client.tech|design × era)`. Paiement = `money(s, size.pay)`. Pénalité = `round(pay × 0.3 / 100) × 100`.
- Les offres non prises sont remplacées au renouvellement. On garde au plus les 20 derniers contrats finis.
- `acceptContract` :
  - refuse si `projectCount ≥ parallel` (« Un projet est déjà en cours. » ou « Déjà N projets en cours. ») ;
  - refuse si `contractLock` (lieu) ;
  - sinon `status: 'active'`, `startWeek = week`, `dueWeek = week + weeks`.
- `tick` :
  - chaque contrat actif reçoit `round((CONTRACT.founder × era + équipe / actifs) × devMult)`, en Technique comme en Design, plus `CONTRACT.research` points de recherche ;
  - « actifs » = produits actifs + contrats actifs ;
  - livré dès que `techDone ≥ tech && designDone ≥ design` (vérifié avant l'échéance) : paiement (ledger `${id}:paie`, kind `'vente'`), fans `CONTRACT.fans[i]`, inbox `report` « Contrat livré » ;
  - sinon, si `week + 1 ≥ dueWeek` : `failed`, pénalité (ledger `${id}:penalite`, kind `'charges'`), inbox « Contrat raté ».
- `startProduct` utilise `projectCount`. `bankrupt` retourne false s'il y a un contrat actif.

- [ ] Tests :
  - `propose 3 offres datées dès 1970` : `createGame().contracts` filtrés offres = 3, tous de clients `year ≤ 1970`, aucun « grand » au garage ;
  - `un contrat accepté occupe le garage` : accepter puis `startProduct` → `ok false` ; et l'inverse ;
  - `un petit contrat se livre seul et paie` : tick jusqu'à fin, cash augmenté de `pay` moins les charges, status `done` ;
  - `livré la semaine de l'échéance n'est pas raté` (demande calée pour être atteinte pile à la dernière semaine) ;
  - `un contrat raté coûte la pénalité` ;
  - `abandonner coûte la pénalité` ;
  - `les offres changent chaque trimestre`.
- [ ] Lancer → échec.
- [ ] Implémenter.
- [ ] `npx tsc --noEmit -p . && npx vitest run` → tout passe.
- [ ] Commit `feat(lot5): contrats de développement`.

### Tâche 3 : marketing et hype

**Files :** `src/game/engine.ts`, `tests/game.test.ts`

**Interfaces :**
- Produit :
  - `campaignsFor(s, p): { def: CampaignDef; cost: number; lock: string | null }[]` ;
  - `buyCampaign(s, pid, cid): Result` ;
  - `hypeBoost(p: Product, age: number): number`.

**Règles :**
- Achat possible si le produit est en développement, si la campagne est déjà sortie à cette date, si elle n'a pas déjà été achetée pour ce produit, et si `cash ≥ coût`.
- Effet : `hype = min(100, hype + def.hype)`, ledger `${pid}:pub:${cid}` (kind `'dev'`), log.
- Ventes : multiplier `q.acc +=` par `hypeBoost(q, age)`.
- Sortie (`releaseProduct`) : si `score < 6 && hype ≥ 40` → `n.fans = max(0, fans − hype × 10)`, log et message « Déception ».

- [ ] Tests :
  - `la presse est dispo en 1970, la télé non` ;
  - `acheter deux fois la même campagne échoue` ;
  - `sans argent, refus` ;
  - `la hype augmente les premières ventes` (deux mondes identiques, l'un avec hype 50, unités sur 6 semaines plus grandes ; égales à partir de la semaine 6) ;
  - `un mauvais produit très attendu fait perdre des fans`.
- [ ] Lancer → échec.
- [ ] Implémenter.
- [ ] Tests au vert.
- [ ] Commit `feat(lot5): campagnes de marketing et hype`.

### Tâche 4 : salons

**Files :** `src/game/engine.ts`, `tests/game.test.ts`

**Interfaces :**
- Produit :
  - `showWeek(s, showId, year): number` (semaine de jeu du 1er jour du mois) ;
  - `standsFor(s, key): { def: StandDef; cost: number; lock: string | null }[]` ;
  - `bookShow(s, iid, standId): Result` (l'inbox `show` est consommée).

**Règles :**
- Dans `tick`, après `n.week += 1` : pour chaque salon actif l'année de `n.week + 4`, si `showWeek === n.week + 4` et que la clé `show:<id>:<année>` n'est ni dans `seen` ni réservée → `seen.push(key)`, inbox `show` (ref = key, titre « Salon CEX 1975 », lignes : date, effet).
- Fermer le message (`ack`) = ne pas y aller.
- `bookShow` : vérifie le lieu, puis paie maintenant (ledger `${key}:stand`, kind `'dev'`) et ajoute la réservation `{ key, week, stand, done: false }`.
- Dans `tick`, quand `week === booking.week && !done` : `+stand.hype` à chaque produit en développement (plafond 100), `+stand.fans` aux fans, `done = true`, log.

- [ ] Tests :
  - `CEX est annoncé 4 semaines avant` (partie au 1er décembre 1970, tick jusqu'à l'annonce : inbox `show` ref `show:cex:1971`) ;
  - `COMDIX n'existe pas avant 1979 ni après 2003` (`showWeek` / annonce absente en 1978, 2004) ;
  - `le grand stand demande l'usine` ;
  - `ignorer un salon ne coûte rien et ne réannonce pas` ;
  - `un stand donne hype et fans la semaine du salon`.
- [ ] Lancer → échec.
- [ ] Implémenter.
- [ ] Tests au vert.
- [ ] Commit `feat(lot5): salons`.

### Tâche 5 : interface

**Files :**
- `src/ui/game/Office.tsx` (onglet `contrats`, icône `briefcase` à ajouter dans `Icon.tsx`) ;
- `src/ui/game/Dialogs.tsx` (`MarketingDialog`, `ShowDialog`) ;
- `src/ui/game/GameApp.tsx` (bouton Marketing, dialogue de salon depuis l'inbox, `NextAction` contrat, carte de contrat dans le bandeau du haut) ;
- `src/ui/game/Garage.tsx` (dossier contrat sur le bureau, bulles du contrat, mégaphone) ;
- `src/ui/game/game.css`.

**Interfaces :** consomme les fonctions des tâches 2 à 4.

- [ ] Onglet Contrats :
  - offres (client, travail demandé, T/D, durée, paiement, pénalité, bouton « Accepter », désactivé avec raison) ;
  - contrat en cours (barres T/D, semaines restantes, « Abandonner (pénalité X) ») ;
  - 5 derniers contrats finis.
- [ ] Bandeau du haut : un contrat actif s'affiche comme un produit (client · « Contrat », barres T/D, semaines restantes).
- [ ] Bouton « Marketing » (icône mégaphone) sur la carte du produit en développement.
  - Il ouvre `MarketingDialog` : jauge de hype, campagnes avec coût, effet et raison du verrou.
  - Il est aussi accessible pendant que le temps tourne (la fenêtre met en pause comme les autres).
- [ ] Message `show` → `ShowDialog` : 3 stands (coût, hype, fans, verrou), bouton « Ne pas y aller ».
- [ ] Garage : dossier sur le bureau du fondateur pendant un contrat ; bulles T/D issues de `contract.dev` ; mégaphone animé une semaine après un achat de campagne (`prefers-reduced-motion` : rien).
- [ ] Vérif Playwright à 1280/375/320 : nouvelle partie, onglet Contrats, accepter, livraison, campagne, salon. Aucun débordement, aucune erreur console.
- [ ] `tsc`, `vitest`, `vite build`.
- [ ] Commit `feat(lot5): interface contrats, marketing et salons`.

### Tâche 6 : équilibrage, docs, livraison

**Files :** `src/content/business.ts` (chiffres), `README.md`, `CHANGELOG.md` (`## [Non publié]`), `docs/feuille-de-route.md`.

- [ ] Bot 50 ans (fichier de test temporaire hors `tests/`), avec trois cibles :
  - au garage, un petit contrat rapporte nettement plus que ses semaines de loyer ;
  - à l'usine, enchaîner les contrats rapporte moins par semaine que le bot avec produits ;
  - une campagne rapporte plus qu'elle ne coûte seulement si la note ≥ 7.

  Ajuster les bases.
- [ ] Docs.
- [ ] Grep e-mail.
- [ ] Push.
- [ ] HANDOFF.
- [ ] Demander l'accord pour la PR 0.14.0.
