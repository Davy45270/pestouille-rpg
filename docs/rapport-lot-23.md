# Rapport du lot 23 — Atlas et budget du build

## Atlas

Les quatre cadres figuraient déjà dans les tables du lot 22. Les atlas et les tables de ces cadres étaient déjà cohérents sur le commit de départ `7b6841c`. Le test d’atlas y a validé les 31 cas.

| Table de découpe | Cadres vérifiés |
|---|---|
| `e04-recrutement` | `sprite-bouton-oui`, `sprite-bouton-non` |
| `m01-dialogue` | `sprite-aubepin-portrait` |
| `m02-bois` | `sprite-cadre-bois` |

## Réencodage des images

Les cinq tables fixent le réglage `webp_near_lossless`. La découpe complète et le mode `--webp` utilisent le même encodeur. Les PNG de référence, la géométrie des cadres et les masques alpha sont conservés. Les poids et empreintes des fichiers livrés figurent dans `assets/liste-assets.json`, et `assets-budget.json` reprend les poids mesurés avec le gain par fichier.

| WebP | Avant (o) | Après (o) | Gain (o) | Réglage `-near_lossless` | SSIM fond blanc | SSIM fond noir |
|---|---:|---:|---:|---:|---:|---:|
| `m01-fonds.webp` | 652 410 | 530 114 | 122 296 | 20 | 0,99008035 | 0,99003033 |
| `m02-fonds.webp` | 120 636 | 101 580 | 19 056 | 20 | 0,98328550 | 0,98305330 |
| `pestouille-north.webp` | 53 596 | 45 454 | 8 142 | 80 | 0,99993443 | 0,99990706 |
| `pestouille-south.webp` | 60 722 | 52 154 | 8 568 | 80 | 0,99996173 | 0,99994851 |
| `pestouille-east.webp` | 63 128 | 54 378 | 8 750 | 80 | 0,99995936 | 0,99994433 |
| **Total des WebP livrés** | **1 791 456** | **1 624 644** | **166 812** | | | |

Le réglage complet de cwebp 1.6.0 est `-lossless -m 6 -q 100 -near_lossless N`. La chaîne a produit des fichiers identiques octet pour octet aux essais mesurés. ImageMagick 7.1.2-35 affiche la dissimilarité normalisée entre parenthèses pour cette métrique. Les scores du tableau valent 1 moins cette valeur. La mesure sur deux fonds opaques couvre les couleurs visibles, tandis que la mesure `AE` du canal alpha a donné zéro pixel modifié pour les cinq fichiers.

La revue des cinq montages avant/après sur fond gris clair a porté sur les détails des décors, les contours du dragon et ses petits effets d’animation. Aucun écart visible n’a été relevé. Les essais à 0 donnaient 0,97994 et 0,97185 sur fond blanc pour les deux fonds. Le réglage 80 a été préféré à 60 pour les sprites afin de conserver une meilleure fidélité à leurs couleurs.

```bash
mkdir -p /tmp/pest23/before
cp public/assets/{m01-fonds,m02-fonds,pestouille-north,pestouille-south,pestouille-east}.webp /tmp/pest23/before/
env -u NEAR_LOSSLESS python3 tools/assets/decouper.py --webp \
  m01-fonds m02-fonds pestouille-north pestouille-south pestouille-east

for atlas in m01-fonds m02-fonds pestouille-north pestouille-south pestouille-east; do
  avant="/tmp/pest23/before/$atlas.webp"
  apres="public/assets/$atlas.webp"
  for fond in white black; do
    magick compare -metric SSIM -background "$fond" -alpha remove -alpha off "$avant" "$apres" null:
  done
  magick compare -metric AE -channel A "$avant" "$apres" null:
done
```

## Poids du dist

L’import global du contenu Web couvre désormais les sept familles que lit `buildGameData`. Les autres fichiers nécessaires au jeu restent chargés par leurs imports explicites. Vite est passé de 197 à 196 modules transformés et le dist a perdu 909 octets de scripts. La précache compte toujours 70 entrées.

| Périmètre | Avant sur le lot 22 (o) | Après (o) | Ancien plafond (o) | Nouveau plafond (o) |
|---|---:|---:|---:|---:|
| Images | 1 856 494 | 1 689 682 | 1 790 000 | 1 790 000 |
| Scripts | 2 177 395 | 2 176 486 | 2 097 152 | 2 180 000 |
| Dist entier | 4 119 704 | 3 951 983 | 3 630 000 | 3 960 000 |

