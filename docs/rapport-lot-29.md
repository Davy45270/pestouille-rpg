# Lot 29 — Atlas de face et mesures d’habillage

Point de départ `554ac53` sur `main`. Les deux fichiers ciblés reproduisaient les
10 échecs observés à `f241a67` (36 tests réussis). Le graphe local a renvoyé
51 nœuds sur la recherche « decouper.py atlas-generation.test.ts
habillage.test.ts style.css ». Les références réutilisées sont la fiche
`docs/reuse-decisions/detourage-fond-noir.md` pour le support alpha et la
projection, `tests/unit/atlas-generation.test.ts` pour la présence d’alpha 0 et
255, et `tests/e2e/habillage-mesures.spec.ts` pour les boîtes du navigateur.

## Atlas de face

`tools/assets/decouper.py:232–247` au départ conservait l’alpha doux dans le
support de chaque cadre et projetait le résultat par BOX. La planche
`Pestouille_RPG_Animations_Face_Drive.png` plafonne à 254 et l’atlas avant
retouche plafonne à 253 dans le PNG. Les 19 cadres échouaient donc au contrôle
d’opacité du WebP dans `tests/unit/atlas-generation.test.ts:23–32, 50–52`.

La table `assets/source/pestouille-south.decoupe.json:10` déclare
`alpha_plein: 250`. Après la projection, `tools/assets/decouper.py:249–253`
porte les alphas de 250 à 254 à 255. La comparaison pixel à pixel des PNG
confirme que cette opération conserve les alphas inférieurs à 250 ainsi que
le RVB de tous les pixels visibles. Les deux manifestes et les 19 entrées
de provenance déclarent `alpha_plein : alpha ≥ 250 → 255`. La planche lue
par la chaîne a l’empreinte SHA-256
`139937dd0f0dd17791cf71120c8185ff5f650ecdc4635ba20e632db4a323623d`.

`PLANCHES=<dossier des planches> python3 tools/assets/decouper.py pestouille-south`
a produit 19 cadres. La deuxième exécution a reproduit les mêmes empreintes
pour les PNG, WebP, JSON, deux manifestes et provenance. L’inventaire a été
recalculé pour la face. Le WebP de niveau 80 pèse 69 960 octets (70 080 avant),
pour 1 746 050 octets de WebP livrés au total. Les deux plafonds sont fixés
à ces poids mesurés.

La comparaison côte à côte des 19 paires du WebP sur gris conserve les
contours, les petits effets et la position des poses.

### Histogramme d’alpha

La colonne Planche couvre la source entière. Les colonnes PNG et WebP couvrent
les 19 cadres de 64 × 64 en excluant les espaces d’emballage de l’atlas.

| Alpha | Planche | PNG avant | PNG après | WebP avant | WebP après |
| --- | ---: | ---: | ---: | ---: | ---: |
| 0 | 877334 | 49872 | 49872 | 50280 | 50279 |
| 1–249 | 395345 | 9426 | 9426 | 9005 | 9003 |
| 250 | 21127 | 1162 | 0 | 2047 | 16 |
| 251 | 39652 | 2181 | 0 | 2689 | 0 |
| 252 | 143216 | 8529 | 0 | 10415 | 0 |
| 253 | 96861 | 6654 | 0 | 3310 | 0 |
| 254 | 3 | 0 | 0 | 78 | 0 |
| 255 | 0 | 0 | 18526 | 0 | 18526 |

### SSIM par cadre

Fenêtre uniforme 7 × 7 sur quatre canaux RGBA prémultipliés. « Opaque » retient
les fenêtres centrées sur un pixel à alpha 255 dans le PNG retouché. « P4 »
utilise le calcul de la barrière et retient les fenêtres qui contiennent de
l’opacité dans au moins une des deux images. Chaque paire compare le même
format avant et après la retouche. Le minimum est de 0,998319 sur le PNG et
de 0,997977 sur le WebP pour les centres opaques, au seuil de 0,98.

| Pose | Pixels à 255 | SSIM PNG opaque | SSIM PNG P4 | SSIM WebP opaque | SSIM WebP P4 |
| --- | ---: | ---: | ---: | ---: | ---: |
| attack-a | 954 | 0.998550 | 0.999202 | 0.997977 | 0.998874 |
| attack-b | 984 | 0.998622 | 0.999240 | 0.998414 | 0.999091 |
| attack-c | 1037 | 0.998893 | 0.999389 | 0.998576 | 0.999196 |
| attack-d | 1084 | 0.998817 | 0.999337 | 0.999036 | 0.999424 |
| attack-e | 972 | 0.998847 | 0.999340 | 0.998545 | 0.999147 |
| attack-f | 974 | 0.998708 | 0.999287 | 0.998486 | 0.999131 |
| hurt-a | 1026 | 0.998646 | 0.999323 | 0.998224 | 0.999074 |
| hurt-b | 1025 | 0.998741 | 0.999340 | 0.998150 | 0.999021 |
| hurt-c | 1120 | 0.998319 | 0.999000 | 0.998065 | 0.998822 |
| idle-a | 1013 | 0.998894 | 0.999379 | 0.998336 | 0.999038 |
| idle-b | 985 | 0.999096 | 0.999498 | 0.998739 | 0.999274 |
| idle-c | 1007 | 0.998958 | 0.999414 | 0.998587 | 0.999179 |
| idle-d | 1006 | 0.998957 | 0.999417 | 0.998604 | 0.999182 |
| walk-a | 919 | 0.998796 | 0.999307 | 0.998709 | 0.999221 |
| walk-b | 863 | 0.998728 | 0.999288 | 0.998285 | 0.999010 |
| walk-c | 906 | 0.998864 | 0.999337 | 0.998359 | 0.999030 |
| walk-d | 852 | 0.998405 | 0.999170 | 0.998294 | 0.999076 |
| walk-e | 927 | 0.998784 | 0.999330 | 0.998239 | 0.999020 |
| walk-f | 872 | 0.998804 | 0.999365 | 0.998893 | 0.999362 |

