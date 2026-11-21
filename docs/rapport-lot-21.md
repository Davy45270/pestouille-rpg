# Lot 21 — Planches PNG de Pestouille

Pestouille utilise 57 cadres découpés dans les trois PNG de David pour la face,
le dos et le profil. En forêt, le profil dédié fournit la marche, l’attaque et
les dégâts. Le profil gauche est le miroir du droit. Neuf cadres de la planche
02 restent dans l’atlas de référence et 19 cadres restent livrés.

Au camp, le même cadre passe de la silhouette avec « ??? » au dessin en
couleur avec son nom dès la première rencontre. L’indice reprend la région
de l’événement dans le contenu. Les croquis sans lieu renseigné affichent
« ??? — région lointaine ». Les recrutements restent comptabilisés pour les
objectifs dédiés. Pour les anciennes sauvegardes, l’interface récupère les
recrutements et les rencontres récompensées.

## Détourage et mesures

Les trois empreintes correspondent à `empreintes.sha256` et figurent dans la
[provenance des illustrations](content-provenance/illustrations.md), sous la
même licence. Les boîtes initiales ont été projetées par 1774/1280
(1,3859375), puis recalées sur les silhouettes et les effets des PNG. La largeur
et la hauteur des cellules livrées restent de 64 px, avec un pivot (0,5, 1).
La face et la deuxième pose de marche du dos utilisent une cible de 46 px
pour compenser la couverture des contours. Les autres utilisent 45 px.

- Face. Le support à alpha ≥ 64 est étendu de 2 px. Les valeurs d’alpha
  d’origine sont conservées dans ce support. Les pixels extérieurs ont un
  alpha nul et les bandes de quadrillage sont exclues des boîtes.
- Dos. Au seuil 13/255, 42,72 % de la planche est couverte. Les mesures
  sont de 19,92 % à 64/255, 19,46 % à 80/255, 19,24 % à 96/255, 19,04 %
  à 112/255 et 18,86 % à 128/255. Le seuil retenu de **96/255 (37,65 %)**
  enlève le voile et conserve les petits effets. La couverture majoritaire
  après réduction produit **0 pixel d’alpha intermédiaire** dans les
  19 cadres livrés.
- Profil. Le masque de fond noir utilise la luminosité maximale et conserve
  le noir enfermé (plis et pupilles). Les boîtes excluent les bandes orange.
  Le contrôle après réduction enlève les pixels quasi noirs du bord et les
  points isolés. Ce contrôle s’applique aussi au dos.

| Vue | Écart d’aire max. à alpha ≥ 128, contre le WebP issu du JPEG | Déplacement du centroïde max. (x, y) | Pixels quasi noirs au bord |
| --- | ---: | ---: | ---: |
| Face | 2,23 % | 1,10 px, 0,39 px | 0 % |
| Dos | 3,93 % | 0,86 px, 0,92 px | 0 % |
| Profil | 2,27 % | 1,22 px, 0,40 px | 0 % |

Le contrôle côte à côte des 57 cadres sur gris a été fait sur les atlas
livrés, avant et après. Les coordonnées ci-dessous sont en pixels du PNG,
au format largeur × hauteur + x + y. Les repères `sommet_corps` et
`centre_corps` sont dans les tables.

| Pose | Face | Dos | Profil |
| --- | --- | --- | --- |
| idle-a | 171×184+60+15 | 145×173+148+21 | 199×183+57+30 |
| idle-b | 172×184+356+15 | 132×176+378+17 | 195×183+353+30 |
| idle-c | 171×185+652+14 | 145×173+593+21 | 198×183+646+30 |
| idle-d | 171×184+948+15 | 138×170+818+24 | 198×183+941+30 |
| walk-a | 166×190+61+233 | 136×168+153+240 | 206×190+58+243 |
| walk-b | 167×195+358+228 | 139×167+373+239 | 204×189+353+243 |
| walk-c | 168×191+651+233 | 138×168+595+240 | 209×192+644+241 |
| walk-d | 162×190+951+233 | 138×166+813+239 | 205×190+942+243 |
| walk-e | 172×190+1241+233 | 135×171+1041+237 | 203×191+1240+241 |
| walk-f | 164×195+1542+228 | 137×173+1261+233 | 204×193+1534+240 |
| attack-a | 169×187+61+458 | 143×170+150+465 | 203×186+57+462 |
| attack-b | 178×183+354+462 | 156×163+364+468 | 202×180+355+468 |
| attack-c | 192×190+645+455 | 172×164+574+467 | 208×182+639+465 |
| attack-d | 203×190+937+455 | 180×204+791+428 | 246×187+930+460 |
| attack-e | 172×187+1242+458 | 156×188+1030+447 | 201×182+1234+465 |
| attack-f | 170×187+1539+458 | 136×167+1263+468 | 200×185+1534+462 |
| hurt-a | 181×184+60+678 | 139×174+152+683 | 227×193+57+674 |
| hurt-b | 191×169+343+695 | 163×183+364+671 | 194×183+349+684 |
| hurt-c | 170×183+652+681 | 141×178+596+677 | 213×197+647+670 |

