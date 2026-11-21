# Lot 12 — Pestouille de face et de dos

Pestouille se tourne vers le bas, le haut, la droite ou la gauche lorsqu’il marche. Le combat conserve la dernière orientation d’exploration. La face et le dos ajoutent 38 dessins de David Sevin, dont les flammes et les effets de blessure intégrés aux cadres. Les 19 cadres de chaque vue suivent les cadences ci-dessous.

| Animation | Face et dos | Cadres par direction de profil |
|---|---:|---:|
| Repos | 4 à 6 i/s | 1 |
| Marche | 6 à 8 i/s | 4 |
| Attaque | 6 à 10 i/s | 3 |
| Blessé | 3 à 8 i/s | 2 |

`east` utilise les cadres de la planche 02 et leurs cadences existantes. `west` les retourne horizontalement au rendu. Le souffle et la victoire de profil sont également conservés. Une partie ouverte sans déplacement préalable commence de profil à l’est. La direction courante appartient à la scène, ce qui garde le format des sauvegardes et des journaux existants.

Échelle de la planche 02, pas 32×32 : décision HL&#45;537 7-3150. Les cellules font 64×64, avec un pivot commun au milieu du bord inférieur `(0,5 ; 1)`. Les vues de face et de dos visent 45 pixels de corps à cette échelle. Le corps de profil occupe environ 60 rangées opaques dans l’export historique. Le manifeste applique donc un facteur de 0,75 à ce profil au rendu. Le souffle, les étoiles, les volutes et les traits ne déterminent pas la hauteur de corps.

## Sources et découpe

| Table | Source de David Sevin, 1280×640 | Empreinte SHA-256 vérifiée |
|---|---|---|
| `assets/source/pestouille-south.decoupe.json` | `Pestouille_RPG_Animations_Face_HL541.jpg` | `299fdcf49919bfc03e89fd0b00a42025fe01d3375f45cc752782ca6ea0f5cf4f` |
| `assets/source/pestouille-north.decoupe.json` | `Pestouille_RPG_Animations_Dos_HL541.jpg` | `d7681794f138a12c7e7f889c6fa10d0e5d8128c1e464cc662b040a903aaf21fa` |

Les bornes ont été relevées image par image sur les deux JPEG. Pour chaque figure, la boîte est le plus petit rectangle des pixels à `max(R,G,B) ≥ 32` autour du dessin et de ses effets. Les tables précisent le sommet et le centre du corps quand un effet fausse les bornes. Les 38 dessins sont des découpes attribuées à David Sevin sous `LicenseRef-David-Prive-Tous-Droits-Reserves`.

La méthode `noir-jpeg` forme un masque au seuil 36 sur le JPEG. Un remplissage depuis l’extérieur distingue le fond noir de l’encre enfermée, notamment les pupilles. La réduction BOX tient compte de l’alpha. Le masque final retient les pixels couverts à moitié ou plus et retire du bord exposé ceux de luminosité maximale inférieure à 40. L’encodage WebP sans perte préserve les pixels du contour. La comparaison côte à côte avec les JPEG sur fond de contrôle a montré les pupilles pleines, le contour brun, les flammes, l’étoile, la spirale et les petits traits.

## Mesures sur les WebP livrés

L’aire livrée compte les pixels d’alpha 255. L’aire de référence vient directement du JPEG par un seuillage binaire à 32 projeté dans la même cellule, avec couverture d’au moins 50 %. L’écart est la différence absolue divisée par l’aire de référence. Un pixel du bord opaque a au moins un voisin non opaque parmi les huit positions voisines, y compris hors cellule. Un pixel du bord est sombre si `max(R,G,B) < 40`.

**Résultat sur les 38 cadres.** Aucun pixel sombre au bord opaque. Le plus grand écart d’aire est **2,38 %**, pour `north/hurt-c`. Les limites demandées sont de 2 % pour le bord sombre et de 5 % pour l’écart d’aire.

### south

