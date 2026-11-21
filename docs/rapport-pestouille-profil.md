# Profil de Pestouille

Pestouille utilise les 19 poses de la planche de profil pour le repos, la marche, l’attaque et la réaction aux dégâts. L’est joue l’atlas à l’endroit et l’ouest le joue en miroir. La quatrième pose d’attaque conserve la boule de feu. La course, le vol, le souffle dédié, le sommeil et la victoire de profil utilisent les cadres de la planche 02 à leur facteur de rendu de 0,75.

| Animation | Cadres dans chaque direction | Cadence |
|---|---:|---:|
| Repos | 4 | 6 i/s |
| Marche | 6 | 8 i/s |
| Attaque | 6 | 10 i/s |
| Blessé | 3 | 8 i/s |

## Boîtes et mesures par image

Le JPEG de David fait 1280×640. Son empreinte SHA-256 `f508008dcb9e859052d65ee27a00cdb34eb5e33c1748681a7225f798e3fa5c1b` correspond au registre source. La planche est restée en lecture seule. La vérification visuelle a comparé les 19 découpes au JPEG et à leur miroir sur fond gris, avec une attention particulière au souffle et aux effets de blessure.

La chaîne exclut les zones de quadrillage, franges JPEG comprises, avant la projection `noir-jpeg`. Les bandes et les boîtes sont enregistrées dans `assets/source/pestouille-east.decoupe.json`. Exemples mesurés sur les traits verticaux et horizontaux, respectivement RVB (146, 115, 94) et (170, 136, 108). Le contrôle balaie les pixels visibles avec une tolérance de ±2 par canal autour de douze échantillons.

Les cadres font 64×64 avec un pivot (0,5 ; 1). La bande centrale du corps (colonnes 15 à 38) occupe exactement 45 px de haut dans les 19 cadres. Tous les pieds atteignent la ligne 63. Les effets peuvent remonter au-dessus de la ligne 19. Aucun cadre n’a de pixel semi-transparent. La silhouette de référence est issue d’un seuil de 32 sur le maximum RVB du JPEG, contre 36 pour le détourage. Le contour est défini par le voisinage à huit pixels. Un pixel de contour est quasi noir si son maximum RVB est inférieur à 40. Le RMSE RVB normalisé compare les pixels opaques livrés à la projection brute du JPEG.

| Pose | Boîte L×H+X+Y | Sommet Y / centre X du corps | Aire opaque / réf. et écart | Quasi noirs / contour | Quadrillage contour / total | Lignes visibles | RMSE |
|---|---|---|---|---|---|---|---|
| idle-a | 144×131+41+22 | 22 / 120 | 1360 / 1354 (0.44%) | 0 / 219 | 0 / 0 | 19–63 | 0.0063 |
| idle-b | 141×131+255+22 | 22 / 332 | 1338 / 1349 (0.82%) | 0 / 225 | 0 / 0 | 19–63 | 0.0070 |
| idle-c | 143×131+466+22 | 22 / 544 | 1367 / 1369 (0.15%) | 0 / 225 | 0 / 0 | 19–63 | 0.0066 |
| idle-d | 143×133+679+21 | 21 / 758 | 1342 / 1354 (0.89%) | 0 / 228 | 0 / 0 | 19–63 | 0.0055 |
| walk-a | 149×136+42+176 | 176 / 123 | 1227 / 1224 (0.25%) | 0 / 216 | 0 / 0 | 19–63 | 0.0073 |
| walk-b | 147×136+255+176 | 176 / 335 | 1250 / 1255 (0.40%) | 0 / 225 | 0 / 0 | 19–63 | 0.0055 |
| walk-c | 151×138+465+174 | 174 / 547 | 1238 / 1240 (0.16%) | 0 / 227 | 0 / 0 | 19–63 | 0.0054 |
| walk-d | 148×136+680+176 | 176 / 761 | 1211 / 1223 (0.98%) | 0 / 229 | 0 / 0 | 19–63 | 0.0057 |
| walk-e | 146×138+895+174 | 174 / 972 | 1207 / 1206 (0.08%) | 0 / 215 | 0 / 0 | 19–63 | 0.0060 |
| walk-f | 147×139+1107+173 | 173 / 1185 | 1196 / 1192 (0.34%) | 0 / 214 | 0 / 0 | 19–63 | 0.0057 |
| attack-a | 146×135+41+333 | 333 / 121 | 1286 / 1281 (0.39%) | 0 / 222 | 0 / 0 | 19–63 | 0.0053 |
| attack-b | 146×129+256+338 | 338 / 336 | 1408 / 1413 (0.35%) | 0 / 243 | 0 / 0 | 19–63 | 0.0054 |
| attack-c | 150×131+461+336 | 336 / 546 | 1380 / 1384 (0.29%) | 0 / 244 | 0 / 0 | 19–63 | 0.0049 |
| attack-d | 178×135+672+332 | 332 / 758 | 1519 / 1538 (1.24%) | 0 / 284 | 0 / 0 | 19–63 | 0.0056 |
| attack-e | 145×131+890+336 | 336 / 968 | 1346 / 1348 (0.15%) | 0 / 228 | 0 / 0 | 19–63 | 0.0055 |
| attack-f | 144×133+1107+334 | 334 / 1183 | 1339 / 1332 (0.53%) | 0 / 229 | 0 / 0 | 19–63 | 0.0050 |
| hurt-a | 164×140+41+486 | 490 / 121 | 1367 / 1368 (0.07%) | 0 / 295 | 0 / 0 | 18–63 | 0.0141 |
| hurt-b | 140×132+252+494 | 494 / 333 | 1420 / 1423 (0.21%) | 0 / 270 | 0 / 0 | 19–63 | 0.0099 |
| hurt-c | 153×144+467+482 | 491 / 546 | 1370 / 1373 (0.22%) | 0 / 264 | 0 / 0 | 16–63 | 0.0134 |

