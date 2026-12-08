# Lot 13 — Windows et macOS : plan d'implémentation

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Publier IdleDataLab pour Windows (installeur NSIS) et macOS (.dmg universel), avec la mise à jour en un clic vérifiée par minisign, sans signature payante.

**Architecture:** Deux jobs GitHub Actions natifs (windows-latest, macos-latest) construisent les installeurs. Le job `release` existant (Linux) les signe avec minisign et écrit `latest.json`. `update.rs` reconnaît deux nouveaux types d'installation. Sous Windows, l'installation est différée au redémarrage, après la sauvegarde, parce que l'installeur ferme le jeu.

**Tech Stack:** Tauri 2, tauri-plugin-updater 2.14.1, Rust, TypeScript/React, Vitest, GitHub Actions.

**Spec:** `docs/superpowers/specs/2026-12-08-lot13-windows-macos-design.md`

## Global Constraints

- Aucune signature payante : Windows non signé ; macOS signé ad hoc (`bundle.macOS.signingIdentity: "-"`).
- Aucun secret sur les jobs Windows et macOS : la signature minisign reste dans le job `release` (Linux).
- Linux inchangé : mêmes fichiers, mêmes noms, mêmes clés `linux-x86_64-appimage|deb|arch`.
- Fichiers publiés (`<v>` = version) :
  - `IdleDataLab_<v>_x64-setup.exe` (installeur et fichier de mise à jour Windows) ;
  - `IdleDataLab_<v>_universal.dmg` (installation macOS) ;
  - `IdleDataLab_<v>_universal.app.tar.gz` (mise à jour macOS, archive contenant `IdleDataLab.app`).
- Clés `latest.json` : `windows-x86_64` → `.exe` ; `darwin-aarch64` et `darwin-x86_64` → même `.app.tar.gz`.
- Mode d'installation NSIS : utilisateur courant (`bundle.windows.nsis.installMode: "currentUser"`), mise à jour en mode passif (défaut du plugin : `/P /R`, l'installeur relance le jeu).
- Version 0.22.0. Pas de changement de format de sauvegarde (`GAME_VERSION` reste 10).
- Textes en français. Aucune donnée personnelle dans les fichiers commités : lancer le contrôle local décrit dans HANDOFF.md (jamais recopié dans le dépôt) avant chaque commit.

Faits vérifiés dans le code du plugin (`tauri-plugin-updater-2.14.1/src/updater.rs`) :
- Windows : `extract_exe` accepte l'installeur `.exe` brut (`infer::app::is_exe`). `install()` lance l'installeur puis appelle `std::process::exit(0)`.
- macOS : `install_inner` attend un `.tar.gz` qui contient `[AppName].app`.
- `tauri::utils::platform::bundle_type()` rend `Some(BundleType::Nsis)` pour un binaire NSIS. Sur macOS, il rend toujours `Some(BundleType::App)`, même pour un binaire de développement.

## Review Focus

1. Un joueur Windows reçoit une mise à jour en pleine partie. Attendu : rien ne se ferme avant « Redémarrer » ou la fin du compte à rebours, et la partie est sauvegardée avant l'installation. → Tâche 1 (`installe_au_redemarrage`) et Tâche 3 (ordre sauvegarde → redémarrage inchangé, erreur affichée).
2. Un job Windows ou macOS échoue, ou nomme son fichier autrement. Attendu : la release n'est pas publiée, plutôt qu'un `latest.json` incomplet. → Tâche 2 (manifeste refuse une cible manquante) et Tâche 4 (`collect-bundle.sh` échoue si un fichier manque, aussi en CI de PR).
3. Un Mac Intel demande la mise à jour. Attendu : cible `darwin-x86_64`, pas `darwin-aarch64`. → Tâche 1 (`cible_mac_selon_processeur`).
4. Un binaire de développement macOS (`tauri dev`, hors `.app`). Attendu : installation en un clic indisponible, comme sous Linux hors paquet. → Tâche 1 (`classify` exige un exécutable dans `.app/Contents/MacOS/`).
5. L'installeur Windows ne démarre pas (fichier refusé). Attendu : message lisible, le jeu reste ouvert. → Tâche 1 (`restart_app` rend `Err`) et Tâche 3 (message affiché).

---

### Task 1: Types d'installation Windows et macOS (Rust)

**Files:**
- Modify: `src-tauri/src/update.rs`
- Modify: `src-tauri/src/main.rs`

