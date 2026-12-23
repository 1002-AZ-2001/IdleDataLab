#!/usr/bin/env bash
# Copie l'installeur Windows d'une construction Tauri et vérifie son nom.
# Utilisé par la CI des PR et par le workflow de release : un nom inattendu y fait échouer la construction.
#
# Usage : bash scripts/collect-bundle.sh <version> <dossier-sortie>
set -euo pipefail

if [ $# -ne 2 ]; then
  echo "Usage : bash scripts/collect-bundle.sh <version> <dossier-sortie>" >&2
  exit 2
fi
version="$1"
out="$2"

exe="src-tauri/target/release/bundle/nsis/IdleDataLab_${version}_x64-setup.exe"
if [ ! -e "$exe" ]; then
  echo "Fichier absent : $exe" >&2
  exit 1
fi
mkdir -p "$out"
cp "$exe" "$out/"
ls -l "$out"
