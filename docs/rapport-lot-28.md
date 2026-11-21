# Rapport du lot 28

Point de départ `f241a67` sur `main`. Le souffle choisit la pose sur l’axe dominant du vecteur entre les deux combattants. Le rejeu montre la pose d’attaque de dos de `pestouille-north` sur les deux téléphones et la pose de profil sur bureau. Un vecteur horizontal vers la gauche retourne le profil. La position de départ se cale sur la gueule dans chaque pose. Le point d’impact est à mi-largeur et à 49 % de la hauteur de la boîte de la cible, au centre de son corps et juste dans sa moitié haute. La dernière image du vol reste visible 100 ms. Les commandes continuent d’être publiées dès la résolution du tour.

## Découpe et budget

La traînée `trainee-souffle` vient de la rangée du souffle de `Pestouille_Planche_02_Sprites_Tilesets_Enigmes.png`. La boîte `53 × 31 + 801 + 130` est en largeur, hauteur, x, y. La marge de 2 px et l’ancre centrale de la table donnent un cadre de 57 × 35 px. La chaîne `tools/assets/decouper.py p02-pestouille` conserve l’alpha de la planche. La provenance porte la licence `LicenseRef-David-Prive-Tous-Droits-Reserves`.

Sortie de `verifier-decoupe.py` au seuil de 0,02 sur l’atlas PNG de référence.

```text
trainee-souffle: RMSE 0.0000 OK
boule-de-feu: RMSE 0.0013 OK
29/29 cadres conformes
```

Sortie sur le WebP décodé, avec la table limitée aux cadres livrés.

```text
trainee-souffle: RMSE 0.0067 OK
20/20 cadres conformes
```

| Budget WebP | Avant | Après | Plafond déclaré après |
| --- | ---: | ---: | ---: |
| Atlas `p02-pestouille.webp` | 78 308 o | 80 116 o | 80 116 o |
| Ensemble des WebP | 1 744 362 o | 1 746 170 o | 1 746 170 o |

La contre-épreuve utilise la boîte de la boule à la place de celle de la traînée et échoue avec une RMSE de 0,1715 au seuil de 0,02. Le coût de la découpe livrée est de 1 808 octets. Le contrôle de budget, des empreintes et de la provenance passe.

## Mesures Chromium

Dimensions en pixels CSS. Les boîtes Phaser sont projetées dans le canevas mesuré dans le navigateur. Pour le vide, on mesure la distance du bas de la boîte ennemie la plus basse au haut de la boîte héroïque la plus haute, dans le rejeu `combat`. Pour la boule, on mesure la boîte du cadre dans le rejeu `souffle`.

| Format | Boule avant → après, côté | Pose du rejeu avant → après | Vide lot 26 | Vide à l’ouverture → après | Réduction depuis le lot 26 | Côté des cadres héros |
| --- | ---: | --- | ---: | ---: | ---: | ---: |
| 390 × 844 | 40,69 → 101,72 | Profil → dos | 194,16 | 190,16 → 133,11 | 31,4 % | 89,50 |
| 360 × 740 | 34,53 → 86,31 | Profil → dos | 112,71 | 108,71 → 76,10 | 32,5 % | 82,00 |
| 1280 × 800 | 42,13 → 105,33 | Profil → profil | 8,00 | 8,00 → 5,60 | 30,0 % | 180,00 |

La boule est 2,50 fois plus grande dans les trois formats. La différence de 4 px entre le rapport du lot 26 et le relevé d’ouverture sur mobile était déjà présente avant la modification. Le rapprochement appliqué au relevé d’ouverture est de 30 % aux trois formats. La boîte de la boule coupe la boîte de Flammèche à l’impact d’un tour réellement joué aux trois formats. Le centre est à 49,0 % de la hauteur de Flammèche, mesurée depuis le haut de sa boîte. Dans ce tour à deux ennemis, Flammèche est à droite et la composante horizontale domine sur les trois formats. Le profil correspond alors au vecteur, y compris sur téléphone.

| Format | Écart des bases | Texte minimal dans le combat | Plus petite dimension d’une commande | Part de l’écran occupée par la scène |
| --- | ---: | ---: | ---: | ---: |
| 390 × 844 | 0,00 px | 16 px | 46,20 px | 81,35 % |
| 360 × 740 | 0,00 px | 16 px | 46,20 px | 78,73 % |
| 1280 × 800 | 0,00 px | 16 px | 64,45 px | 74,29 % |

