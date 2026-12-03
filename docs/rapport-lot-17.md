# Lot 17 — Lisibilité et stabilité des écrans

Les noms, niveaux, PV et PM ont une plaque opaque bleu nuit. Le HUD, les plaques de combat, la fiche et les commandes ont chacun leur espace. La scène passe aux dimensions de la partie dès la sortie du titre et la preuve de marche relève la pose au moment où la coordonnée change. Le rejeu visuel et la régénération des six références restent à faire sur la machine de CI.

## Contraste

Les plaques du HUD étaient posées sur les cadres illustrés, avec des fonds limités à certains libellés. Les éléments positionnés séparément pouvaient aussi se couvrir. La fiche de la carte empiétait sur les directions, tandis que les fiches de dialogue, d’inventaire ou de victoire et certaines lignes de combat recouvraient des zones du HUD. Dans ces cas, sous le rectangle du texte mesuré, la capture pouvait contenir des pixels d’un autre panneau.

La scène conserve sa hauteur. Une grille organise les éléments peints devant elle en rangées pour la barre du boss, les combattants, la fiche défilable et le HUD. Les directions restent dans la rangée des commandes, sous la scène. La plaque des statistiques recouvre toute la zone de texte, avec une marge latérale et un retour à la ligne si nécessaire. Les cadres découpés restent visibles autour des plaques. Le repère de carte a un fond or opaque avec du dégagement autour du losange. Dans la fiche, l’illustration de cadre reste au pourtour et le fond de lecture est uni.

### Calcul

Le test relève la couleur CSS et les rectangles des nœuds texte directs visibles et actifs avec `Range.getClientRects()`, puis tient compte du découpage par les ancêtres. Il rend les glyphes transparents et enlève notamment l’ombre de texte. Il lit les pixels peints dans ces rectangles sur une capture, les trie par luminance et prend les 5ᵉ et 95ᵉ centiles. Si le texte est translucide, le test le compose sur le pixel médian avant de calculer sa luminance. Il retient le plus faible des deux rapports et arrondit à deux décimales.

Pour chaque canal sRGB normalisé `c`, la conversion vaut `c/12,92` jusqu’à `0,04045`, puis `((c+0,055)/1,055)^2,4`. La luminance est `0,2126 R + 0,7152 V + 0,0722 B` après conversion. Le rapport est `(L claire + 0,05)/(L sombre + 0,05)`. Sur chaque aplat opaque, les deux centiles ont la même luminance. Les valeurs ci-dessous sont calculées à partir des couleurs CSS.

| Texte ou plaque | Encre / fond | L encre / L fond | Rapport |
|---|---|---|---:|
| Noms, niveaux, PV, PM, bourse, combattants, commandes de direction et fiche sombre | `#dbe7f3` / `#0e2135` | 0,786830 / 0,014381 | **13,00:1** |
| Journal et texte sur le fond du jeu | `#dbe7f3` / `#131f33` | 0,786830 / 0,013574 | **13,16:1** |
| Losange de la carte, bandeau et titres or | `#131f33` / `#fde39b` | 0,013574 / 0,781874 | **13,09:1** |
| Paroles et texte de victoire | `#131f33` / `#fff0c8` | 0,013574 / 0,877503 | **14,59:1** |
| Quantité d’inventaire | `#ffffff` / `#131f33` | 1 / 0,013574 | **16,52:1** |
| Recrutement, Oui | `#ffffff` / `#285b38` | 1 / 0,082188 | **7,94:1** |
| Recrutement, Non | `#ffffff` / `#453260` | 1 / 0,043909 | **11,18:1** |
| Alerte or sur panneau ou fond | `#fde39b` / `#0e2135` ou `#131f33` | 0,781874 / 0,014381 ou 0,013574 | **12,92 à 13,09:1** |
| Option contraste renforcé, encre blanche ou or sur noir | `#ffffff` ou `#fde39b` / `#000000` | 1 ou 0,781874 / 0 | **16,64 à 21,00:1** |

Les couples listés dépassent 4,5:1. Ces calculs qualifient les aplats CSS. La capture sur la machine de CI doit confirmer que les rectangles échantillonnés sont bien couverts sur les deux projets.

## Image au repos

Le canevas occupe toute la hauteur sur le titre, puis 57 % sur mobile et 69 % sur bureau en jeu. Masquer le titre modifie le parent sans redimensionner la fenêtre. Le gestionnaire Phaser peut alors conserver l’ancienne taille jusqu’à sa vérification périodique de 500 ms. Le recadrage déclenché par ce redimensionnement peut tomber entre les captures historiques, à état moteur constant. La comparaison d’un locator de canevas lit par ailleurs les pixels de la page, y compris le HTML qui le recouvre. Le relevé historique contient le résultat de la comparaison et ne permet pas d’isoler les pixels qui différaient.

