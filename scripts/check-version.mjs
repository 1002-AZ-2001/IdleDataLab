// Vérifie que la version est identique dans package.json et src-tauri/Cargo.toml, qu'elle a une
// section dans CHANGELOG.md, puis l'affiche.
import { readFileSync } from 'node:fs';

const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')).version;
const cargo = readFileSync(new URL('../src-tauri/Cargo.toml', import.meta.url), 'utf8').match(/^version\s*=\s*"([^"]+)"/m)?.[1];
if (!/^\d+\.\d+\.\d+$/.test(pkg)) {
  console.error(`Version invalide dans package.json : ${pkg}`);
  process.exit(1);
}
if (cargo !== pkg) {
  console.error(`Versions différentes : package.json ${pkg}, src-tauri/Cargo.toml ${cargo}`);
  process.exit(1);
}
const changelog = readFileSync(new URL('../CHANGELOG.md', import.meta.url), 'utf8');
if (!changelog.includes(`## [${pkg}]`)) {
  console.error(`CHANGELOG.md n'a pas de section « ## [${pkg}] » : décris les nouveautés de cette version.`);
  process.exit(1);
}
console.log(pkg);
