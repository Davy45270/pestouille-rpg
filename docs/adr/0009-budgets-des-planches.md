# 0009 — Budgets du build avec les atlas des planches

- Date : 2026-11-19
- Statut : acceptée (remplace la version du même jour qui relevait les plafonds sans mesure)

## Contexte

Les dix-neuf atlas découpés dans les planches de David étaient livrés en WebP sans perte
(`cwebp -lossless -exact`) : 3 474 314 octets, dont 1 322 908 pour les fonds de la première maquette.
Le premier build intégré pesait 5 287 350 octets, dont 3 533 935 d’images et 1 688 421 de JavaScript.
La première version de cette décision relevait les plafonds (5 500 000 octets pour `dist/`, 3 700 000
pour les images) sans aucune mesure d’optimisation. La spécification ne fixe pas de limite de poids.
Un plafond ne se relève pas sans mesure.

Le critère de qualité est celui de la chaîne graphique : `verifier-decoupe.py` compare chaque cadre
de l’atlas, une fois le WebP décodé, à la planche recadrée. Le RMSE, aplati sur gris, doit rester
inférieur ou égal à 0,02. La normalisation (redimensionnement, détourage) en consomme déjà une part :
le RMSE maximal est de 0,0132 en sans perte. Une option qui dépasse le seuil sur un seul cadre est refusée.

Mesures du 2026-11-19 sur les 206 cadres (cwebp 1.6.0, oxipng 10.2.1). Le PNG de référence est le
PNG `oxipng -o 4` de `assets/export/`.

| Option | Total des 19 atlas (octets) | Écart au WebP actuel | RMSE max | Cadres conformes |
|---|---:|---:|---:|---:|
| PNG `oxipng -o 4` (référence, hors build) | 4 358 027 | +25 % | 0,0132 | 206/206 |
| PNG `oxipng -o max` | 4 357 453 | +25 % | 0,0132 | 206/206 |
| WebP `-lossless -exact` (avant) | 3 474 314 | — | 0,0132 | 206/206 |
| WebP `-lossless -exact -z 9` | 3 308 484 | −5 % | 0,0132 | 206/206 |
| WebP `-lossless -z 9` (RVB libre sous l’alpha nul) | 2 997 196 | −14 % | 0,0132 | 206/206 |
| WebP `-near_lossless 60 -m 6 -q 100` | 2 079 768 | −40 % | 0,0139 | 206/206 |
| **WebP `-near_lossless 40 -m 6 -q 100` (retenu)** | **1 642 602** | **−53 %** | **0,0159** | **206/206** |
| WebP avec perte `-q 90 -alpha_q 100 -sharp_yuv`, fonds seuls | 420 102 (fonds) | −72 % sur les fonds | 0,0351 | 1/8 fonds |
| WebP avec perte `-q 85`, fonds seuls | 356 554 (fonds) | −76 % sur les fonds | 0,0367 | 1/8 fonds |

Le WebP avec perte ne tient pas le seuil : il dépasse 0,02 sur sept des huit fonds peints (RMSE max par atlas de
0,0296 à 0,0367). Il est donc refusé, même pour les seuls fonds. Ramener les fonds à leur taille
d’affichage maximale (scène logique de 960×540) ne fait rien gagner. Les cadres de fond mesurent au
plus 541×234 et sont déjà plus petits que la scène. Les réduire reviendrait à les agrandir.

Détail par atlas (octets ; RMSE max) :