Le rendu resynchronise la taille de son parent avant de reconstruire la scène. En mouvement réduit, la caméra se centre sur la position du héros lors du rendu, et les animations de repos et interpolations restent inactives. En mouvement normal, la caméra continue à suivre le héros pendant l’interpolation. Les seuls réglages HTML cessent de reconstruire la scène. La preuve vérifie immédiatement la hauteur du canevas, attend le premier dessin et compare ses pixels après 600 ms, puis après un pas qui doit modifier l’image. Une feuille temporaire écarte les surimpressions HTML de cette mesure et conserve leurs emplacements. La preuve de référence ci-dessous capture l’interface entière.

## Références visuelles

La preuve attend le village rejoué, les atlas et les polices, impose le mouvement réduit, joint la capture de la page entière et compare à 1 % de pixels divergents au maximum. Elle vérifie désormais aussi que la page tient dans le viewport. Le relevé indique des anciennes hauteurs de 1039, 1074 et 1127 px pour des captures actuelles de 844, 740 et 800 px. La comparaison pleine page reste adaptée aux trois formats, y compris au bureau.

Les six fichiers suivants sont à régénérer sur la machine de CI, dans `tests/e2e/preuves-rendu.spec.ts-snapshots/`.

| Taille | Clavier | Tactile |
|---|---|---|
| 390 × 844 | `scene-test-390x844-clavier-linux.png` | `scene-test-390x844-tactile-linux.png` |
| 360 × 740 | `scene-test-360x740-clavier-linux.png` | `scene-test-360x740-tactile-linux.png` |
| 1280 × 800 | `scene-test-1280x800-clavier-linux.png` | `scene-test-1280x800-tactile-linux.png` |

Sur la machine de CI, après le build, la mise à jour peut cibler ces six comparaisons avec `npx playwright test tests/e2e/preuves-rendu.spec.ts --grep 'capture archivée' --update-snapshots`. Inspecter les six images puis relancer la spec en comparaison ordinaire.

## Marche de Pestouille

Le chemin du test est praticable. Le départ est en (16, 12) et les cases testées en (16, 13) et (17, 12) sont libres sur le plan appliqué. Le test unitaire du moteur confirme les pas cardinaux et leurs orientations. Le relevé du clavier donne uniquement le délai global. L’attente de la pose par sondage à chaque frame est une cause plausible. Elle pouvait rater une pose de marche transitoire pendant le déplacement d’environ 125 ms, puis attendre jusqu’au délai global avant même de vérifier la coordonnée.

Le test arme désormais un observateur DOM avant d’envoyer la touche ou le toucher. Le rendu choisit immédiatement le premier cadre de marche, puis le panneau publie les coordonnées dans la même tâche. L’observateur lit alors le crochet des sprites dans le navigateur. La preuve vérifie le déplacement, le cadre de marche, le miroir et le retour au repos, dans les quatre directions. Un pas absent échoue sur la coordonnée et une pose absente échoue sur son assertion.

## Vérifications

- `npx vitest run tests/unit/brand-guard.test.ts tests/unit/docs.test.ts tests/unit/grid-exploration.test.ts tests/unit/lot13-regles.test.ts tests/unit/web-assets.test.ts` · 41 tests réussis.
- `npm run typecheck`, `npm run lint`, `npm run build` et `git diff --check` réussis. Le build émet un avertissement de taille du bloc JavaScript.
- Collecte Playwright avec `--list` · 168 cas dans six specs ciblées, sans ouvrir de navigateur. Les captures et le résultat des tests e2e restent à vérifier sur la machine de CI.

À rejouer sur la machine de CI, pour les projets clavier et tactile.

- `tests/e2e/accessibilite.spec.ts`, `tests/e2e/preuves-rendu.spec.ts`, `tests/e2e/pestouille-directions.spec.ts` pour les corrections demandées.
- `tests/e2e/ecrans.spec.ts` et `tests/e2e/parcours.spec.ts` pour la place disponible, les fiches et le parcours.
- `tests/e2e/preuves-a-coder.spec.ts` pour la caméra, l’introduction, le tutoriel et la compétence de la forêt.

Le relevé contient 36 entrées d’échec. Les 28 du brief se répartissent en 19 contrastes, deux comparaisons au repos, six références et un délai de marche. Les huit autres concernent des preuves déjà remaniées sur `main` avant cette intervention. L’introduction, le tutoriel et la récompense de la forêt ont été traités dans `987b98e`. La preuve d’équipement a été replacée après le butin dans le parcours, et l’ancien oracle a été retiré dans `97c4ab3`.

## Commits

- `821c304` — Rend les plaques lisibles et stabilise les preuves de rendu.
- Le rapport fait l’objet d’un commit local distinct sur `main`.
