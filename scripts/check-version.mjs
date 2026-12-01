// Vérifie que la version est identique dans package.json et src-tauri/Cargo.toml, puis l'affiche.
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
console.log(pkg);
