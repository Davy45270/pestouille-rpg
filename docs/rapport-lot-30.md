# Lot 30 — Hauteur visible de Pestouille

Le build témoin vient de `f5dcbb7`. Le commit documentaire `0797165`, arrivé sur
`main` pendant le lot, est conservé. Les atlas livrés et les captures de référence
ont les mêmes empreintes Git qu’au départ.

La requête locale Graphify « Pestouille GameView battleFormation sprite atlas
habillage mesures » a renvoyé 189 nœuds. Le changement réutilise la génération
des animations dans `view.ts`, la formation dans `layout.ts` et les atlas
chargés par `sprites.ts`.

## Référence et réglage

Le build de `1f66d86~` (`21150ae`) a été reconstruit et ouvert dans Chromium aux
trois formats. Son rejeu du souffle affiche la pose latérale de `p02-pestouille`
à **58 lignes opaques**, Borin à **59** et Nox à **54** dans `m01-heros`. Les cadres
ont la même échelle à chaque format. Le rapport Pestouille / moyenne Borin–Nox
est donc **58 / 56,5 = 1,02655**. Les cadres directionnels anciens d’`e04-heros`
font pour leur part 61 lignes pour chacun des trois héros de face ou de dos
au repos, soit un rapport de 1,000.

L’adaptateur Phaser relève au chargement la hauteur et la dernière ligne
d’alpha ≥ 128 de chaque cadre d’animation de Pestouille. La cible visible vaut
**58/64 de la taille réservée**. Le multiplicateur vertical par rapport au
rendu antérieur est **58 / hauteur opaque du cadre** pour les cadres de 64 px.
Il vaut 1,289 pour une pose de 45 lignes, 1,055 pour le cadre long du souffle
de dos de 55 lignes, 1,000 pour le souffle latéral et 0,951 pour le cadre de
61 lignes. Cette variation par cadre évite de suragrandir les poses de dos
les plus hautes.

La dernière ligne opaque est alignée sur le pivot bas de la formation. L’échelle
horizontale suit la verticale tant que tous les pixels du cadre à alpha non nul
tiennent dans la largeur réservée. Les poses larges gardent donc une expansion
horizontale limitée, ce qui peut modifier leur rapport largeur/hauteur. La
caméra et la formation gardent leurs dimensions. Le crochet de test expose
l’emplacement réservé et la projection du cadre transformé. Les contrôles
d’habillage conservent leurs assertions et vérifient en plus la silhouette
opaque de Pestouille.

## Hauteurs visibles dans Chromium

Les mesures sont en pixels CSS. Le test lit le WebP livré dans un canevas 2D,
retient les lignes à alpha ≥ 128 et les projette avec la géométrie Phaser et
la boîte du canevas relevées au même instant.

### Exploration et souffle figé

La rangée « repos » du village est relevée une fois le pas terminé, avec le
même cadrage que la marche. Le rejeu figé vise Flammèche, au-dessus de Pestouille
sur mobile et sur son côté sur bureau.

| Pose | 390 × 844 avant → après | 360 × 740 avant → après | 1280 × 800 avant → après |
| --- | ---: | ---: | ---: |
| Repos de profil au village | 52,56 → 67,75 | 44,10 → 56,84 | 51,10 → 65,86 |
| Marche de profil au village | 52,56 → 67,75 | 44,10 → 56,84 | 51,10 → 65,86 |
| Repos de face au village | 52,56 → 67,75 | 44,10 → 56,84 | 51,10 → 65,86 |
| Marche de face au village | 52,56 → 67,75 | 44,10 → 56,84 | 51,10 → 65,86 |
| Repos de dos au village | 52,56 → 67,75 | 44,10 → 56,84 | 51,10 → 65,86 |
| Marche de dos au village | 52,56 → 67,75 | 44,10 → 56,84 | 51,10 → 65,86 |
| Souffle figé (dos, dos, profil) | 62,87 → 81,04 | 57,60 → 74,23 | 163,03 → 163,03 |

### Souffle joué de dos

Le test vise le champignon sur chacun des trois formats, pour obtenir une
véritable pose de dos également sur bureau. Il relève le repos juste avant
la résolution des commandes et l’attaque en vol du même tour. Il vérifie aussi
le repos reprojeté dans l’emplacement du lancement du souffle, puisque le
panneau de commandes change de hauteur à la résolution.