Après optimisation, il restait 79 334 octets au-dessus du plafond des scripts et 321 983 octets au-dessus du plafond total. Les marges au-dessus du poids mesuré sont de 0,16 % pour les scripts et 0,20 % pour le total.

## Commandes et sorties

Graphify a été interrogé sur « Pestouille RPG decouper.py WebP budget atlas et tests ». Le budget de 5 000 a rendu les 176 nœuds et 402 liens de la réponse. Les références réutilisées sont la procédure de développement (§ chaîne graphique et rôle auteur), le guide de la chaîne graphique (§ compression cwebp) et l’ADR 0009 (§ décision et conséquences).

Exécution avec Node.js 26.13.0. La configuration Vitest par défaut sélectionne les quatre fichiers unitaires. Le contrôle du dist utilise sa configuration CI dédiée et s’exécute sur le même build. Lors de la mesure initiale, le contrôle syntaxique du JavaScript a atteint son délai sous charge. Il est passé lors du contrôle final, avec son délai d’origine.

### Build

```text
npm notice run pestouille-rpg@0.1.0 build
npm notice run tsc --noEmit && npm run validate:content && vite build
npm notice run pestouille-rpg@0.1.0 validate:content
npm notice run node scripts/generate-validators.mjs --check && node scripts/validate-content.ts
Contenu valide. 12 créatures, 8 métiers, 15 quêtes du MVP, 1 quête de la tranche verticale, 1 boss. Graphe accessible.
vite v8.3.6 building client environment for production...
transforming...
✓ 196 modules transformed.
rendering chunks...
computing gzip size...
dist/registerSW.js                   0.13 kB
dist/manifest.webmanifest            0.53 kB
dist/index.html                      2.40 kB │ gzip:   0.93 kB
dist/assets/tuiles-SemN30xn.png      5.41 kB
dist/assets/index-BbzR1r8m.css      12.84 kB │ gzip:   3.68 kB
dist/assets/index-C-fjnx6Z.js    2,156.68 kB │ gzip: 485.69 kB

[plugin builtin:vite-reporter]
(!) Some chunks are larger than 2000 kB after minification. Consider:
- Using dynamic import() to code-split the application
- Use build.rolldownOptions.output.codeSplitting to improve chunking: https://rolldown.rs/reference/OutputOptions.codeSplitting
- Adjust chunk size limit for this warning via build.chunkSizeWarningLimit.
✓ built in 2.94s

PWA v2.0.0
mode      generateSW
precache  70 entries (3840.15 KiB)
files generated
  dist/sw.js
  dist/workbox-778a14ff.js
```

### Tests demandés

```text
npm notice run pestouille-rpg@0.1.0 npx
npm notice run 'vitest' run tests/ci/dist.test.ts tests/unit/atlas-generation.test.ts tests/unit/web-assets.test.ts tests/unit/assets-planches.test.ts tests/unit/assets-chaine.test.ts

 RUN  v5.1.0 /home/david/Projets/jeux/pestouille-rpg


 Test Files  4 passed (4)
      Tests  301 passed (301)
   Start at  14:29:22
   Duration  9.43s (tests 79%, import 13%, transform 7%, worker 1%)

```

### Contrôle du dist avec la configuration CI

```text
npm notice run pestouille-rpg@0.1.0 npx
npm notice run 'vitest' run --config vitest.ci.config.ts tests/ci/dist.test.ts

 RUN  v5.1.0 /home/david/Projets/jeux/pestouille-rpg


 Test Files  1 passed (1)
      Tests  4 passed (4)
   Start at  14:29:39
   Duration  4.40s (tests 84%, import 12%, transform 4%)

```

### Garde de marque et documentation

```text
npm notice run pestouille-rpg@0.1.0 npx
npm notice run 'vitest' run tests/unit/brand-guard.test.ts tests/unit/docs.test.ts

 RUN  v5.1.0 /home/david/Projets/jeux/pestouille-rpg


 Test Files  2 passed (2)
      Tests  12 passed (12)
   Start at  14:30:29
   Duration  611ms (tests 54%, import 24%, worker 16%, transform 6%)

```