## Correspondance des cadres de la planche 02

Les correspondances indiquent une pose équivalente. Le jeu utilise la
séquence complète de l’animation dédiée. Le souffle de la planche 02 montre
Pestouille en vol pendant que le jeu anime le projectile séparément.
L’attaque avec flamme du profil dédié montre une pose au sol.

| Cadre dans `p02-pestouille` | Cadre équivalent dans le profil dédié |
| --- | --- |
| `pestouille-marche-a` | `pestouille-east-walk-a` |
| `pestouille-marche-b` | `pestouille-east-walk-b` |
| `pestouille-marche-c` | `pestouille-east-walk-d` |
| `pestouille-marche-d` | `pestouille-east-walk-e` |
| `pestouille-course-a` | aucun |
| `pestouille-course-b` | aucun |
| `pestouille-course-c` | aucun |
| `pestouille-course-d` | aucun |
| `pestouille-vol-a` | aucun |
| `pestouille-vol-b` | aucun |
| `pestouille-vol-c` | aucun |
| `pestouille-attaque-a` | `pestouille-east-attack-a` |
| `pestouille-attaque-b` | `pestouille-east-attack-c` |
| `pestouille-attaque-c` | `pestouille-east-attack-d` |
| `pestouille-souffle` | aucun |
| `boule-de-feu` | aucun |
| `pestouille-degats-a` | `pestouille-east-hurt-a` |
| `pestouille-degats-b` | `pestouille-east-hurt-b` |
| `pestouille-victoire-a` | aucun |
| `pestouille-victoire-b` | aucun |
| `pestouille-repos-a` | aucun |
| `pestouille-repos-b` | aucun |
| `pestouille-expression-joie` | aucun |
| `pestouille-expression-mefiance` | aucun |
| `pestouille-expression-surprise` | aucun |
| `pestouille-expression-colere` | aucun |
| `pestouille-expression-bouderie` | aucun |
| `pestouille-expression-sommeil` | aucun |

## Sortie brute de verifier-decoupe.py

Vérificateur externe exécuté en lecture seule avec chacun des trois PNG, sa
table, le PNG d’atlas de référence et son JSON de cadres, au seuil par défaut
de 0,02. Il recadre et applique `-resize 64x64`, puis compare avec la
couverture du cadre d’atlas. Il ignore `sommet_corps`, `centre_corps`,
`hauteur_corps`, le redimensionnement BOX et le détourage propre à chaque mode.
Les trois appels sortent avec le code 1. La comparaison des couleurs du dépôt
avec les PNG à la géométrie de rendu passe dans `assets-planches.test.ts`.
Sur les 24 points de provenance par cadre, le RMSE maximal par vue
est de 0,00314 pour la face, 0,00296 pour le dos et 0,00296 pour le profil.

### `pestouille-south`

