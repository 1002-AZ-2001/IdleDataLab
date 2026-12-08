# Lot 13 — Windows et macOS (conception)

## Intention

L'application de bureau n'existe aujourd'hui que pour Linux (.deb, AppImage, paquet Arch). Le lot 13 la
livre aussi sur Windows et macOS, pour que l'auteur et ses proches y jouent, avec la même mise à jour en
un clic que sur Linux.

Public visé : l'auteur et des proches, à qui on peut expliquer en une phrase comment passer
l'avertissement de sécurité du système. Pas le grand public pour l'instant.

## Décisions de l'utilisateur

- Pas de signature payante pour l'instant : installeurs Windows et macOS **non signés** par une autorité,
  avec une notice claire dans la release. La configuration doit permettre de brancher une signature plus
  tard sans rien refaire.
- Approche A : installeurs **et** mise à jour en un clic sur Windows et macOS (pas seulement les
  installeurs).

## Objectifs

1. Chaque release publie, en plus des fichiers Linux actuels :
   - `IdleDataLab_<version>_x64-setup.exe` : installeur Windows (NSIS), installation pour l'utilisateur
     courant, sans droits administrateur ;
   - `IdleDataLab_<version>_universal.dmg` : image macOS universelle (Intel et Apple Silicon).
2. La mise à jour en un clic marche sur Windows et macOS, avec la même vérification minisign
   (`src-tauri/updater-key.pub`) que sous Linux.
3. La CI des PR construit aussi Windows et macOS, pour qu'une casse se voie avant le merge.
4. Les notes de release expliquent comment ouvrir le jeu malgré l'avertissement de chaque système.
5. Aucune régression Linux : mêmes fichiers, mêmes noms, mêmes clés `linux-x86_64-*` dans `latest.json`.

## Hors périmètre

- Signature Authenticode (Windows) ou Developer ID et notarisation (Apple).
- Installeur `.msi`, Microsoft Store, Homebrew, Windows ARM, macOS séparés Intel / Apple Silicon.
- Changement du jeu lui-même (moteur, sauvegarde, interface de jeu).

## Anti-objectifs (échec même si « ça marche »)

- Une mise à jour Windows qui ferme le jeu sans avoir sauvegardé la partie.
- Une release qui part avec un `latest.json` incomplet : un joueur Windows ou Mac recevrait
  « plateforme inconnue » au lieu de la mise à jour.
- Un secret de signature écrit dans le dépôt, ou demandé à l'utilisateur dans la conversation.

## Contraintes vérifiées (sources)

