# Rapport du lot 26

## Mesures dans Chromium

Les valeurs sont en pixels CSS, avec les réglages de texte par défaut. Au village, la hauteur mesurée va du haut du canevas visible au haut des fiches, en tenant compte des limites de la fenêtre et de la position des commandes. Sur mobile, les quatre fiches restent en grille 2 × 2. Les jauges de PV et de PM partagent une ligne sous le nom, et les commandes conservent leurs cibles tactiles.

### Village

| Format | Hauteur du canevas | Hauteur de jeu visible avant → après | Part visible avant → après | Hauteur des fiches avant → après | Texte minimal | Dimension minimale des cibles |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 390 × 844 | 646,00 | 488,22 → 551,00 | 57,85 % → 65,28 % | 68,39 → 44,00 | 16,00 | 44,00 |
| 360 × 740 | 542,00 | 384,22 → 447,00 | 51,92 % → 60,41 % | 68,39 → 44,00 | 16,00 | 44,00 |
| 1280 × 800 | 628,00 | 549,61 → 549,61 | 68,70 % → 68,70 % | 70,39 → 70,39 | 16,00 | 44,00 |

### Combat et dialogue

| Format | Largeur × hauteur de chaque cadre héros | Taille relative au lot 19 (avant) | Écart des bases | Écart minimal héros / héros | Écart vertical héros / ennemi | Répliques 1 et 2 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 390 × 844 | 89,50 × 89,42 | 1,02× | 0,00 | 8,00 | 194,16 | 16,00 et 16,00 |
| 360 × 740 | 82,00 × 81,91 | 1,02× | 0,00 | 8,00 | 112,71 | 16,00 et 16,00 |
| 1280 × 800 | 180,00 × 179,89 | 1,20× | 0,00 | 8,00 | 8,00 | 18,00 et 18,00 |

En combat, les quatre héros sont centrés sous les ennemis avec une base commune. La cible de taille est 1,20 fois la hauteur d’avant le lot 19, dans la limite de la largeur et de la hauteur disponibles. Les cadres carrés de 105 et 96 px nécessaires à ce facteur sur mobile dépasseraient déjà les 382 et 352 px de canevas disponibles en comptant les quatre cadres seuls. Les trois intervalles de 8 px laissent des cadres de 89,5 et 82 px. Le contrôle de taille vise ces dimensions, avec une tolérance de 0,5 px pour la projection du canevas. Les distances entre boîtes sont calculées sur les projections de la caméra Phaser dans le canevas.

Les captures de contrôle temporaires du village, du combat et du dialogue ont été relues aux trois formats. La comparaison avec la maquette d’exploration et de combat montre les héros dégagés devant la fontaine et la rangée de combat lisible sous les ennemis. Les noms et les valeurs des jauges restent lisibles dans les fiches mobiles.

## Fichiers modifiés

- `apps/web/style.css` compacte les fiches et les espacements entre commandes du village sur mobile.
- `packages/renderer-phaser/src/layout.ts` calcule une rangée de héros centrée et réserve la bande supérieure aux ennemis.
- `tests/e2e/habillage-mesures.spec.ts` mesure la hauteur jouable, la typographie, les cibles, les boîtes du combat et les répliques affichées.
- `tests/unit/habillage.test.ts` vérifie la taille des cadres, leur base commune et la séparation verticale des camps, y compris pour le boss.
- `docs/rapport-lot-26.md` rassemble les mesures et les résultats.

La requête Graphify « Pestouille RPG : planches, chaîne graphique, arbitrages village, combat et tests de mesure de la scène » a retourné 238 nœuds dans le corpus du jeu. Elle a retrouvé le calcul des boîtes dans `packages/renderer-phaser/src/view.ts`, les mesures du canevas et du dialogue dans `tests/e2e/habillage-mesures.spec.ts`, et les cadres issus de l’atlas dans `packages/renderer-phaser/src/sprites.ts`. La géométrie et le panneau DOM réutilisent la décision consignée dans [Habillage adaptatif](reuse-decisions/habillage-adaptatif.md).

## Tests nommés et sorties

Le témoin prend le build de départ et le spec mis à jour, au format 360 × 740. Les deux tests ciblés échouent aux assertions attendues. Le village donne 51,92 % pour un minimum de 60 %. Le combat donne 127,87 px entre les bases pour un maximum de 4 px. La première version compacte donnait 443 px au village sur ce format. Le dernier ajustement récupère 4 px sur le remplissage du bloc des commandes.

| Commande ciblée | Sortie |
| --- | --- |
| `npx vitest run tests/unit/habillage.test.ts` | 15 réussis |
| `npx vitest run tests/unit/dialogue-interface.test.ts` | 22 réussis |
| `npx vitest run tests/unit/brand-guard.test.ts` | 2 réussis |
| `npx playwright test tests/e2e/habillage-mesures.spec.ts` | 9 réussis en 1,8 min, 9 combinaisons format/projet écartées par le filtre existant |
| `npx playwright test tests/e2e/expressions-et-souffle.spec.ts` | 8 réussis, dont le portrait de surprise, le souffle figé et joué, et le repos au camp sur clavier et tactile |
| `npx playwright test tests/e2e/hors-ligne.spec.ts` | 2 réussis au rejeu isolé. La première passe en parallèle avait dépassé les 5 s d’attente au démarrage en mode clavier, avant la coupure réseau. |
| `npm run lint` | Code de sortie 0 |
| `npm run build -- --outDir /tmp/pestouille-26-verifie-build` | Code de sortie 0, typecheck et validation du contenu réussis, précache de 70 entrées. Avertissement Vite sur la taille du bundle JavaScript. |

Playwright a utilisé Chromium sans audio, la prévisualisation de production sur un port local dédié et des sorties temporaires. Le spec de mesures joint les boîtes et les tailles de police sous forme JSON.