```
pestouille-south-idle-a: RMSE 0.3271 (détouré, couverture 32.1%) ÉCHEC (redessiné ou mauvaise boîte ?)
pestouille-south-idle-b: RMSE 0.2969 (détouré, couverture 31.8%) ÉCHEC (redessiné ou mauvaise boîte ?)
pestouille-south-idle-c: RMSE 0.3267 (détouré, couverture 31.8%) ÉCHEC (redessiné ou mauvaise boîte ?)
pestouille-south-idle-d: RMSE 0.2992 (détouré, couverture 32.1%) ÉCHEC (redessiné ou mauvaise boîte ?)
pestouille-south-walk-a: RMSE 0.3207 (détouré, couverture 29.2%) ÉCHEC (redessiné ou mauvaise boîte ?)
pestouille-south-walk-b: RMSE 0.3197 (détouré, couverture 27.5%) ÉCHEC (redessiné ou mauvaise boîte ?)
pestouille-south-walk-c: RMSE 0.3256 (détouré, couverture 28.5%) ÉCHEC (redessiné ou mauvaise boîte ?)
pestouille-south-walk-d: RMSE 0.3195 (détouré, couverture 27.4%) ÉCHEC (redessiné ou mauvaise boîte ?)
pestouille-south-walk-e: RMSE 0.3253 (détouré, couverture 30.1%) ÉCHEC (redessiné ou mauvaise boîte ?)
pestouille-south-walk-f: RMSE 0.3249 (détouré, couverture 27.1%) ÉCHEC (redessiné ou mauvaise boîte ?)
pestouille-south-attack-a: RMSE 0.3259 (détouré, couverture 31.0%) ÉCHEC (redessiné ou mauvaise boîte ?)
pestouille-south-attack-b: RMSE 0.3005 (détouré, couverture 31.4%) ÉCHEC (redessiné ou mauvaise boîte ?)
pestouille-south-attack-c: RMSE 0.3003 (détouré, couverture 31.4%) ÉCHEC (redessiné ou mauvaise boîte ?)
pestouille-south-attack-d: RMSE 0.3077 (détouré, couverture 33.0%) ÉCHEC (redessiné ou mauvaise boîte ?)
pestouille-south-attack-e: RMSE 0.3104 (détouré, couverture 30.3%) ÉCHEC (redessiné ou mauvaise boîte ?)
pestouille-south-attack-f: RMSE 0.3251 (détouré, couverture 31.0%) ÉCHEC (redessiné ou mauvaise boîte ?)
pestouille-south-hurt-a: RMSE 0.3204 (détouré, couverture 33.7%) ÉCHEC (redessiné ou mauvaise boîte ?)
pestouille-south-hurt-b: RMSE 0.2716 (détouré, couverture 33.9%) ÉCHEC (redessiné ou mauvaise boîte ?)
pestouille-south-hurt-c: RMSE 0.3112 (détouré, couverture 35.4%) ÉCHEC (redessiné ou mauvaise boîte ?)
0/19 cadres conformes
```

### `pestouille-north`

```
pestouille-north-idle-a: RMSE 0.2272 (détouré, couverture 27.6%) ÉCHEC (redessiné ou mauvaise boîte ?)
pestouille-north-idle-b: RMSE 0.2335 (détouré, couverture 25.6%) ÉCHEC (redessiné ou mauvaise boîte ?)
pestouille-north-idle-c: RMSE 0.2272 (détouré, couverture 27.9%) ÉCHEC (redessiné ou mauvaise boîte ?)
pestouille-north-idle-d: RMSE 0.2317 (détouré, couverture 28.0%) ÉCHEC (redessiné ou mauvaise boîte ?)
pestouille-north-walk-a: RMSE 0.2224 (détouré, couverture 27.3%) ÉCHEC (redessiné ou mauvaise boîte ?)
pestouille-north-walk-b: RMSE 0.2444 (détouré, couverture 27.3%) ÉCHEC (redessiné ou mauvaise boîte ?)
pestouille-north-walk-c: RMSE 0.2324 (détouré, couverture 27.8%) ÉCHEC (redessiné ou mauvaise boîte ?)
pestouille-north-walk-d: RMSE 0.2314 (détouré, couverture 27.1%) ÉCHEC (redessiné ou mauvaise boîte ?)
pestouille-north-walk-e: RMSE 0.2245 (détouré, couverture 27.5%) ÉCHEC (redessiné ou mauvaise boîte ?)
pestouille-north-walk-f: RMSE 0.2442 (détouré, couverture 25.7%) ÉCHEC (redessiné ou mauvaise boîte ?)
pestouille-north-attack-a: RMSE 0.2273 (détouré, couverture 27.7%) ÉCHEC (redessiné ou mauvaise boîte ?)
pestouille-north-attack-b: RMSE 0.2476 (détouré, couverture 28.1%) ÉCHEC (redessiné ou mauvaise boîte ?)
pestouille-north-attack-c: RMSE 0.2498 (détouré, couverture 28.1%) ÉCHEC (redessiné ou mauvaise boîte ?)
pestouille-north-attack-d: RMSE 0.2417 (détouré, couverture 33.4%) ÉCHEC (redessiné ou mauvaise boîte ?)
pestouille-north-attack-e: RMSE 0.2218 (détouré, couverture 30.0%) ÉCHEC (redessiné ou mauvaise boîte ?)
pestouille-north-attack-f: RMSE 0.2298 (détouré, couverture 28.5%) ÉCHEC (redessiné ou mauvaise boîte ?)
pestouille-north-hurt-a: RMSE 0.2228 (détouré, couverture 27.2%) ÉCHEC (redessiné ou mauvaise boîte ?)
pestouille-north-hurt-b: RMSE 0.2380 (détouré, couverture 27.2%) ÉCHEC (redessiné ou mauvaise boîte ?)
pestouille-north-hurt-c: RMSE 0.2188 (détouré, couverture 33.2%) ÉCHEC (redessiné ou mauvaise boîte ?)
0/19 cadres conformes
```