| Atlas | PNG référence | WebP sans perte (avant) | `near_lossless 60` | `near_lossless 40` (retenu) |
|---|---:|---:|---:|---:|
| e03-interface | 50 313 | 42 054 ; 0,0000 | 26 680 ; 0,0049 | 22 136 ; 0,0089 |
| e03-menu | 13 642 | 10 854 ; 0,0090 | 5 856 ; 0,0099 | 4 656 ; 0,0123 |
| e03-objets | 198 173 | 150 428 ; 0,0126 | 73 506 ; 0,0131 | 57 340 ; 0,0156 |
| e03-personnages | 186 025 | 143 970 ; 0,0103 | 77 636 ; 0,0111 | 60 558 ; 0,0135 |
| e03-portraits | 648 708 | 503 576 ; 0,0105 | 277 768 ; 0,0110 | 223 902 ; 0,0130 |
| e04-boss | 192 872 | 143 302 ; 0,0101 | 80 376 ; 0,0110 | 60 758 ; 0,0132 |
| e04-heros | 196 937 | 160 136 ; 0,0114 | 83 474 ; 0,0122 | 64 992 ; 0,0141 |
| e04-icones | 63 098 | 50 230 ; 0,0132 | 21 996 ; 0,0139 | 17 290 ; 0,0159 |
| e04-monstres | 168 725 | 126 938 ; 0,0104 | 64 980 ; 0,0111 | 50 092 ; 0,0136 |
| e04-portraits | 26 970 | 22 778 ; 0,0000 | 15 444 ; 0,0052 | 12 562 ; 0,0091 |
| m01-boutons | 63 871 | 49 900 ; 0,0000 | 30 534 ; 0,0043 | 25 118 ; 0,0079 |
| m01-ennemis | 17 579 | 14 096 ; 0,0000 | 6 144 ; 0,0048 | 4 760 ; 0,0091 |
| m01-fonds | 1 613 561 | 1 322 908 ; 0,0000 | 886 930 ; 0,0047 | 701 918 ; 0,0089 |
| m01-heros | 197 772 | 160 174 ; 0,0000 | 85 654 ; 0,0048 | 68 574 ; 0,0091 |
| m01-icones | 108 425 | 85 442 ; 0,0000 | 41 090 ; 0,0049 | 31 904 ; 0,0091 |
| m02-creatures | 137 639 | 104 914 ; 0,0000 | 58 128 ; 0,0048 | 45 348 ; 0,0090 |
| m02-fonds | 202 128 | 159 744 ; 0,0000 | 108 580 ; 0,0047 | 85 898 ; 0,0090 |
| p02-objets | 19 752 | 15 682 ; 0,0093 | 8 296 ; 0,0099 | 6 434 ; 0,0129 |
| p02-pestouille | 251 837 | 207 188 ; 0,0021 | 126 696 ; 0,0050 | 98 362 ; 0,0085 |

## Décision

Les atlas sont livrés en WebP VP8L quasi sans perte :
`cwebp -lossless -near_lossless 40 -m 6 -q 100`. C’est l’option la plus légère qui tient le seuil
sur tous les cadres. `tools/assets/decouper.py` l’applique, et `decouper.py --webp` réencode les seuls
WebP depuis les PNG d’atlas. Le PNG oxipng reste la référence exacte dans `assets/export/`, hors build.

Plafonds ajustés sur la mesure, avec une marge d’environ 5 % :

| Plafond | Avant | Mesuré après | Nouveau plafond |
|---|---:|---:|---:|
| Total des WebP (`assets-budget.json`) | 3 600 000 | 1 642 602 | 1 725 000 |
| Chaque WebP (`assets-budget.json`) | relevés au cas par cas | taille de l’atlas | taille × 1,05, arrondie au Kio supérieur |
| `dist/` entier (`tests/ci/dist.test.ts`) | 5 500 000 | 3 456 060 | 3 630 000 |
| Images de `dist/` | 3 700 000 | 1 702 223 | 1 790 000 |
| Scripts de `dist/` | 2 Mio | 1 688 843 | 2 Mio (inchangé, ADR 0003) |

`dist/` passe de 5 287 350 à 3 456 060 octets (−35 %), et ses images de 3 533 935 à 1 702 223 (−52 %).
Les atlas restent dans le précache pour que le jeu reste jouable hors ligne après son premier
chargement. Le validateur vérifie toujours l’empreinte de chaque fichier livré et l’en-tête VP8L
avec alpha de chaque WebP.

Mesure suivante, le même jour : les personnages peints des fonds d’exploration sont effacés (dérivés
déclarés) et `fond-foret` reprend exactement le cadre de `fond-combat-foret`. Aseprite fusionne alors ces
deux cadres identiques en un seul rectangle de l’atlas. `m01-fonds.webp` passe de 701 918 à 554 900 octets,
et `e04-icones.webp` de 17 290 à 17 656 octets, une fois l’étincelle redétourée. Le total des WebP est de
1 495 950 octets, `dist/` de 3 309 407 octets, et ses images de 1 555 571 octets. Ces poids restent sous
les plafonds, qui sont donc inchangés.

## Conséquences

- Les pixels des WebP livrés ne sont plus identiques au PNG de référence. L’écart est borné par la
  mesure contre la planche (RMSE max 0,0159 pour un seuil de 0,02). Toute nouvelle table de découpe se
  vérifie sur le WebP décodé, pas seulement sur le PNG.
- La marge sous le seuil est étroite sur les icônes détourées (0,0159 pour `e04-icones`). Si un nouvel
  atlas dépasse 0,02, il faut repasser à `-near_lossless 60` pour cet atlas, pas relever le seuil.
- Un atlas ajouté ou agrandi fait échouer `npm run assets:check` ou `tests/ci/dist.test.ts`. On relève
  alors le plafond par une nouvelle mesure consignée ici.

