// Signe les paquets de bureau d'une release (Linux, Windows, macOS) et écrit latest.json, le manifeste lu par la mise à jour
// en un clic de l'application (src-tauri/src/update.rs).
//
// Usage : node scripts/update-manifest.mjs <dossier> <version> <fichier-nouveautés>
// Clé : variables TAURI_SIGNING_PRIVATE_KEY et TAURI_SIGNING_PRIVATE_KEY_PASSWORD (secrets GitHub).
// Sans clé, rien n'est signé : la release est publiée sans mise à jour en un clic.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * Paquet de chaque cible du manifeste (clé de `platforms`, lue par update.rs).
 * Windows : l'installeur NSIS lui-même. macOS : une archive universelle pour Intel et Apple Silicon.
 */
export function packageFiles(version) {
  const mac = `IdleDataLab_${version}_universal.app.tar.gz`;
  return {
    'linux-x86_64-appimage': `IdleDataLab_${version}_amd64.AppImage`,
    'linux-x86_64-deb': `IdleDataLab_${version}_amd64.deb`,
    'linux-x86_64-arch': `idledatalab-${version}-1-x86_64.pkg.tar.zst`,
    'windows-x86_64': `IdleDataLab_${version}_x64-setup.exe`,
    'darwin-aarch64': mac,
    'darwin-x86_64': mac,
  };
}

/** Manifeste au format du plugin updater de Tauri. `signatures` : contenu des fichiers .sig par cible. */
export function buildManifest({ version, notes, pubDate, repository, signatures }) {
  const files = packageFiles(version);
  const platforms = {};
  for (const [target, file] of Object.entries(files)) {
    if (!signatures[target]) throw new Error(`Signature manquante pour ${target}`);
    platforms[target] = {
      signature: signatures[target],
      url: `https://github.com/${repository}/releases/download/v${version}/${encodeURIComponent(file)}`,
    };
  }
  return { version, notes, pub_date: pubDate, platforms };
}

function main() {
  const [dir, version, notesFile] = process.argv.slice(2);
  if (!dir || !/^\d+\.\d+\.\d+$/.test(version ?? '')) {
    console.error('Usage : node scripts/update-manifest.mjs <dossier> <version> <fichier-nouveautés>');
    process.exit(2);
  }
  const pubkey = readFileSync(new URL('../src-tauri/updater-key.pub', import.meta.url), 'utf8').trim();
  if (!process.env.TAURI_SIGNING_PRIVATE_KEY) {
    if (pubkey) console.log('::warning::Clé de signature absente : cette release sera publiée sans latest.json (mise à jour en un clic indisponible).');
    else console.log('Pas de clé de signature : mise à jour en un clic désactivée.');
    return;
  }
  if (!pubkey) {
    console.error('src-tauri/updater-key.pub est vide : ajoute la clé publique, sinon le jeu ne pourra pas vérifier les mises à jour.');
    process.exit(1);
  }
  const files = packageFiles(version);
  // Chaque fichier n'est signé qu'une fois (l'archive macOS sert à deux cibles).
  const signatureOf = {};
  for (const file of new Set(Object.values(files))) {
    const path = join(dir, file);
    if (!existsSync(path)) {
      console.error(`Fichier absent : ${path}`);
      process.exit(1);
    }
    execFileSync('npx', ['tauri', 'signer', 'sign', path], { stdio: ['ignore', 'ignore', 'inherit'], env: process.env });
    signatureOf[file] = readFileSync(`${path}.sig`, 'utf8').trim();
  }
  const signatures = Object.fromEntries(Object.entries(files).map(([target, file]) => [target, signatureOf[file]]));
  const manifest = buildManifest({
    version,
    notes: notesFile && existsSync(notesFile) ? readFileSync(notesFile, 'utf8').trim() : '',
    pubDate: new Date().toISOString(),
    repository: process.env.GITHUB_REPOSITORY ?? '1002-AZ-2001/IdleDataLab',
    signatures,
  });
  writeFileSync(join(dir, 'latest.json'), `${JSON.stringify(manifest, null, 2)}\n`);
  console.log(`latest.json écrit pour ${Object.keys(manifest.platforms).join(', ')}.`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main();