### Vérification indépendante contre la planche

Exécution de `verifier-decoupe.py` en lecture seule avec la planche de face,
la table retouchée et le seuil P4 de 0,02. La première sortie est celle de
l’atlas PNG, la seconde celle du WebP livré. Les valeurs affichées sont
celles du script, arrondies à quatre décimales.

**PNG**

```text
pestouille-south-idle-a: RMSE 0.0000 (détouré, couverture 32.1%) OK
pestouille-south-idle-b: RMSE 0.0000 (détouré, couverture 31.8%) OK
pestouille-south-idle-c: RMSE 0.0000 (détouré, couverture 31.8%) OK
pestouille-south-idle-d: RMSE 0.0000 (détouré, couverture 32.1%) OK
pestouille-south-walk-a: RMSE 0.0000 (détouré, couverture 29.2%) OK
pestouille-south-walk-b: RMSE 0.0000 (détouré, couverture 27.5%) OK
pestouille-south-walk-c: RMSE 0.0000 (détouré, couverture 28.5%) OK
pestouille-south-walk-d: RMSE 0.0000 (détouré, couverture 27.4%) OK
pestouille-south-walk-e: RMSE 0.0000 (détouré, couverture 30.1%) OK
pestouille-south-walk-f: RMSE 0.0000 (détouré, couverture 27.1%) OK
pestouille-south-attack-a: RMSE 0.0000 (détouré, couverture 31.0%) OK
pestouille-south-attack-b: RMSE 0.0000 (détouré, couverture 31.4%) OK
pestouille-south-attack-c: RMSE 0.0000 (détouré, couverture 31.4%) OK
pestouille-south-attack-d: RMSE 0.0000 (détouré, couverture 33.0%) OK
pestouille-south-attack-e: RMSE 0.0000 (détouré, couverture 30.3%) OK
pestouille-south-attack-f: RMSE 0.0000 (détouré, couverture 31.0%) OK
pestouille-south-hurt-a: RMSE 0.0000 (détouré, couverture 33.7%) OK
pestouille-south-hurt-b: RMSE 0.0000 (détouré, couverture 33.9%) OK
pestouille-south-hurt-c: RMSE 0.0000 (détouré, couverture 35.4%) OK
19/19 cadres conformes
```

**WebP**

```text
pestouille-south-idle-a: RMSE 0.0028 (détouré, couverture 32.1%) OK
pestouille-south-idle-b: RMSE 0.0027 (détouré, couverture 31.8%) OK
pestouille-south-idle-c: RMSE 0.0027 (détouré, couverture 31.8%) OK
pestouille-south-idle-d: RMSE 0.0027 (détouré, couverture 32.1%) OK
pestouille-south-walk-a: RMSE 0.0027 (détouré, couverture 29.2%) OK
pestouille-south-walk-b: RMSE 0.0028 (détouré, couverture 27.5%) OK
pestouille-south-walk-c: RMSE 0.0027 (détouré, couverture 28.5%) OK
pestouille-south-walk-d: RMSE 0.0027 (détouré, couverture 27.5%) OK
pestouille-south-walk-e: RMSE 0.0027 (détouré, couverture 30.1%) OK
pestouille-south-walk-f: RMSE 0.0028 (détouré, couverture 27.1%) OK
pestouille-south-attack-a: RMSE 0.0028 (détouré, couverture 31.0%) OK
pestouille-south-attack-b: RMSE 0.0027 (détouré, couverture 31.4%) OK
pestouille-south-attack-c: RMSE 0.0028 (détouré, couverture 31.5%) OK
pestouille-south-attack-d: RMSE 0.0027 (détouré, couverture 33.0%) OK
pestouille-south-attack-e: RMSE 0.0027 (détouré, couverture 30.3%) OK
pestouille-south-attack-f: RMSE 0.0027 (détouré, couverture 31.0%) OK
pestouille-south-hurt-a: RMSE 0.0028 (détouré, couverture 33.7%) OK
pestouille-south-hurt-b: RMSE 0.0027 (détouré, couverture 33.9%) OK
pestouille-south-hurt-c: RMSE 0.0027 (détouré, couverture 35.4%) OK
19/19 cadres conformes
```