Les neuf poses de profil réemployées portent l’atlas de Pestouille à 28 cadres. Le WebP
`p02-pestouille` passe de 67 358 à 109 856 octets. Cinq portraits sont encodés au niveau 60
pour tenir le seuil cadre par cadre. Le contrôle sur le PNG de référence donne une RMSE
maximale de 0,00804 (seuil 0,00829) et un SSIM minimal de 0,9825 (seuil 0,98).
Les plafonds images et total du build gagnent les 42 498 octets de l’atlas.

Le jeu au doigt (gestes, gardes du HUD, caméra qui dégage le HUD, journal calé) ajoute du code et aucune image.
Mesure au build, `main` puis la branche : `dist/` passe de 3 998 893 à 4 010 996 octets (+12 103). Les scripts
passent de 2 114 542 à 2 123 937 (+9 395), le CSS de 16 698 à 19 204 (+2 506), le HTML et le manifeste prennent
+202. Le plafond total gagne ces 12 103 octets et passe à 4 014 601 ; les plafonds des images et des scripts sont
inchangés, car tous deux restent en dessous.

## Village des planches du 21 novembre 2026

Les vingt atlas du premier cercle ajoutent 860 362 octets de WebP. Le build
précache leurs images et leurs métadonnées. Les références PNG restent dans
`assets/export/`. Mesure avec `npm run build`, en octets.

| Plafond | Avant | Mesuré | Nouveau plafond |
| --- | ---: | ---: | ---: |
| Total WebP | 1 746 050 | 2 585 866 | 2 585 866 |
| Ensemble de `dist/` | 4 014 601 | 4 929 215 | 4 955 000 |
| Images de `dist/` | 1 832 498 | 2 650 904 | 2 660 000 |
| Scripts de `dist/` | 2 180 000 | 2 159 894 | 2 180 000 |

Les plafonds de WebP par fichier reprennent le poids exact des fichiers livrés.

La finition ajoute les atlas du dallage et de la lisière et ramène trois atlas à
des cadres natifs. Le sol d’herbe est généré à la création de la scène. La
livraison gagne 31 632 octets de WebP. Les plafonds d’images et de taille totale
gagnent ces mêmes 31 632 octets.

| Plafond | Mesuré (octets) | Nouveau plafond (octets) |
| --- | ---: | ---: |
| Total WebP | 2 617 498 | 2 617 498 |
| Ensemble de `dist/` | 4 967 121 | 4 986 632 |
| Images de `dist/` | 2 682 536 | 2 691 632 |
| Scripts de `dist/` | 2 164 247 | 2 180 000 |

L’écran titre suit la planche Elements 03 : quatre cartes de héros (ruban,
emblème) et la flamme du meneur, découpées à part, dans l’atlas `e03-portraits`.
La livraison gagne 144 528 octets de WebP. Les plafonds d’images et de taille
totale gagnent ces mêmes 144 528 octets.

| Plafond | Mesuré (octets) | Nouveau plafond (octets) |
| --- | ---: | ---: |
| Ensemble de `dist/` | 5 122 826 | 5 131 160 |
| Images de `dist/` | 2 827 064 | 2 836 160 |
| Scripts de `dist/` | 2 173 612 | 2 180 000 |

Les modales de recrutement et de victoire suivent la planche Elements 04 :
l’atlas `e04-recrutement` passe de 4 828 à 9 236 octets de WebP (treize
cadres), et l’interface gagne du CSS et du code. Avant tout relèvement, la
compression est retentée :

| Essai sur `e04-recrutement` | WebP (octets) | RMSE max | Cadres conformes |
| --- | ---: | ---: | ---: |
| `-near_lossless 40` (défaut) | 10 668 | 0,0121 hors tiret | 12/13 |
| `-near_lossless 20` (retenu) | 9 236 | 0,0169 | 13/13 |
| `-near_lossless 0` | 8 010 | 0,0500 | 3/13 |
| Fidélité par cadre (40 sur trois cadres, 20 ailleurs) | 9 922 | 0,0173 | 12/13 |

Le gain retenu est de 1 432 octets (−13 %). Le tiret échouait même sur le PNG de
référence (RMSE 0,0325) : ImageMagick écrivait un PNG à palette, dont Aseprite
lit l’index 0 comme transparent. `decouper.py` impose désormais PNG32. Le JSON
des cadres garde le format commun des atlas (3 450 octets).

Ajouts mesurés au build, main puis la branche : +13 011 octets au total, dont
+4 408 d’images. Les plafonds gagnent ces mêmes octets.

| Plafond | Mesuré (octets) | Nouveau plafond (octets) |
| --- | ---: | ---: |
| Ensemble de `dist/` | 5 135 837 | 5 144 171 |
| Images de `dist/` | 2 831 472 | 2 840 568 |
| Scripts de `dist/` | 2 176 455 | 2 180 000 |