- Machines GitHub Windows et macOS gratuites pour un dépôt public ; `macos-latest` est un Mac Apple
  Silicon. ([GitHub, facturation Actions](https://docs.github.com/en/billing/concepts/product-billing/github-actions),
  [GitHub, machines hébergées](https://docs.github.com/en/actions/reference/runners/github-hosted-runners))
- Windows non signé : SmartScreen affiche un avertissement au premier lancement d'un fichier téléchargé
  depuis un navigateur. ([Tauri, signature Windows](https://v2.tauri.app/distribute/sign/windows/))
- macOS 15 (Sequoia) : le clic droit puis « Ouvrir » ne contourne plus Gatekeeper ; il faut passer par
  Réglages système, puis Confidentialité et sécurité, puis « Ouvrir quand même ».
  ([Apple](https://developer.apple.com/news/?id=saqachfa))
- Sur les Mac Apple Silicon, une application téléchargée doit être au moins signée « ad hoc » (identité
  `-`), sinon elle ne se lance pas. Une application ad hoc peut quand même être annoncée comme
  « endommagée » ; le contournement est `xattr -dr com.apple.quarantine`.
  ([Tauri, signature macOS](https://v2.tauri.app/distribute/sign/macos/))
- Plugin updater : clés `windows-x86_64`, `darwin-aarch64`, `darwin-x86_64` dans `platforms` ; paquet de
  mise à jour Windows NSIS fourni par Tauri ; sur Windows, l'application est fermée par l'installeur au
  moment de l'installation ; le mode `passive` (défaut) passe `/P /R` à NSIS, qui relance le jeu après.
  ([Tauri, updater](https://v2.tauri.app/plugin/updater/))
- Universel macOS : `tauri build --target universal-apple-darwin`, avec les cibles Rust
  `aarch64-apple-darwin` et `x86_64-apple-darwin` installées ; fichier environ 2 fois plus gros.

## Approches considérées

- **A. Installeurs + mise à jour en un clic (choisie par l'utilisateur).** Construction native sur des
  machines Windows et macOS de GitHub, extension de `update.rs`, de `update-manifest.mjs` et de
  l'interface de mise à jour.
- **B. Installeurs seulement.** Moins de code ; mais les proches réinstallent à la main à chaque version.
- **Écartée : compilation croisée depuis Linux.** Marquée expérimentale par Tauri pour Windows, pas
  faisable proprement pour macOS.

## Conception

### Construction (release et CI)

- `release.yml` : deux nouveaux jobs, en parallèle du job Linux actuel, après `version` :
  - `windows` sur `windows-latest` : `npm ci`, `npm test`, `npx tauri build --bundles nsis` ; publie
    l'installeur `.exe` et son paquet de mise à jour.
  - `macos` sur `macos-latest` : cibles Rust `aarch64-apple-darwin` et `x86_64-apple-darwin`,
    `npx tauri build --target universal-apple-darwin --bundles app,dmg` ; publie le `.dmg` et l'archive de
    mise à jour `.app.tar.gz`.
  - Le job `release` attend les deux et rassemble tous les fichiers.
- `ci.yml` : mêmes constructions Windows et macOS dans les PR (sans publier), plus `cargo test` sur
  chaque système.
- Signature des installeurs par le système : aucune. Windows : rien de configuré. macOS : identité
  ad hoc `-` (`bundle.macOS.signingIdentity`). Une signature payante plus tard = ajouter des secrets et une
  ligne de configuration.

### Noms de fichiers publiés

Les noms exacts sont ceux que produit Tauri ; le plan les fixe après une première construction en CI.
Contraintes : contenir la version, rester stables d'une version à l'autre, être listés dans
`SHA256SUMS`.

### Manifeste de mise à jour (`scripts/update-manifest.mjs`)

- Nouvelles cibles : `windows-x86_64` (paquet de mise à jour NSIS), `darwin-aarch64` et `darwin-x86_64`
  (la même archive universelle `.app.tar.gz` pour les deux).
- Les 3 cibles Linux actuelles ne changent pas.
- Si un fichier attendu manque, le script échoue et la release n'est pas publiée (comportement actuel,
  étendu aux nouvelles cibles).
- Les signatures minisign restent faites dans le job `release`, sur Linux, avec les secrets existants.
  Les machines Windows et macOS ne reçoivent donc aucun secret.
- Fichier de mise à jour Windows : l'installeur `.exe` lui-même ou une archive `.nsis.zip`, selon ce
  qu'attend la version du plugin updater utilisée (les sources ne concordent pas : à trancher par un test).
- Archive macOS `.app.tar.gz` : si Tauri ne la produit pas sans la clé privée au moment de la
  construction, le job `macos` la crée lui-même (`tar -czf` du dossier `IdleDataLab.app`).
  ([Tauri, updater](https://v2.tauri.app/plugin/updater/) : le `.dmg` ne sert pas à la mise à jour.)

### Mise à jour en un clic (`src-tauri/src/update.rs`)

- Nouveaux types d'installation : `windows` (NSIS) et `macos` (application `.app`).
- Détection : Windows x86_64 installé par NSIS → `windows` ; macOS → `macos` ; Linux inchangé ; le reste
  (ou binaire de développement) → aucun.
- Cible demandée au manifeste : `windows-x86_64`, `darwin-aarch64` ou `darwin-x86_64` selon le
  processeur.
- **Windows : l'installation est séparée du téléchargement.** `install_update` télécharge et vérifie la
  signature, garde le paquet en mémoire, et répond « prêt » sans installer. L'installation se fait au
  redémarrage, **après** la sauvegarde de la partie : l'installeur ferme le jeu puis le relance (mode
  passif).
- macOS : comme l'AppImage (remplacement de l'application sur place, puis redémarrage).

### Interface (`src/update/*`, `src/ui/updates.tsx`)

- `InstallKind` accepte `windows` et `macos`.
- Libellés : « application Windows », « application macOS » au lieu de « application Linux » partout.
- Étape « Installation » sur Windows et Mac : pas de mention de mot de passe administrateur.
- Windows : bannière « Mise à jour prête. Redémarre le jeu pour l'installer. » ; le bouton
  « Redémarrer maintenant » sauvegarde, puis lance l'installation. Le compte à rebours automatique
  existant garde le même ordre : sauvegarde puis installation.
- Instructions manuelles (`installHints`) : lancer l'installeur `.exe` ; ouvrir le `.dmg` et glisser
  l'application dans Applications.

### Notes de release et README

- Tableau des fichiers : lignes Windows et macOS.
- Encadré « Premier lancement » :
  - Windows : « Informations complémentaires », puis « Exécuter quand même ».
  - macOS : glisser dans Applications ; au premier refus, Réglages système, puis Confidentialité et
    sécurité, puis « Ouvrir quand même » ; si macOS dit « endommagé », la commande
    `xattr -dr com.apple.quarantine /Applications/IdleDataLab.app`.

### Version

0.22.0 (nouvelle fonction, pas de changement de sauvegarde).

## Vérification

- Tests unitaires : cibles du manifeste (Node), types et cibles de mise à jour (Rust), libellés et
  instructions (TS).
- CI verte sur Linux, Windows et macOS.
- Après la release : `SHA256SUMS`, signatures des 5 paquets de mise à jour, `latest.json` avec 6 cibles.
- Limite assumée : personne ne lance les installeurs Windows et Mac dans cette session (pas de Mac ni de
  Windows ici). Premier vrai test chez l'auteur ; la mise à jour en un clic n'est vraiment éprouvée
  qu'au passage 0.22.0 → 0.22.1 ou suivante.

## Laissé au constructeur

- Noms exacts des fichiers Tauri, chemins dans `target/`, options du cache Rust par système.
- Forme du stockage du paquet Windows en attente (état géré par Tauri).
- Détection précise d'une installation NSIS sous Windows.

## Suite prévue

Lot 14 : plus de technologies de recherche dans le jeu (idée de l'utilisateur), à concevoir après ce lot.