L’écart maximal de silhouette est de 1,24 % pour `attack-d`. Le RMSE maximal est de 0,0141 pour `hurt-a`. En contre-épreuve, l’injection de deux pixels RVB (146, 115, 94) dans une copie isolée du WebP, l’un en bordure et l’autre à l’intérieur de `idle-a`, fait échouer le test avec deux pixels détectés, dont un de contour.

## Poids des WebP

L’encodage retenu utilise `cwebp -lossless -m 6 -q 100 -near_lossless 100` et produit **63 128 octets**. L’essai `-exact` produit **66 898 octets**. Tous les pixels visibles du WebP retenu ont le même RGBA que le PNG de référence optimisé par oxipng. Le total livré est de **1 805 644 octets**, soit **55 644 octets au-dessus** du plafond inchangé de **1 750 000 octets**.

| Fichier | Avant (o) | Après (o) |
|---|---:|---:|
| `e03-interface.webp` | 22 136 | 22 136 |
| `e03-menu.webp` | 4 656 | 4 656 |
| `e03-objets.webp` | 57 340 | 57 340 |
| `e03-personnages.webp` | 60 558 | 60 558 |
| `e03-portraits.webp` | 223 902 | 223 902 |
| `e04-boss.webp` | 60 758 | 60 758 |
| `e04-heros.webp` | 64 992 | 64 992 |
| `e04-icones.webp` | 17 656 | 17 656 |
| `e04-monstres.webp` | 50 092 | 50 092 |
| `e04-portraits.webp` | 12 562 | 12 562 |
| `m01-boutons.webp` | 25 118 | 25 118 |
| `m01-ennemis.webp` | 4 760 | 4 760 |
| `m01-fonds.webp` | 652 410 | 652 410 |
| `m01-heros.webp` | 68 574 | 68 574 |
| `m01-icones.webp` | 31 904 | 31 904 |
| `m02-creatures.webp` | 45 348 | 45 348 |
| `m02-fonds.webp` | 120 636 | 120 636 |
| `p02-objets.webp` | 6 434 | 6 434 |
| `p02-pestouille.webp` | 98 362 | 98 362 |
| `pestouille-east.webp` | 0 | 63 128 |
| `pestouille-north.webp` | 53 596 | 53 596 |
| `pestouille-south.webp` | 60 722 | 60 722 |
| **Total** | **1 742 516** | **1 805 644** |

## Vérifications locales

| Fichier de test | Résultat |
|---|---|
| `tests/unit/brand-guard.test.ts` | 2 réussis |
| `tests/unit/docs.test.ts` | 10 réussis |
| `tests/unit/web-assets.test.ts` | 17 réussis, 1 échec sur le plafond global |
| `tests/unit/assets-chaine.test.ts` | 27 réussis, 1 échec sur le même plafond au contrôle d’intégration E863. Les cadences E958 à E961, le miroir, l’échelle, le souffle et le détourage passent. |
| `tests/unit/assets-planches.test.ts` | 222 réussis |
| `tests/unit/sprites-branchement.test.ts` | 4 réussis, 2 échecs déjà reproduits à partir de l’état initial `b1761a2`. Le test cherche « Aubépin » avec l’accent et la table l’indexe sans accent. |

`npm run build` et `npm run lint` ont réussi. Le service worker généré précache le JSON et le WebP du nouvel atlas. `npm run assets:check` échoue uniquement sur le total WebP. La chaîne de découpe du lot précédent, ses tables de face et de dos et ses tests ont servi de référence. La requête Graphify a échoué faute de fichier de graphe local. La procédure du jeu, le guide de chaîne graphique et la spécification ont été consultés directement.

## Specs e2e à rejouer

Le navigateur est réservé au rejeu ultérieur. Les références visuelles ont encore besoin de ce rejeu aux trois tailles prévues.

- `tests/e2e/pestouille-directions.spec.ts` pour la marche et le retour au repos dans les quatre directions, avec miroir à l’ouest, au clavier et au doigt.
- `tests/e2e/atlas.spec.ts` pour le chargement des atlas, les tags et les pivots.
- `tests/e2e/preuves-rendu.spec.ts` pour le repos de profil en mouvement réduit, l’attaque et les captures aux trois tailles.
- `tests/e2e/parcours.spec.ts` pour le parcours du village jusqu’au combat.
- `tests/e2e/options.spec.ts` pour le mouvement réduit.
- `tests/e2e/hors-ligne.spec.ts` pour la présence du profil après mise hors ligne.
- `tests/e2e/preuves-fps.spec.ts` pour la cadence de rendu sur mobile.

## Commits locaux

- `f3b8e12` — Anime Pestouille de profil dans les deux directions.
- Ce rapport figure dans le commit « Consigne les mesures du profil de Pestouille ».
