# Provenance des illustrations

Les planches de référence sont les PNG attribués à David Sevin dans
`assets/provenance.json`. L’empreinte de chaque planche, la boîte de découpe, l’ancrage
et les transformations accompagnent les cadres. Les illustrations sources restent
dans le dossier des planches et ne sont pas incorporées au dépôt. Le dossier
`assets/source/` contient leurs tables de découpe.

Les neuf adaptations des éléments de marque sont identifiées dans la provenance
avec leur source SVG et leur PNG. Le statut de production des illustrations originales
est celui du dossier de livraison. Le dépôt n’atteste pas d’un processus de création
supplémentaire pour les PNG sources.

Les sorties distribuées sont couvertes par [l’avis de licence](../../LICENSE-ASSETS.md).
Les références PNG des atlas ont été déplacées de `public/assets/` vers `assets/export/`.
Le validateur tient compte de cette seule translation des chemins dans la liste livrée
et compare les octets aux empreintes fournies. Les outils de découpe et d’export
sont utilisés hors du jeu. Le binaire Aseprite est compilé et installé séparément.

Les 28 cadres de l’atlas Pestouille sont conservés individuellement dans
`assets/cutouts/p02-pestouille/`. Le projet `assets/aseprite/p02-pestouille.aseprite`
rassemble leurs animations dans des calques et tags éditables. Les deux
dérivent de la même planche et relèvent du même avis de licence. Pour les
reproduire, demander à `tools/assets/decouper.py` la table `p02-pestouille`
avec `PLANCHES` et `GARDER` (dossier de destination des cadres), puis lancer
Aseprite avec `-b --script-param manifeste=...` (JSON dans
`assets/export/p02-pestouille.manifest.json`), `--script-param cutouts=...` (dossier des cadres),
`--script-param sortie=...` (chemin du projet) et
`--script tools/assets/projet-animation.lua`.

Les trois planches dédiées de David Sevin mesurent 1774 × 887. Chaque table
décrit 19 découpes et garde la licence de la planche 02.

| Table | Planche | SHA-256 |
| --- | --- | --- |
| `pestouille-south` | `Pestouille_RPG_Animations_Face_Drive.png` | `139937dd0f0dd17791cf71120c8185ff5f650ecdc4635ba20e632db4a323623d` |
| `pestouille-north` | `Pestouille_RPG_Animations_Dos_Drive.png` | `beb54a99de86d43e7bbdade501e16d7d4f23bab5301ee26417f400146680a29b` |
| `pestouille-east` | `Pestouille_RPG_Animations_Profil_Drive.png` | `9708698ca0e97a1d44e33f592b0299dd7178f7348e82d38be017c1fd1f211eef` |

La face conserve l’alpha doux. Le dos applique un seuil de 96/255 avant réduction.
Le profil utilise la recette du fond noir. Les boîtes excluent les bandes de
quadrillage déclarées pour la face et le profil. Les trois WebP utilisent
l’encodage quasi sans perte au niveau 80.

La cellule commune fait 64×64 et le corps fait 45 à 46 pixels à cette échelle.
Les neuf anciennes découpes de marche, attaque et dégâts de la planche 02 restent
accessibles dans l’atlas de référence. Le jeu utilise les poses de la planche de profil dédiée.
Les poses `run`, `fly`, `breath`, `sleep` et `victory` de profil viennent de la planche 02
et gardent leur facteur de rendu de 0,75. Le pivot de rendu est (0,5 ; 1). Le manifeste
`p02-pestouille` relie les quatre directions à leurs atlas et déclare le miroir
de `east` pour `west`.

Chaque atlas de référence dans `assets/export/` accompagne son PNG du JSON
de cadres et de son manifeste de référence. La chaîne les écrit ensemble.
Les atlas distribués sont les WebP et leurs JSON de cadres dans `public/assets/`.
Le jeu lit leurs animations dans `assets/manifests/`. Pour la planche 02, les découpes
marquées `livre: false` et leurs tags sont réservés à la référence. La commande
`python3 tools/assets/decouper.py --webp p02-pestouille` rempile les cadres conservés
depuis le PNG de référence et réécrit les métadonnées de livraison.

Les licences de l’outillage local sont celles des distributions utilisées.

| Outil | Licence | Fonction |
| --- | --- | --- |
| Aseprite | EULA Aseprite | Projet éditable et atlas |
| ImageMagick | ImageMagick | Découpe et normalisation |
| Pillow | HPND | Détourage et mise à l’échelle des planches dédiées |
| rembg | MIT | Détourage |
| oxipng | MIT | Optimisation PNG |
| cwebp | BSD-3-Clause | Encodage WebP |
| SVGO | MIT | Optimisation des SVG redessinés |
| librsvg | LGPL-2.1-or-later | Rastérisation des SVG redessinés |

L’EULA d’Aseprite limite la redistribution de l’éditeur compilé. Les
projets et exports illustrés relèvent de [l’avis des ressources](../../LICENSE-ASSETS.md).
Les outils sont utilisés en production des ressources, hors des dépendances
d’exécution du jeu.