| Format | Pose | Pestouille avant → après | Borin avant → après | Nox avant → après |
| --- | --- | ---: | ---: | ---: |
| 390 × 844 | Repos de profil | 62,91 → 81,09 | 82,48 → 83,88 | 75,49 → 75,49 |
| 390 × 844 | Souffle de dos | 62,91 → 81,09 | 82,48 → 82,48 | 75,49 → 75,49 |
| 360 × 740 | Repos de profil | 57,64 → 74,29 | 76,85 → 76,85 | 69,16 → 69,16 |
| 360 × 740 | Souffle de dos | 57,64 → 74,29 | 75,57 → 75,57 | 69,16 → 69,16 |
| 1280 × 800 | Repos de profil | 126,41 → 162,93 | 168,55 → 165,74 | 151,70 → 151,70 |
| 1280 × 800 | Souffle de dos | 126,41 → 162,93 | 165,74 → 165,74 | 151,70 → 151,70 |

Borin alterne entre deux cadres de repos de 59 et 60 lignes. Après correction,
le rapport de Pestouille à la moyenne Borin–Nox est **1,02655** au souffle
sur les trois formats, et va de **1,01754 à 1,02655** au repos. L’écart de hauteur
de Pestouille entre les deux poses vaut **0,00 %** dans ces relevés. La dernière
ligne opaque coïncide avec la ligne de base des héros à **0,00 px** près.
La marge minimale entre Pestouille et un autre sprite vaut **18,16 px**
sur les six relevés après correction, au seuil de 4 px.

Le test de régression échoue aux trois formats sur le build témoin. Au
lancement du souffle, le rapport mesuré est **0,79646**, soit **22,4 %** sous
la référence de 1,02655. Le contrôle du repos face à Borin et Nox détecte
également le défaut, car la pose de repos de profil et les premiers cadres
du souffle de dos font tous deux 45 lignes.

## Fichiers modifiés

- `packages/renderer-phaser/src/echelle-pestouille.ts` et `view.ts` règlent
  l’échelle affichée et le pivot à chaque changement de cadre.
- `tests/e2e/expressions-et-souffle.spec.ts` ajoute la mesure du tour de combat.
  `habillage-mesures.spec.ts`, `ecrans-outils.ts` et `opacite-sprites.ts`
  relèvent les silhouettes projetées et leurs marges.
- `tests/unit/souffle.test.ts` fournit au sprite témoin les métadonnées de
  texture et de cadre désormais consultées. Les assertions sont conservées.
- `docs/reuse-decisions/echelle-visible-pestouille.md`,
  `docs/reuse-decisions/inventaire.md` et ce rapport documentent le choix.

## Vérifications ciblées

| Commande ou fichier ciblé | Sortie |
| --- | --- |
| `tests/e2e/expressions-et-souffle.spec.ts` | 13 réussis, 9 combinaisons format/projet filtrées |
| `tests/e2e/habillage-mesures.spec.ts` | 9 réussis, 9 combinaisons format/projet filtrées |
| `tests/e2e/hors-ligne.spec.ts` | 2 réussis, clavier et tactile |
| Témoin du test « hauteur opaque » sur `f5dcbb7` | 3 échecs attendus, un par format |
| `npx vitest run tests/unit/souffle.test.ts` | 6 réussis |
| `npx vitest run tests/unit/habillage.test.ts` | 15 réussis |
| `npx vitest run tests/unit/docs.test.ts` | 10 réussis |
| `npx vitest run tests/unit/brand-guard.test.ts` | 2 réussis |
| `npm run lint` | Code 0 |
| `npm run build` | Code 0, typage et contenu validés, 70 entrées précachées. Avertissement Vite relatif à la taille du bundle. |
| `npm run assets:check` | Code 0, atlas, transparence, provenance, empreintes et budget vérifiés |

Les essais Playwright de livraison utilisent Chromium muet et le rendu Phaser
Canvas. Les captures avant/après ont été comparées côte à côte aux trois formats.
Les relevés, captures de contrôle et journaux sont sous `/tmp/pest30`.