**Interfaces:**
- Produces (Rust, commandes Tauri inchangées de nom) :
  - `enum Kind { Appimage, Deb, Arch, Windows, Macos }` sérialisé en minuscules (`"windows"`, `"macos"`).
  - `fn classify(os: &str, bundle: Option<BundleType>, appimage_env: bool, pacman_owned: bool, exe_in_app_bundle: bool) -> Option<Kind>` (pure).
  - `fn mac_target(arch: &str) -> &'static str` : `"aarch64"` → `"darwin-aarch64"`, sinon `"darwin-x86_64"`.
  - `Kind::target(self) -> &'static str` : `Windows` → `"windows-x86_64"`, `Macos` → `mac_target(std::env::consts::ARCH)`.
  - `fn installs_on_restart(kind: Kind) -> bool` : vrai seulement pour `Windows`.
  - `pub struct PendingUpdate(Mutex<Option<(tauri_plugin_updater::Update, Vec<u8>)>>)` avec `Default`, géré par `app.manage` dans `main.rs`.
  - `install_update` : inchangé pour Linux et macOS. Pour `Windows`, il télécharge, vérifie, range `(update, bytes)` dans `PendingUpdate` et rend `Ok(version)` sans envoyer `Installing`.
  - `restart_app(app, pending: State<PendingUpdate>) -> Result<(), String>` : s'il y a un paquet en attente, `update.install(&bytes)`, qui quitte le processus ; en cas d'échec, `Err("Installation échouée : …")`. Sinon `app.restart()`.

- [ ] **Step 1: Write the failing tests** (module `tests` de `update.rs`)