| Cadre | Boîte `L×H+X+Y` | Aire opaque / référence | Écart | Bord sombre / bord opaque | Part sombre |
|---|---:|---:|---:|---:|---:|
| idle-a | 120×132+45+12 | 1309/1296 | 1,00 % | 0/198 | 0,00 % |
| idle-b | 122×132+258+12 | 1322/1317 | 0,38 % | 0/205 | 0,00 % |
| idle-c | 120×133+472+11 | 1303/1291 | 0,93 % | 0/208 | 0,00 % |
| idle-d | 121×132+685+12 | 1299/1296 | 0,23 % | 0/200 | 0,00 % |
| walk-a | 118×136+45+169 | 1216/1199 | 1,42 % | 0/199 | 0,00 % |
| walk-b | 118×140+260+165 | 1144/1130 | 1,24 % | 0/200 | 0,00 % |
| walk-c | 119×137+472+169 | 1176/1167 | 0,77 % | 0/194 | 0,00 % |
| walk-d | 114×135+688+170 | 1149/1141 | 0,70 % | 0/185 | 0,00 % |
| walk-e | 121×136+897+169 | 1220/1208 | 0,99 % | 0/206 | 0,00 % |
| walk-f | 116×139+1114+166 | 1120/1109 | 0,99 % | 0/205 | 0,00 % |
| attack-a | 120×133+45+332 | 1299/1287 | 0,93 % | 0/201 | 0,00 % |
| attack-b | 125×130+257+335 | 1284/1280 | 0,31 % | 0/209 | 0,00 % |
| attack-c | 135×136+467+329 | 1312/1297 | 1,16 % | 0/223 | 0,00 % |
| attack-d | 144×136+678+329 | 1372/1362 | 0,73 % | 0/224 | 0,00 % |
| attack-e | 122×134+897+331 | 1255/1235 | 1,62 % | 0/211 | 0,00 % |
| attack-f | 120×134+1112+331 | 1258/1238 | 1,62 % | 0/199 | 0,00 % |
| hurt-a | 128×133+45+490 | 1386/1381 | 0,36 % | 0/250 | 0,00 % |
| hurt-b | 135×121+249+503 | 1406/1418 | 0,85 % | 0/238 | 0,00 % |
| hurt-c | 120×132+472+492 | 1474/1466 | 0,55 % | 0/257 | 0,00 % |

### north

| Cadre | Boîte `L×H+X+Y` | Aire opaque / référence | Écart | Bord sombre / bord opaque | Part sombre |
|---|---:|---:|---:|---:|---:|
| idle-a | 105×125+107+15 | 1150/1160 | 0,86 % | 0/208 | 0,00 % |
| idle-b | 96×129+272+11 | 1010/1034 | 2,32 % | 0/211 | 0,00 % |
| idle-c | 106×126+427+14 | 1145/1153 | 0,69 % | 0/205 | 0,00 % |
| idle-d | 101×123+589+17 | 1161/1170 | 0,77 % | 0/208 | 0,00 % |
| walk-a | 98×123+111+172 | 1128/1145 | 1,48 % | 0/207 | 0,00 % |
| walk-b | 100×120+269+173 | 1124/1141 | 1,49 % | 0/216 | 0,00 % |
| walk-c | 100×122+429+173 | 1145/1165 | 1,72 % | 0/204 | 0,00 % |
| walk-d | 101×122+586+171 | 1100/1113 | 1,17 % | 0/209 | 0,00 % |
| walk-e | 98×125+751+171 | 1102/1113 | 0,99 % | 0/204 | 0,00 % |
| walk-f | 100×126+909+167 | 1043/1059 | 1,51 % | 0/207 | 0,00 % |
| attack-a | 105×123+107+336 | 1144/1160 | 1,38 % | 0/206 | 0,00 % |
| attack-b | 113×120+263+337 | 1127/1143 | 1,40 % | 0/200 | 0,00 % |
| attack-c | 125×120+414+336 | 1160/1173 | 1,11 % | 0/221 | 0,00 % |
| attack-d | 131×150+570+307 | 1426/1442 | 1,11 % | 0/268 | 0,00 % |
| attack-e | 113×137+743+322 | 1272/1289 | 1,32 % | 0/223 | 0,00 % |
| attack-f | 99×121+911+337 | 1173/1183 | 0,85 % | 0/208 | 0,00 % |
| hurt-a | 101×126+110+492 | 1122/1130 | 0,71 % | 0/200 | 0,00 % |
| hurt-b | 119×134+262+483 | 1141/1160 | 1,64 % | 0/245 | 0,00 % |
| hurt-c | 103×129+430+488 | 1394/1428 | 2,38 % | 0/246 | 0,00 % |

