#!/usr/bin/env bash
# Construit le paquet Arch à partir du .deb, dans un conteneur archlinux:base-devel.
# Usage (en root dans le conteneur) : packaging/arch/build.sh <chemin/IdleDataLab_X.Y.Z_amd64.deb> <dossier_sortie>
set -euo pipefail
deb="$(realpath "$1")"
out="$(realpath -m "$2")"
version="$(basename "$deb" | sed -E 's/^IdleDataLab_(.+)_amd64\.deb$/\1/')"
here="$(cd "$(dirname "$0")" && pwd)"
work="$(mktemp -d)"
cp "$here/PKGBUILD" "$deb" "$work/"
sum="$(sha256sum "$deb" | cut -d' ' -f1)"
sed -i -e "s/^pkgver=.*/pkgver=${version}/" -e "s/^sha256sums=.*/sha256sums=('${sum}')/" "$work/PKGBUILD"
id builder >/dev/null 2>&1 || useradd -m builder
chown -R builder "$work"
# makepkg refuse de tourner en root ; -d : les dépendances sont vérifiées à l'installation ci-dessous.
su builder -c "cd '$work' && makepkg -f -d --noconfirm"
mkdir -p "$out"
cp "$work"/idledatalab-"${version}"-*-x86_64.pkg.tar.zst "$out/"
# Vérifie que les dépendances se résolvent et que le paquet s'installe proprement.
pacman -Sy --noconfirm >/dev/null
pacman -U --noconfirm "$out"/idledatalab-"${version}"-*-x86_64.pkg.tar.zst >/dev/null
test -x /usr/bin/idledatalab
pacman -Qi idledatalab | sed -n '1,3p'
ls "$out"