## Inventaire vérifiable

| Fichiers | Provenance et licence |
| --- | --- |
| `assets/source/*.decoupe.json` | Tables du projet, écrites pour les planches de David Sevin (MIT pour les instructions de découpe, illustrations sous `LicenseRef-David-Prive-Tous-Droits-Reserves`) |
| `assets/manifests/*.json` | Manifestes produits par `tools/assets/decouper.py` à partir des tables (`LicenseRef-David-Prive-Tous-Droits-Reserves`) |
| `assets/export/*`, `assets/cutouts/*`, `assets/aseprite/*` | Découpes et projets dérivés, références individuelles dans `assets/liste-assets.json` et `assets/provenance.json` (`LicenseRef-David-Prive-Tous-Droits-Reserves`) |
| `assets/redessine/*.svg` | Sources des adaptations attribuées dans `assets/provenance.json` (`LicenseRef-David-Prive-Tous-Droits-Reserves`) |
| `assets/cartes/decoupe.json` | Coordonnées des tuiles de la planche 02. Instruction de découpe sous MIT et planche sous `LicenseRef-David-Prive-Tous-Droits-Reserves`. |
| `assets/cartes/tuiles.png` | Assemblage des coupes 16 × 16 de la planche 02 par `tools/cartes/decouper.ts` (`LicenseRef-David-Prive-Tous-Droits-Reserves`). |
| `assets/liste-assets.json`, `assets/provenance.json` | Inventaires du projet (MIT pour les métadonnées) |

La palette déclarée par un manifeste est celle de sa planche, conservée en couleurs directes. Le statut
du manifeste est issu de sa table. Les atlas livrés sont marqués `provisoire` en l’absence de validation
finale de leurs sources. Un manifeste `final` exige une source déclarée `final`.
Les PNG redessinés suivent la même règle dans la liste de livraison et dans leur provenance.

Le premier cercle du village utilise vingt et une planches PNG de David Sevin
datées du 21 novembre 2026. Les vingt-deux atlas fournissent sept bâtiments et
accès, onze cadres de mobilier, douze animations de quatre cadres, deux dalles
et quatre éléments de lisière. Les cadres de `v2-place`, du cochon moine soigneur
et du corbeau saltimbanque ont été recalés à la taille native des découpes.
Les animations de ces deux habitants conservent respectivement leurs cadres de
88 et 95 px, affichés sur 54 unités au village.

L’inventaire `assets/provenance.json` donne les planches, leurs empreintes et les
recettes. Les 110 fichiers publics et de référence des atlas du village figurent
dans `assets/liste-assets.json`. Les 72 cadres sont couverts par les relevés de
couleur de `tests/assets/empreintes-planches.json`.

La texture d’herbe `village-herbe` dérive du feuillage du cadre `sprite-arbre`
de `v2-arbre-village`. Dans le PNG de référence, la zone x = 45 à 114,
y = 20 à 74 fournit les pixels opaques où 85 < G < 185, G > R + 10 et
R > B + 10. Leur moyenne arrondie vaut (88, 134, 7). Le mélange à parts
égales avec un gris (108, 108, 108) donne le vert de base (98, 121, 58).
La scène génère une texture de 128 × 128. À chaque canal, elle ajoute
`5 sin(u + 2v) + 3 sin(3u − v) + 2 sin(11u + 7v) + 2 sin(19u − 13v)`,
où `u = 2πx/128` et `v = 2πy/128`. La texture opaque se répète à la taille
native et reste calée sur le monde lors du redimensionnement de la caméra.
Le dessin dérivé conserve la licence de la planche.

La texture `village-pave` reprend les couleurs de `sprite-dalle-carree`
de `v2-place-sol`, tiré de `place_village.png`. Dans le cadre du PNG de
référence (`assets/export/v2-place-sol.png`), les pixels opaques de x et y
compris entre 43 et 90 (coordonnées relatives au cadre) donnent en moyenne
(219, 182, 154). Le dixième le plus sombre, trié par somme des canaux, donne
(66, 29, 13). Un mélange de 80 % de la moyenne et 20 % de ce dixième donne
la couleur arrondie des joints (188, 151, 126).
La scène interpole ces tons selon la distance aux joints sur deux rangs
de pavés décalés d’un demi-pavé, avec une légère ondulation des joints
horizontaux. Elle ajoute à chaque canal `3 sin(u + 2v) + 2 sin(3u − v)`,
où `u = 2π(x + 0,5)/24` et `v = 2π(y + 0,5)/24`. La texture opaque et
périodique de 24 × 24 est posée à sa taille native sur chaque case d’allée.
Le dessin dérivé conserve la licence de la planche.

La vue de diagnostic des collisions utilise des sprites unis. WebGL teinte
la texture blanche intégrée à Phaser (MIT). Pour Canvas, la scène génère les
deux équivalents opaques de 1 × 1 pixel, en rouge (255, 0, 0) et en vert
(0, 255, 0). Les sprites appliquent respectivement 35 % et 50 % d’opacité.
