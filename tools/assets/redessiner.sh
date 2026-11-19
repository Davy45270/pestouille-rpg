#!/usr/bin/env bash
# Rastérise les éléments redessinés (marques) : assets/redessine/<id>.svg -> public/assets/redessine/<id>.png
# Tailles : celles du cadre que l'élément remplace en jeu.
set -euo pipefail
cd "$(dirname "$0")/../.."
mkdir -p public/assets/redessine
while read -r id t; do
  svgo -q "assets/redessine/$id.svg" -o "/tmp/redessine-$id.min.svg"
  rsvg-convert -w "$t" -h "$t" "/tmp/redessine-$id.min.svg" -o "public/assets/redessine/$id.png"; rm "/tmp/redessine-$id.min.svg"
  oxipng -q -o 4 --strip safe "public/assets/redessine/$id.png"
done <<'L'
eglantine-portrait 128
eglantine-terrain 64
flammeche-pleine 32
flammeche-vide 32
cristal-luciole 32
fronde-lianes 48
graine-petard 48
nenuphine 96
nenuphine-lotus 96
L