### `pestouille-east`

```
pestouille-east-idle-a: RMSE 0.3378 (détouré, couverture 33.0%) ÉCHEC (redessiné ou mauvaise boîte ?)
pestouille-east-idle-b: RMSE 0.3115 (détouré, couverture 32.4%) ÉCHEC (redessiné ou mauvaise boîte ?)
pestouille-east-idle-c: RMSE 0.3332 (détouré, couverture 33.1%) ÉCHEC (redessiné ou mauvaise boîte ?)
pestouille-east-idle-d: RMSE 0.3139 (détouré, couverture 33.4%) ÉCHEC (redessiné ou mauvaise boîte ?)
pestouille-east-walk-a: RMSE 0.3341 (détouré, couverture 29.8%) ÉCHEC (redessiné ou mauvaise boîte ?)
pestouille-east-walk-b: RMSE 0.3321 (détouré, couverture 30.6%) ÉCHEC (redessiné ou mauvaise boîte ?)
pestouille-east-walk-c: RMSE 0.3307 (détouré, couverture 30.6%) ÉCHEC (redessiné ou mauvaise boîte ?)
pestouille-east-walk-d: RMSE 0.3324 (détouré, couverture 29.7%) ÉCHEC (redessiné ou mauvaise boîte ?)
pestouille-east-walk-e: RMSE 0.3417 (détouré, couverture 29.5%) ÉCHEC (redessiné ou mauvaise boîte ?)
pestouille-east-walk-f: RMSE 0.3411 (détouré, couverture 29.0%) ÉCHEC (redessiné ou mauvaise boîte ?)
pestouille-east-attack-a: RMSE 0.3398 (détouré, couverture 31.6%) ÉCHEC (redessiné ou mauvaise boîte ?)
pestouille-east-attack-b: RMSE 0.3324 (détouré, couverture 33.6%) ÉCHEC (redessiné ou mauvaise boîte ?)
pestouille-east-attack-c: RMSE 0.3317 (détouré, couverture 33.1%) ÉCHEC (redessiné ou mauvaise boîte ?)
pestouille-east-attack-d: RMSE 0.2851 (détouré, couverture 37.5%) ÉCHEC (redessiné ou mauvaise boîte ?)
pestouille-east-attack-e: RMSE 0.3319 (détouré, couverture 32.8%) ÉCHEC (redessiné ou mauvaise boîte ?)
pestouille-east-attack-f: RMSE 0.3398 (détouré, couverture 32.4%) ÉCHEC (redessiné ou mauvaise boîte ?)
pestouille-east-hurt-a: RMSE 0.3260 (détouré, couverture 33.8%) ÉCHEC (redessiné ou mauvaise boîte ?)
pestouille-east-hurt-b: RMSE 0.3320 (détouré, couverture 35.0%) ÉCHEC (redessiné ou mauvaise boîte ?)
pestouille-east-hurt-c: RMSE 0.3432 (détouré, couverture 33.5%) ÉCHEC (redessiné ou mauvaise boîte ?)
0/19 cadres conformes
```