## Fichiers changés

| Emplacement | Changement |
|---|---|
| `assets/source/` | Deux tables de découpe et variantes directionnelles dans `p02-pestouille.decoupe.json`. |
| `assets/manifests/`, `assets/export/`, `public/assets/` | Manifestes, PNG de référence, WebP et JSON de cadres des deux nouveaux atlas. Copie d’export du manifeste de profil actualisée. |
| `assets/provenance.json`, `assets/liste-assets.json`, `assets-budget.json` | Attribution et empreintes des nouveaux fichiers. Les empreintes de deux atlas de fonds ont aussi été remises en phase avec les exports déjà présents au début du lot. Les WebP de face et de dos pèsent 60 722 et 53 596 octets. Le plafond global passe de 1 725 000 à 1 750 000 octets, pour 1 742 516 octets livrés. |
| `tools/assets/decouper.py`, `tests/assets/generer-empreintes.py`, `tests/assets/empreintes-planches.json` | Recette JPEG, génération des durées et des variantes, empreintes de couleur et aires de référence. |
| `packages/engine/src/exploration.ts`, `packages/renderer-phaser/src/sprites.ts`, `packages/renderer-phaser/src/view.ts` | Choix d’orientation, résolution des tags, miroir et mise à l’échelle au rendu. |
| `packages/assets-pipeline/src/index.ts` | Validation des variantes et du pivot des poses. |
| `tests/unit/assets-chaine.test.ts`, `tests/unit/grid-exploration.test.ts` | Preuves des neuf exigences, test du choix de direction, tests sur le contour et les effets. |
| `tests/e2e/pestouille-directions.spec.ts`, `tests/e2e/preuves-rendu.spec.ts` | Nouveau parcours de marche et mise à jour du cadre de profil attendu. |
| `docs/conformite.md`, `docs/content-provenance/illustrations.md`, `docs/reuse-decisions/detourage-fond-noir.md` | Preuves, provenance et choix de détourage. |

## Vérifications effectuées

- `decouper.py --planches <dossier des planches> pestouille-south pestouille-north` a produit 19 cadres par atlas. `tests/assets/generer-empreintes.py` a vérifié les empreintes des planches et produit les références de 246 cadres et 9 éléments de marque.
- `npx vitest run` avec les sept fichiers nommés ci-dessous a réussi. **317 tests passent.**
  - `tests/unit/assets-chaine.test.ts`
  - `tests/unit/assets-planches.test.ts`
  - `tests/unit/atlas-generation.test.ts`
  - `tests/unit/web-assets.test.ts`
  - `tests/unit/grid-exploration.test.ts`
  - `tests/unit/rejeu-web.test.ts`
  - `tests/unit/brand-guard.test.ts`
- `npm run assets:check`, `npm run typecheck`, `npm run lint` et `npm run build` ont réussi. Le précache généré contient les deux WebP et leurs JSON.
- Graphify n’avait pas de fichier de graphe local. Les tables, la chaîne de découpe et les deux sources de spécification ont été consultées directement.

## Specs Playwright à rejouer

Le navigateur reste à exécuter en CI. La nouvelle spec s’intitule **« [E290] Pestouille marche de face puis de dos »** et observe les cadres de marche après les commandes bas puis haut, au clavier et au doigt.

- `tests/e2e/pestouille-directions.spec.ts`
- `tests/e2e/atlas.spec.ts`
- `tests/e2e/preuves-rendu.spec.ts` pour les animations et les références visuelles aux trois tailles
- `tests/e2e/parcours.spec.ts`
- `tests/e2e/options.spec.ts` pour le mouvement réduit
- `tests/e2e/hors-ligne.spec.ts`
- `tests/e2e/preuves-fps.spec.ts`

## Commits locaux

- `9715e8e` — Anime Pestouille de face et de dos dans les quatre directions.
- Consigne les mesures du détourage de Pestouille — ce rapport.