La police embarquée (Nunito, SIL OFL 1.1) remplace les polices système. Avec
elles, D8 n’était vrai que pour DejaVu Sans, la police de l’image CI. Deux
fichiers woff2, sous-ensemble latin, poids 400 et 700. Compression tentée
avant tout relèvement :

| Option | woff2 (octets) |
| --- | ---: |
| Police variable (axe `wght`, sous-ensemble latin) | 39 128 |
| Deux statiques, 400 et 700 (retenu) | 32 544 |

Le gain retenu est de 6 584 octets (−17 %). Un sous-ensemble plus serré (aux
seuls caractères du jeu) demandait fontTools, que l’environnement de l’agent
n’a pas pu installer : piste laissée ouverte.

Ajouts mesurés au build, main puis la branche : +34 178 octets au total (woff2
32 544, CSS, chargeur et précache). Les plafonds gagnent ces mêmes octets.

| Plafond | Mesuré (octets) | Nouveau plafond (octets) |
| --- | ---: | ---: |
| Ensemble de `dist/` | 5 170 015 | 5 178 349 |
| Images de `dist/` | 2 831 472 | 2 840 568 |
| Scripts de `dist/` | 2 177 644 | 2 180 000 |

Le lot 3 corrige les défauts bloquants de la relecture adverse (sauvegarde des
cartes éditées, murs, Roncier, jauge de recrutement). Ces corrections sont du code,
sans image. Main (b14cb04) mesurait 2 179 986 octets de scripts, à 14 octets du
plafond. La clé de sauvegarde séparée des cartes éditées en ajoute 49. Le plafond
des scripts gagne 10 000 octets pour couvrir le lot entier, et celui de la taille
totale autant. Le plafond des images est inchangé.

| Plafond | Mesuré (octets) | Nouveau plafond (octets) |
| --- | ---: | ---: |
| Ensemble de `dist/` | 5 174 159 | 5 188 349 |
| Images de `dist/` | 2 831 472 | 2 840 568 |
| Scripts de `dist/` | 2 180 035 | 2 190 000 |

Le 26/11, la barrière (P16) a refusé `e04-recrutement` en `-near_lossless 20`.
Le livré s’écartait de sa référence PNG (RMSE 0,0156) au-delà du seuil du
manifeste qualité (0,00747, mesuré le 21/11 sur un atlas plus petit). Le choix du
coordinateur était de revenir à la fidélité par défaut et de remesurer le seuil
sur l’atlas actuel (mesure + 10 %). La fidélité par défaut fait cependant échouer
le contraste d’une lettre de « Oui » (4,42:1 au lieu de 4,5:1, alors que la
référence PNG donne 4,76:1). Le premier niveau qui tient les deux est 60.

| `e04-recrutement` | WebP (octets) | RMSE max | SSIM min | Contraste des boutons |
| --- | ---: | ---: | ---: | --- |
| `-near_lossless 20` (abandonné) | 9 236 | 0,0156 | — | tenu |
| `-near_lossless 40` (défaut) | 10 742 | 0,00913 | 0,9895 | 4,42:1, refusé |
| `-near_lossless 60` (retenu) | 12 802 | 0,00571 | 0,9936 | tenu |
| `-near_lossless 80` | 14 718 | 0,00337 | 0,9969 | tenu |
| `-near_lossless 100` (sans perte) | 18 022 | 0 | 1 | tenu |

Le seuil du manifeste passe à 0,00628 (mesure + 10 %). L’atlas gagne 3 566
octets. Le plafond de ce fichier et celui de la somme des WebP
(`assets-budget.json`) gagnent autant. Les plafonds de `dist/` restent inchangés :
les images y tiennent.

Le 2026-11-26, le parvis du temple (ADR 0010, décision David 26/11, bouton) ajoute une carte, son masque de sol et
les mouvements correspondants dans les journaux de rejeu. Cela représente du code et des données, sans aucune image.
Main (4d7c7b1) mesurait 2 187 123 octets de scripts, à 2 877 octets du plafond. Le parvis en ajoute 6 040.
Comme pour le lot 3, les plafonds des scripts et de la taille totale gagnent 10 000 octets ; celui des images ne change pas.

| Plafond | Main 4d7c7b1 (octets) | Avec le parvis (octets) | Nouveau plafond (octets) |
| --- | ---: | ---: | ---: |
| Ensemble de `dist/` | 5 185 066 | 5 191 106 | 5 198 349 |
| Images de `dist/` | 2 835 038 | 2 835 038 | 2 840 568 |
| Scripts de `dist/` | 2 187 123 | 2 193 163 | 2 200 000 |