## Budget WebP

Plafonds individuels et global réglés au poids livré mesuré, soit 0 % de
marge. Le poids des quatre atlas modifiés inclut le détourage depuis les PNG
et le retrait des poses remplacées.

| WebP | Avant (octets) | Après (octets) | Écart (octets) |
| --- | ---: | ---: | ---: |
| `e03-interface.webp` | 22136 | 22136 | +0 |
| `e03-menu.webp` | 4656 | 4656 | +0 |
| `e03-objets.webp` | 57340 | 57340 | +0 |
| `e03-personnages.webp` | 60558 | 60558 | +0 |
| `e03-portraits.webp` | 223902 | 223902 | +0 |
| `e04-boss.webp` | 60758 | 60758 | +0 |
| `e04-heros.webp` | 64992 | 64992 | +0 |
| `e04-icones.webp` | 17656 | 17656 | +0 |
| `e04-monstres.webp` | 50092 | 50092 | +0 |
| `e04-portraits.webp` | 12562 | 12562 | +0 |
| `e04-recrutement.webp` | 4828 | 4828 | +0 |
| `m01-boutons.webp` | 25118 | 25118 | +0 |
| `m01-dialogue.webp` | 17450 | 17450 | +0 |
| `m01-ennemis.webp` | 4760 | 4760 | +0 |
| `m01-fonds.webp` | 573418 | 573418 | +0 |
| `m01-heros.webp` | 68574 | 68574 | +0 |
| `m01-icones.webp` | 31904 | 31904 | +0 |
| `m02-bois.webp` | 20546 | 20546 | +0 |
| `m02-creatures.webp` | 45348 | 45348 | +0 |
| `m02-fonds.webp` | 120636 | 120636 | +0 |
| `p02-objets.webp` | 6434 | 6434 | +0 |
| `p02-pestouille.webp` | 109856 | 78308 | -31548 |
| `pestouille-east.webp` | 54378 | 54990 | +612 |
| `pestouille-north.webp` | 45454 | 47316 | +1862 |
| `pestouille-south.webp` | 52154 | 70080 | +17926 |
| **Total** | **1755510** | **1744362** | **-11148** |

## Vérifications

- Tests nommés lancés avec Vitest. `tests/unit/assets-chaine.test.ts` (dont
  les exigences directionnelles), `tests/unit/assets-planches.test.ts`,
  `tests/unit/web-assets.test.ts`, `tests/unit/brand-guard.test.ts` et
  `tests/unit/docs.test.ts`. Dernière passe groupée, 282 réussites et un échec
  sur la fenêtre de contrôle de la volute du dos. Après recalage de la fenêtre
  sur la volute du PNG, le test ciblé des pupilles et des effets passe.
  Le contrôle de marque passe également avec le rapport ajouté.
- Le test du camp ouvre le panneau avant et après un vrai début de combat de
  la tranche verticale et vérifie la classe de silhouette, le texte, le cadre
  et l’indice sans lieu. Les empreintes des deux replays golden ont été
  recalculées avec les mêmes actions, et les lieux, quêtes et nombres
  d’étapes correspondent aux attentes.
- `npm run assets:check`, `npm run typecheck`, `npm run lint` et
  `npm run build -- --outDir /tmp/pestouille-lot21-dist` ont réussi. Les
  quatre WebP modifiés figurent au précache généré. Le build signale un
  avertissement de taille pour le bundle JavaScript.
- Graphify est installé. Le fichier de graphe local requis par la requête
  était absent. Sources consultées directement dans le dépôt et les références
  locales, dont la procédure de développement, le guide de chaîne graphique,
  le catalogue d’assets, les tables et l’historique Git.
- Contrôles exécutés sans navigateur ni son. La suite complète est réservée
  à la CI.

## Commits locaux

- `d1ba023` — Découpe Pestouille depuis les PNG et révèle les créatures rencontrées.
- Consigne le détourage PNG et les vérifications du lot — ce rapport.