## Habillage

`tests/unit/habillage.test.ts:20` au départ appliquait `parseFloat` à
`max(44px, 2.1em)` et obtenait `NaN`. La suite du calcul contaminait neuf
assertions sur la scène, la rangée de héros et le combat. La lecture des deux
termes du maximum a également exposé une réserve trop basse dans
`apps/web/style.css:221`. Les actions réservaient encore 33,6 px de journal
avec la taille de texte de 16 px. Au maximum des deux rangées, il manquait
2,4 px en mobile et 10,4 px sur bureau pour le seuil de 60 %.

`#actions` réserve désormais le maximum de 44 px et 2,1 rem. Le test lit la
taille de texte, les deux plafonds et le minimum du journal dans le CSS.
Il soustrait du panneau les deux espacements et les plafonds des deux
rangées pour établir la borne basse de la scène. Les seuils d’assertion sont
conservés.

| Format | Borne unitaire | Chromium aux plafonds | Village | Combat | Dialogue | Jeu visible au village |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 390 × 844 | 514,40 px | 514,40625 px | 646 px | 686,609375 px | 646 px | 65,28 % |
| 360 × 740 | 452 px | 452 px | 542 px | 582,609375 px | 542 px | 60,41 % |
| 1280 × 800 | 480 px | 480 px | 628 px | 594,359375 px | 628 px | 68,70 % |

Les trois colonnes de jeu proviennent des pièces jointes JSON de
`habillage-mesures.spec.ts`. Le journal y est masqué et les actions restent
sous leur plafond. La hauteur de scène plus celle des actions plus les deux
espacements de 4 px correspond à la hauteur du panneau. Une sonde Chromium
sur le même build a affiché et rempli le journal et demandé une hauteur
suffisante aux deux rangées via le CSSOM. Le navigateur a limité le journal à
44 px et les actions à 269,59375, 228 et 252 px respectivement. L’écart maximal
entre la borne unitaire et la scène ainsi mesurée est de 0,00625 px.

## Empreinte de la traînée

`tests/unit/assets-planches.test.ts:125, 190–192` a révélé deux écarts laissés
par le lot précédent. La traînée du souffle figurait déjà dans la table et
l’atlas, mais manquait dans le relevé des planches. Les assertions de taille
ne lisaient pas non plus la forme `[largeur, hauteur]` déjà acceptée par
`decouper.py`. Le générateur existant a relevé les 24 points de la traînée
dans la boîte 53 × 31 + 801 + 130 de la planche 02. Seul ce relevé a été ajouté.
Le test lit désormais les deux dimensions du tableau et contrôle le cadre
livré de 57 × 35 ainsi que son RMSE avec le seuil inchangé de 0,02.

## Tests nommés

La recherche demandée était
`grep -rlE 'apps/web/style\.css|assets/export/' tests/unit`.
Elle a trouvé `habillage.test.ts`, `web-assets.test.ts`,
`assets-chaine.test.ts`, `assets-planches.test.ts`,
`licence-dessins.test.ts`, `lot13-preuves.test.ts` et
`preuves-socle.test.ts`. `tests/unit/dist.test.ts` est absent.

| Commande ou fichier | Sortie |
| --- | --- |
| `npx vitest run` sur les neuf fichiers ci-dessous | 9 fichiers et 342 tests réussis |
| `tests/unit/atlas-generation.test.ts` | 31 réussis |
| `tests/unit/habillage.test.ts` | 15 réussis |
| `tests/unit/web-assets.test.ts` | 20 réussis |
| `tests/unit/assets-chaine.test.ts` | 29 réussis |
| `tests/unit/assets-planches.test.ts` | 222 réussis |
| `tests/unit/licence-dessins.test.ts` | 7 réussis |
| `tests/unit/lot13-preuves.test.ts` | 8 réussis |
| `tests/unit/preuves-socle.test.ts` | 8 réussis |
| `tests/unit/brand-guard.test.ts` | 2 réussis |
| `npm run lint` | Code 0 |
| `npm run typecheck` | Code 0 |
| `npm run assets:check` | Atlas, transparence, provenance, empreintes et budget vérifiés |
| `npm run build -- --outDir /tmp/pest29/dist --emptyOutDir` | Code 0, typecheck et contenu valides, 70 entrées précachées. Avertissement Vite sur le poids du bundle JavaScript. |
| `npx playwright test tests/e2e/habillage-mesures.spec.ts` | 9 réussis, 9 combinaisons format/projet filtrées par le spec |
| Sonde Chromium des plafonds | Les trois formats concordent à moins de 1/32 px |

Playwright a utilisé le build de production et sa CSP avec les options locales
`--mute-audio` et `--disable-webgl` (repli Canvas de Phaser). Les mesures et
les journaux d’essai sont sous `/tmp/pest29`. Aucune capture de référence n’a
été régénérée.
