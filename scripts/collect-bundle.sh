#!/usr/bin/env bash
# Rassemble les fichiers de bureau Windows ou macOS d'une construction Tauri et vérifie leurs noms.
# Utilisé par la CI des PR et par le workflow de release : un nom inattendu y fait échouer la construction.
#
# Usage : bash scripts/collect-bundle.sh <windows|macos> <version> <dossier-sortie>
set -euo pipefail

if [ $# -ne 3 ] || { [ "$1" != windows ] && [ "$1" != macos ]; }; then
  echo "Usage : bash scripts/collect-bundle.sh <windows|macos> <version> <dossier-sortie>" >&2
  exit 2
fi
os="$1"
version="$2"
out="$3"

need() {
  if [ ! -e "$1" ]; then
    echo "Fichier absent : $1" >&2
    exit 1
  fi
}

if [ "$os" = windows ]; then
  exe="src-tauri/target/release/bundle/nsis/IdleDataLab_${version}_x64-setup.exe"
  need "$exe"
  mkdir -p "$out"
  cp "$exe" "$out/"
else
  base="src-tauri/target/universal-apple-darwin/release/bundle"
  dmg="$base/dmg/IdleDataLab_${version}_universal.dmg"
  app="$base/macos/IdleDataLab.app"
  need "$dmg"
  need "$app"
  mkdir -p "$out"
  cp "$dmg" "$out/"
  # Archive lue par la mise à jour en un clic : elle doit contenir IdleDataLab.app à sa racine.
  tar -czf "$out/IdleDataLab_${version}_universal.app.tar.gz" -C "$base/macos" IdleDataLab.app
fi
ls -l "$out"
