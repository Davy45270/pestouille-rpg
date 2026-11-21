# Lot 25 — Droits sur les dessins et fidélité des fonds

Le lot part du commit `2a7ed97`, qui charge les tuiles Tiled depuis les ressources publiques. Les 26 tables de découpe, les 50 manifestes, la provenance et la liste des ressources attribuent les droits sur les dessins à David Sevin sous `LicenseRef-David-Prive-Tous-Droits-Reserves`. La publication est réservée à ses jeux. Le code reste sous MIT.

## Fichiers modifiés

| Fichiers | Modification |
|---|---|
| `LICENSE-ASSETS.md`, `LICENSES/`, `NOTICE.md`, `README.md` | Texte de licence des dessins, liens vers ce texte et retrait du texte de licence Creative Commons précédemment joint. |
| `assets/source/*.decoupe.json`, `assets/cartes/decoupe.json` | Licence des planches, y compris les trois tables directionnelles auparavant sans champ licence. Paramètres d’encodage des fonds dans les deux tables concernées. |
| `assets/manifests/*.json`, `assets/export/*.manifest.json` | Régénération des 25 paires par `manifeste()` de `tools/assets/decouper.py`, à partir des tables et des JSON de cadres de référence et livrés. |
| `assets/provenance.json`, `assets/liste-assets.json` | Licences des dessins et des dérivés, suppression des attributions indéterminées pour les atlas mixtes, recalcul SHA-256 et tailles des fichiers modifiés dans la liste. |
| `docs/content-provenance/illustrations.md`, `docs/modding.md`, `docs/rapport-pestouille-directions.md`, `docs/reuse-decisions/{habillage-adaptatif,rendu-et-interface}.md` | Rectification des attributions et des droits. La fiche de rendu documente aussi le choix de la distribution Phaser. |
| `docs/reuse-decisions/{encodage-fonds,inventaire}.md` | Comparaison des modes d’encodage et référence depuis l’inventaire. |
| `tools/assets/decouper.py`, `packages/assets-pipeline/src/index.ts`, `scripts/check-licenses.ts` | Validation de la licence exacte des dessins et prise en charge des niveaux de fidélité par cadre. |
| `public/assets/{m01-fonds,m02-fonds}.webp`, `assets-budget.json` | Réencodage des fonds, mise à jour des poids et justification des plafonds. |
| `vite.config.ts` | Build avec la distribution Arcade minifiée du même paquet Phaser. Elle omet le moteur Matter, inutilisé dans le jeu. Le correctif CSP s’applique aux deux distributions. |
| `tests/unit/{assets-chaine,docs,lot13-preuves,web-assets,licence-dessins}.test.ts` | Attentes de licence corrigées et garde dédiée avec six contre-épreuves sur les métadonnées. |

## Fidélité des huit cadres

Mesures sur les cadres du JSON livré et les cadres de même nom dans le JSON de référence. Pour chaque paire, le PNG et le WebP sont recadrés avant d’aplatir séparément sur blanc et noir. Avec ImageMagick 7.1.2-35, le SSIM vaut 1 moins la dissimilarité normalisée entre parenthèses. Les colonnes RGBA utilisent le SSIM de la barrière en RGBA prémultiplié, avec une fenêtre de 7 × 7. Les huit canaux alpha sont identiques pixel par pixel avant et après.

| Atlas | Cadre | Blanc avant | Noir avant | RGBA avant | Blanc après | Noir après | RGBA après |
|---|---|---:|---:|---:|---:|---:|---:|
| m01-fonds | `sprite-carte-monde` | 0,99091 | 0,99091 | 0,98883 | 0,99091 | 0,99091 | 0,98883 |
| m01-fonds | `sprite-fond-combat-foret` | 0,98465 | 0,98465 | 0,98072 | 0,99403 | 0,99403 | 0,99273 |
| m01-fonds | `sprite-fond-foret` | 0,98755 | 0,98755 | 0,98442 | 0,99535 | 0,99535 | 0,99434 |
| m01-fonds | `sprite-fond-temple` | 0,99003 | 0,99003 | 0,98722 | 0,99003 | 0,99003 | 0,98722 |
| m01-fonds | `sprite-fond-village` | 0,99183 | 0,99183 | 0,98964 | 0,99183 | 0,99183 | 0,98964 |
| m01-fonds | `sprite-panneau-dialogue` | 0,99430 | 0,99430 | 0,99388 | 0,99256 | 0,99256 | 0,99310 |
| m02-fonds | `sprite-fond-campement` | 0,98672 | 0,98672 | 0,98345 | 0,99457 | 0,99457 | 0,99336 |
| m02-fonds | `sprite-fond-combat-roncier` | 0,98416 | 0,98416 | 0,97954 | 0,99400 | 0,99400 | 0,99239 |

