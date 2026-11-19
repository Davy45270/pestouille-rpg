#!/bin/sh
# Installe gitleaks 8.30.1 (linux x64) dans .tools/, empreinte SHA-256 vérifiée contre la valeur épinglée
# (fichier de sommes de la release). Utilisé par la CI et par le crochet pre-commit.
set -eu
VERSION=8.30.1
SHA256=551f6fc83ea457d62a0d98237cbad105af8d557003051f41f3e7ca7b3f2470eb
DEST=.tools
if [ -x "$DEST/gitleaks" ] && "$DEST/gitleaks" version 2>/dev/null | grep -qx "$VERSION"; then exit 0; fi
mkdir -p "$DEST"
ARCHIVE="$DEST/gitleaks_${VERSION}_linux_x64.tar.gz"
curl -fsSL -o "$ARCHIVE" "https://github.com/gitleaks/gitleaks/releases/download/v${VERSION}/gitleaks_${VERSION}_linux_x64.tar.gz"
echo "$SHA256  $ARCHIVE" | sha256sum -c -
tar -xzf "$ARCHIVE" -C "$DEST" gitleaks
"$DEST/gitleaks" version