```rust
#[test]
fn cibles_du_manifeste() {
    assert_eq!(Kind::Appimage.target(), "linux-x86_64-appimage");
    assert_eq!(Kind::Deb.target(), "linux-x86_64-deb");
    assert_eq!(Kind::Arch.target(), "linux-x86_64-arch");
    assert_eq!(Kind::Windows.target(), "windows-x86_64");
}

#[test]
fn cible_mac_selon_processeur() {
    assert_eq!(mac_target("aarch64"), "darwin-aarch64");
    assert_eq!(mac_target("x86_64"), "darwin-x86_64");
}

#[test]
fn reconnait_le_type_d_installation() {
    use BundleType::*;
    assert_eq!(classify("linux", Some(AppImage), false, false, false), Some(Kind::Appimage));
    assert_eq!(classify("linux", None, true, false, false), Some(Kind::Appimage));
    assert_eq!(classify("linux", Some(Deb), false, false, false), Some(Kind::Deb));
    assert_eq!(classify("linux", Some(Deb), false, true, false), Some(Kind::Arch));
    assert_eq!(classify("windows", Some(Nsis), false, false, false), Some(Kind::Windows));
    assert_eq!(classify("windows", Some(Msi), false, false, false), None);
    assert_eq!(classify("windows", None, false, false, false), None);
    assert_eq!(classify("macos", Some(App), false, false, true), Some(Kind::Macos));
    assert_eq!(classify("macos", Some(App), false, false, false), None); // tauri dev
    assert_eq!(classify("linux", None, false, false, false), None);
}

#[test]
fn installe_au_redemarrage() {
    assert!(installs_on_restart(Kind::Windows));
    for k in [Kind::Appimage, Kind::Deb, Kind::Arch, Kind::Macos] {
        assert!(!installs_on_restart(k));
    }
}

#[test]
fn types_serialises_en_minuscules() {
    assert_eq!(serde_json::to_string(&Kind::Windows).unwrap(), "\"windows\"");
    assert_eq!(serde_json::to_string(&Kind::Macos).unwrap(), "\"macos\"");
}
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `cargo test --manifest-path src-tauri/Cargo.toml`
Expected: compilation error (`Kind::Windows`, `classify`, `mac_target`, `installs_on_restart` absents).

- [ ] **Step 3: Implement in `update.rs` and `main.rs`**

- `detect()` calls `classify(std::env::consts::OS, bundle_type(), APPIMAGE set, owned_by_pacman() only if the bundle is Deb/Pacman, the exe path contains ".app/Contents/MacOS/")`. Linux additionally requires `target_arch = "x86_64"`. Windows requires `x86_64`. macOS accepts aarch64 and x86_64.
- The 1st doc comment block of the file: add Windows (deferred NSIS installer) and macOS (`.app` replaced in place).
- `main.rs`: `.manage(update::PendingUpdate::default())`.
- The 3 existing tests (`reconnait_un_paquet_zstd`, `sans_cle_la_fonction_est_desactivee`, old `cibles_du_manifeste`) stay green.

- [ ] **Step 4: Run tests to verify they pass**

Run: `cargo test --manifest-path src-tauri/Cargo.toml`
Expected: all tests PASS, no warnings about unused code on Linux.

- [ ] **Step 5: Commit**

```bash
git add src-tauri/src/update.rs src-tauri/src/main.rs
git commit -m "feat(bureau): types d'installation Windows et macOS, installation Windows au redémarrage"
```

### Task 2: Manifeste `latest.json` à 6 cibles

**Files:**
- Modify: `scripts/update-manifest.mjs`
- Test: `tests/update.test.ts` (describe « Manifeste latest.json de la release »)

**Interfaces:**
- Produces: `packageFiles(version)` gains `windows-x86_64: IdleDataLab_<v>_x64-setup.exe`, `darwin-aarch64` and `darwin-x86_64: IdleDataLab_<v>_universal.app.tar.gz`. `buildManifest` is unchanged in signature.
- `main()` signs each distinct file once (the universal archive serves 2 targets).

- [ ] **Step 1: Write the failing test** (replace the existing test)

```ts
it('donne une adresse et une signature pour Linux, Windows et macOS', async () => {
  // @ts-expect-error script Node sans déclaration de types
  const { buildManifest, packageFiles } = await import('../scripts/update-manifest.mjs');
  const files = packageFiles('0.22.0') as Record<string, string>;
  const signatures = Object.fromEntries(Object.keys(files).map((k) => [k, `sig-${files[k]}`]));
  const m = buildManifest({ version: '0.22.0', notes: 'n', pubDate: '2026-12-08T00:00:00.000Z', repository: 'o/r', signatures });
  expect(Object.keys(m.platforms).sort()).toEqual([
    'darwin-aarch64', 'darwin-x86_64', 'linux-x86_64-appimage', 'linux-x86_64-arch', 'linux-x86_64-deb', 'windows-x86_64',
  ]);
  expect(m.platforms['linux-x86_64-deb'].url).toBe('https://github.com/o/r/releases/download/v0.22.0/IdleDataLab_0.22.0_amd64.deb');
  expect(m.platforms['windows-x86_64'].url).toBe('https://github.com/o/r/releases/download/v0.22.0/IdleDataLab_0.22.0_x64-setup.exe');
  expect(m.platforms['darwin-aarch64'].url).toBe('https://github.com/o/r/releases/download/v0.22.0/IdleDataLab_0.22.0_universal.app.tar.gz');
  expect(m.platforms['darwin-x86_64']).toEqual(m.platforms['darwin-aarch64']);
  const { 'windows-x86_64': _w, ...sansWindows } = signatures;
  expect(() => buildManifest({ version: '0.22.0', notes: '', pubDate: '', repository: 'o/r', signatures: sansWindows })).toThrow(/Signature manquante pour windows-x86_64/);
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `npx vitest run tests/update.test.ts`
Expected: FAIL (platforms has only the 3 Linux keys).

- [ ] **Step 3: Implement** the new `packageFiles` entries. In `main()`, sign each distinct file once (`new Set(Object.values(...))`), then assign the signature to each target. Update the 1st comment line (« Signe les paquets de bureau d'une release »).

- [ ] **Step 4: Run the tests**

Run: `npm test`
Expected: PASS (whole suite).

- [ ] **Step 5: Commit**

```bash
git add scripts/update-manifest.mjs tests/update.test.ts
git commit -m "feat(release): latest.json pour Windows et macOS"
```

### Task 3: Interface de mise à jour (Windows et macOS)

**Files:**
- Modify: `src/update/desktop.ts`, `src/update/update.ts` (`installHints`), `src/ui/updates.tsx`
- Test: `tests/update.test.ts`

**Interfaces:**
- Consumes: Task 1 kinds `"windows"` and `"macos"`. `install_update` returns the version for Windows without installing. `restart_app` may reject with a readable string.
- Produces:
  - `InstallKind = 'appimage' | 'deb' | 'arch' | 'windows' | 'macos'`.
  - `describeInstall(state, kind)` : for `done` + `windows` → `` `Version ${v} prête. Redémarre le jeu pour l'installer.` ``. For `installing` + `windows` or `macos` → `'Installation…'`. Linux texts unchanged.
  - `installHints(version, 'desktop', kind)` : `windows` → ``[`IdleDataLab_${v}_x64-setup.exe`]`` ; `macos` → ``[`IdleDataLab_${v}_universal.dmg`]`` ; `kind` null → unchanged.
  - `restartDesktopApp(): Promise<void>` throws `Error` with the Rust message (fallback : « Redémarrage impossible : ferme puis rouvre le jeu. »).
  - `KIND_LABEL` : `windows: 'application Windows'`, `macos: 'application macOS'`, `none: 'application de bureau'`.

- [ ] **Step 1: Write the failing tests** (in describe « Mise à jour en un clic », renamed « Mise à jour en un clic (application de bureau) »)

```ts
it('Windows : prête au redémarrage, sans mot de passe', () => {
  expect(describeInstall({ step: 'done', version: '0.22.0' }, 'windows')).toBe('Version 0.22.0 prête. Redémarre le jeu pour l’installer.');
  expect(describeInstall({ step: 'installing' }, 'windows')).toBe('Installation…');
  expect(describeInstall({ step: 'installing' }, 'macos')).toBe('Installation…');
  expect(describeInstall({ step: 'done', version: '0.22.0' }, 'macos')).toMatch(/installée/);
});

it('fichier proposé pour Windows et macOS', () => {
  expect(installHints('0.22.0', 'desktop', 'windows')).toEqual(['IdleDataLab_0.22.0_x64-setup.exe']);
  expect(installHints('0.22.0', 'desktop', 'macos')).toEqual(['IdleDataLab_0.22.0_universal.dmg']);
});
```

(The apostrophe in the expected text matches the file's typographic convention: check `describeInstall` 'done' Linux text and use the same character.)

- [ ] **Step 2: Run to verify they fail**

Run: `npx vitest run tests/update.test.ts`
Expected: FAIL (unknown kind, wrong text).

- [ ] **Step 3: Implement**
- `asSupport` accepts the 2 new kinds.
- `updates.tsx`, `restart()` : wrap `restartDesktopApp()` in try/catch ; on error, pass the install state to `{ step: 'error', message }`, via the existing setter. If there is none, add `failInstall(message)` to `Updates`. Do not touch the order « save, then restart ».
- Update the comments that say « application Linux » for the shared code (`desktop.ts` header, `updates.tsx` line 54 and line 116).
- « Après le téléchargement, installe le paquet de ton système : » stays.

- [ ] **Step 4: Run**

Run: `npm test && npx tsc -b --noEmit` (or the project's type check script)
Expected: PASS, no type errors.

- [ ] **Step 5: Commit**

```bash
git add src/update tests/update.test.ts src/ui/updates.tsx
git commit -m "feat(mise à jour): interface Windows et macOS"
```

### Task 4: Construction Windows et macOS (config Tauri, CI, release)

**Files:**
- Modify: `src-tauri/tauri.conf.json`
- Create: `scripts/collect-bundle.sh`
- Modify: `.github/workflows/ci.yml`, `.github/workflows/release.yml`

**Interfaces:**
- Consumes: the file names of the Global Constraints. `node scripts/update-manifest.mjs` (Task 2) expects all 6 targets' files in `files/`.
- Produces: `scripts/collect-bundle.sh <windows|macos> <version> <dossier-sortie>`. It copies the expected files and exits with code 1 and the message `Fichier absent : <chemin>` if one is missing.
  - `windows` : `src-tauri/target/release/bundle/nsis/IdleDataLab_<v>_x64-setup.exe`.
  - `macos` : `src-tauri/target/universal-apple-darwin/release/bundle/dmg/IdleDataLab_<v>_universal.dmg`, plus `tar -czf <out>/IdleDataLab_<v>_universal.app.tar.gz -C src-tauri/target/universal-apple-darwin/release/bundle/macos IdleDataLab.app`.

- [ ] **Step 1: Config Tauri.** In `bundle`, add `"windows": { "nsis": { "installMode": "currentUser" } }` and `"macOS": { "signingIdentity": "-", "minimumSystemVersion": "10.15" }`. Leave `targets` unchanged : the `--bundles` flag chooses per job.

- [ ] **Step 2: Write `scripts/collect-bundle.sh`** (`set -euo pipefail`, usage on bad arguments, exit code 2). Check locally :

Run: `bash scripts/collect-bundle.sh windows 0.0.0 /tmp/x; echo $?`
Expected: `Fichier absent : src-tauri/target/release/bundle/nsis/IdleDataLab_0.0.0_x64-setup.exe` then `1`.

- [ ] **Step 3: `ci.yml`.** Add a `desktop-other` job with `strategy.matrix.os: [windows-latest, macos-latest]`, `fail-fast: false`, `defaults.run.shell: bash`. Steps :
  - checkout, setup-node 22 (cache npm), `npm ci` ;
  - `dtolnay/rust-toolchain@stable`, with `targets: aarch64-apple-darwin,x86_64-apple-darwin` on macOS only ;
  - `Swatinem/rust-cache@v2` (workspaces src-tauri) ;
  - `cargo test --manifest-path src-tauri/Cargo.toml` ;
  - build : Windows `npx tauri build --bundles nsis` ; macOS `npx tauri build --target universal-apple-darwin --bundles app,dmg` ;
  - `bash scripts/collect-bundle.sh <windows|macos> "$(node scripts/check-version.mjs)" out`.

  This last step validates the names before merge.

- [ ] **Step 4: `release.yml`.**
  - Add the `windows` and `macos` jobs, `needs: version`, `if: needs.version.outputs.exists == 'false'`. Same steps as CI, plus `npm test`. They upload the `windows` and `macos` artifacts (`if-no-files-found: error`).
  - `release` job : `needs: [version, build, arch, windows, macos]`.
  - Notes : 2 rows in the table :
    - `IdleDataLab_${VERSION}_x64-setup.exe` → « Windows 10 et 11 : lancer l'installeur » ;
    - `IdleDataLab_${VERSION}_universal.dmg` → « macOS 10.15+ (Intel et Apple Silicon) : ouvrir puis glisser IdleDataLab dans Applications ».
  - A « Premier lancement (Windows et macOS) » section, before the table, with the spec texts. The `xattr -dr com.apple.quarantine /Applications/IdleDataLab.app` command goes in backticks.
  - Header comment of the file : mention Windows and macOS.

- [ ] **Step 5: Validate the YAML locally**

Run: `python3 -c "import yaml,sys;[yaml.safe_load(open(f)) for f in sys.argv[1:]]" .github/workflows/ci.yml .github/workflows/release.yml && node -e "JSON.parse(require('fs').readFileSync('src-tauri/tauri.conf.json'))" && npx tauri build --bundles deb --no-bundle 2>&1 | tail -3`
Expected: no error. Tauri accepts the config (the schema validation passes). `--no-bundle` limits the build to the binary ; if the flag does not exist, run `cargo check --manifest-path src-tauri/Cargo.toml` after `npm run build`.

- [ ] **Step 6: Commit, push, check CI**

```bash
git add src-tauri/tauri.conf.json scripts/collect-bundle.sh .github/workflows/ci.yml .github/workflows/release.yml
git commit -m "ci: construction Windows (NSIS) et macOS (dmg universel)"
git push -u origin claude/relaxed-carson-b6ogyz
```

Expected: CI `desktop-other` green on windows-latest and macos-latest, and the collect step lists the expected files. If a name differs, fix `collect-bundle.sh`, `packageFiles` (Task 2) and the Global Constraints together, and record the ruling in the ledger.

### Task 5: Documentation et version 0.22.0

**Files:**
- Modify: `package.json`, `package-lock.json` (2 lines), `src-tauri/Cargo.toml`, `src-tauri/Cargo.lock` (idledatalab package)
- Modify: `CHANGELOG.md`, `README.md`, `docs/feuille-de-route.md`, spec (« Résultat » section)

- [ ] **Step 1: Version 0.22.0** in the 4 files.

Run: `node scripts/check-version.mjs`
Expected: fails until the CHANGELOG has `## [0.22.0]`, then prints `0.22.0`.

- [ ] **Step 2: CHANGELOG `## [0.22.0]`** :
  - Windows and macOS applications, not signed by an authority, with the first-launch notice ;
  - one-click update on Windows (installed on restart, after the save) and macOS.

- [ ] **Step 3: README.**
  - Line 3 : « s'installe sur Linux, Windows et macOS ».
  - New section « Version Windows et macOS (non signée) », after the Linux section : files, first launch on Windows and macOS (spec texts), xattr command.
  - « Où sont mes parties ? » : « dans le profil de l'application de bureau ».
  - « Mises à jour » : a Windows line (downloaded and verified, installed on restart, no password) and a macOS line.
  - Architecture table : `src/update/` « application de bureau ».

- [ ] **Step 4: Roadmap.**
  - « Lot 13 — Windows et macOS (fait, 0.22) », 3 to 5 lines.
  - « Lot 14 — Plus de technologies de recherche (idée, à concevoir) ».

- [ ] **Step 5: Run everything**

Run: `node scripts/check-version.mjs && npm test && npm run build && cargo test --manifest-path src-tauri/Cargo.toml`, puis le contrôle local de données personnelles (HANDOFF.md)
Expected: `0.22.0`, all tests PASS, build OK; the local check finds nothing.

- [ ] **Step 6: Commit and push**

```bash
git add -A ':!HANDOFF.md'
git commit -m "docs: lot 13 Windows et macOS, version 0.22.0"
git push
```

Expected: CI green on the 3 systems (web, desktop, desktop-other ×2).