Les essais uniformes ont couvert les niveaux `0, 20, 40, 60, 80, 100` avec cwebp 1.6.0. Le niveau 40 est le plus léger de ces essais à passer sur chaque cadre de `m02-fonds` (120 636 o et minimum RGBA 0,99239). Pour `m01-fonds`, 40 uniformément passerait à 652 410 o. Trois cadres de cet atlas passent à 20 et deux cadres de forêt requièrent 40. Le panneau de dialogue passe à 0. L’assemblage des pixels traités est encodé à 100 dans un unique VP8L. Avec l’effort `-q 100`, la variante laissant le panneau à 20 pesait 573 512 o. Le niveau 0 pour le panneau donne 573 418 o, le meilleur poids mesuré parmi les variantes conformes. Les PNG de référence et les coordonnées des cadres sont conservés.

Commandes de génération et de mesure. Le bloc ImageMagick illustre le recadrage depuis le JSON pour un cadre. Pour la mesure avant, le WebP provient de `git show 2a7ed97:public/assets/m01-fonds.webp` ou de son équivalent pour `m02-fonds`.

```sh
python3 tools/assets/decouper.py --webp m01-fonds m02-fonds
# m01-fonds.webp : 573418 o
# m02-fonds.webp : 120636 o

atlas=m01-fonds
cadre=sprite-fond-combat-foret
tmp=$(mktemp -d)
for fond in white black; do
  for fichier in "assets/export/$atlas.png" "public/assets/$atlas.webp"; do
    json="${fichier%.*}.json"
    coupe=$(jq -r --arg cadre "$cadre" '.frames[$cadre].frame |
      "\(.w)x\(.h)+\(.x)+\(.y)"' "$json")
    magick "$fichier" -crop "$coupe" +repage -background "$fond" \
      -alpha remove -alpha off "$tmp/${fichier##*.}.png"
  done
  magick compare -metric SSIM "$tmp/png.png" "$tmp/webp.png" null:
done
rm -r "$tmp"
```

## Poids

| Périmètre | Avant (o) | Après (o) | Plafond (o) |
|---|---:|---:|---:|
| `m01-fonds.webp` | 530 114 | 573 418 | 573 418 |
| `m02-fonds.webp` | 101 580 | 120 636 | 120 636 |
| WebP livrés | 1 624 644 | 1 687 004 | 1 687 004 |
| Dist, images | 1 689 682 | 1 752 042 | 1 790 000 |
| Dist, scripts | 2 176 648 | 2 064 036 | 2 180 000 |
| Dist entier | 3 952 145 | 3 901 893 | 3 960 000 |

Les deux WebP ajoutent 62 360 octets. La distribution Arcade économise 112 612 octets de scripts. Le calcul des plafonds du dist parcourt tous les fichiers et additionne séparément les scripts `*.js` et les images PNG, WebP, JPEG et SVG. Le contrôle syntaxique du JavaScript livré a relevé zéro appel à `eval` ou au constructeur `Function`. Les tuiles Tiled livrées pèsent 5 417 octets, sont identiques à la ressource publique et figurent parmi les 70 entrées du précache.

## Commandes et sorties

```text
$ npx vitest run tests/unit/licence-dessins.test.ts tests/unit/brand-guard.test.ts tests/unit/docs.test.ts tests/unit/assets-chaine.test.ts tests/unit/web-assets.test.ts tests/unit/atlas-generation.test.ts tests/unit/lot13-preuves.test.ts
Test Files  7 passed (7)
     Tests  106 passed (106)

$ npm run check:licenses
Licences : 559 paquets
Licences des dessins : conformes

$ npm run assets:check
Atlas, transparence, provenance, empreintes et budget vérifiés.

$ npm run lint
Code de sortie 0

$ npm run build
Contenu valide.
✓ 195 modules transformed.
dist/assets/index-DBuK9N_i.js   2,044.23 kB │ gzip: 451.64 kB
precache  70 entries (3791.24 KiB)
```

Vite signale que le bloc JavaScript dépasse son seuil d’avertissement de 2 000 kB. Les plafonds du dist figurent dans le tableau. La fonction `comparer_livre` de la barrière, appelée avec un SSIM minimal de 0,985, accepte les deux fonds. Le RMSE maximal est de 0,01457 pour un seuil de 0,01603 sur `m01-fonds`, et de 0,00756 pour un seuil de 0,01487 sur `m02-fonds`. Aucun cadre ne manque et aucun pixel ne bascule entre opaque et transparent.

### Contre-épreuve de licence

Mutation temporaire du champ `licence` de `assets/source/m01-fonds.decoupe.json` vers `CC-BY-4.0`, puis restauration de la table.

```text
$ npx vitest run tests/unit/licence-dessins.test.ts -t 'toutes les déclarations'
Test Files  1 failed (1)
     Tests  1 failed | 6 skipped (7)
assets/source/m01-fonds.decoupe.json : licence LicenseRef-David-Prive-Tous-Droits-Reserves requise

$ npm run check:licenses
assets/source/m01-fonds.decoupe.json : licence LicenseRef-David-Prive-Tous-Droits-Reserves requise
```

Les deux commandes ont rendu le code 1 sur la mutation et le code 0 après restauration. Une première passe a aussi repéré l’empreinte périmée de la table Tiled dans l’inventaire. Le recalcul a rétabli les trois tests d’intégrité concernés.

Le graphe local Graphify était absent. La procédure de développement, le guide de la chaîne graphique, la spécification du jeu et l’ADR sur les budgets ont été consultés directement. Travaux et commit locaux sur `main`.