La [capture temporaire en 390 × 844](/tmp/pestouille28-souffle-390x844.png) a été relue à côté de la [capture de départ](/tmp/pestouille28-souffle-4188.png). On distingue le dos de Pestouille au départ du jet, la traînée continue et la boule devant Flammèche. La boîte de découpe isole la traînée voisine de la gueule. Les captures produites sont des PNG de contrôle temporaires.

## Fichiers modifiés

| Fichiers | Rôle |
| --- | --- |
| `packages/renderer-phaser/src/{layout,souffle,view}.ts` | Rapprochement des héros, orientation de la pose, trajet du souffle et boîtes projetées. |
| `assets/source/p02-pestouille.decoupe.json`, `assets/cutouts/p02-pestouille/sprite-trainee-souffle.png`, `assets/export/p02-pestouille.*`, `assets/manifests/p02-pestouille.json`, `public/assets/p02-pestouille.*` | Table, découpe, référence PNG, atlas WebP et manifestes. |
| `assets/liste-assets.json`, `assets/provenance.json`, `assets-budget.json` | Empreintes, provenance et budget. |
| `tests/e2e/ecrans-outils.ts`, `tests/e2e/{expressions-et-souffle,habillage-mesures}.spec.ts` | Mesures de la caméra et assertions navigateur aux trois formats. |
| `tests/unit/{assets-chaine,souffle}.test.ts` | Inventaire exact des cadres, direction des quatre vecteurs et cycle des deux sprites. |
| `docs/reuse-decisions/rendu-du-souffle.md`, ce rapport | Réutilisation, résultats et mesures. |

La requête Graphify ciblée sur `battleFormation`, `trajetSouffle`, `ciblesSouffle`, `pestouillePose` et `spriteBoxes` a rendu 141 nœuds. Le lot réutilise la formation de `layout.ts`, les variantes d’atlas de `sprites.ts`, le ciblage de `souffle.ts` et les projections de `view.ts`.

## Tests ciblés

Le build de départ a échoué aux trois assertions de rapprochement et aux six scénarios de souffle, avec les filtres de format habituels. En complément, un build de départ instrumenté a projeté les boîtes de l’ancien projectile et relevé sa position juste avant sa destruction. Les six scénarios échouent aussi avec ces mesures. Sur les deux téléphones, le cadre du profil remplace la pose de dos attendue. Aux trois formats, la boule mesure environ 40,69, 34,53 et 42,13 px de large, et le centre arrive à 50,0 % de la boîte. Le témoin instrumenté conserve le rendu et le moment de destruction d’origine.

| Commande ciblée | Sortie |
| --- | --- |
| `npx vitest run tests/unit/souffle.test.ts` | 6 réussis. |
| `npx vitest run tests/unit/assets-chaine.test.ts` | 29 réussis. |
| `npx vitest run tests/unit/brand-guard.test.ts` | 2 réussis. |
| `npx vitest run tests/unit/habillage.test.ts` | 6 réussis, 9 échecs hérités. Le calcul historique des hauteurs passe la valeur CSS `max(44px, 2.1em)` à `parseFloat` et obtient `NaN`. Le contrôle navigateur mesure la géométrie réelle. |
| `npm run assets:check` | Atlas, transparence, provenance, empreintes et budget vérifiés. |
| `npm run lint` | Code 0. |
| `npm run build -- --outDir /tmp/pestouille28-final-dist` | Code 0, typecheck et contenu valides, 70 entrées précachées. Vite signale la taille du bundle JavaScript. |
| `npx playwright test tests/e2e/habillage-mesures.spec.ts` | 9 réussis, 9 combinaisons format/projet filtrées par le spec. |
| `npx playwright test tests/e2e/expressions-et-souffle.spec.ts` | 10 réussis, 6 combinaisons format/projet filtrées. Les figures en vol et à l’impact sont mesurées séparément. |
| `npx playwright test tests/e2e/accessibilite.spec.ts` | 99 réussis en deux passes ciblées, 44 clavier et 55 tactile. Les 11 contrôles de taille de texte sont réservés au tactile par le spec. |

Chromium a utilisé le repli Canvas de Phaser et l’audio coupé via une configuration locale temporaire. Les tests navigateur utilisent le build de production, la CSP habituelle et des sorties sous `/tmp`. Les 28 anciens cadres du PNG de référence sont identiques pixel par pixel après réassemblage de l’atlas.
