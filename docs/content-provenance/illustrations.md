# Provenance des illustrations

Les planches de référence sont les PNG attribués à Davy45270 dans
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
Le validateur résout les chemins historiques dans la liste livrée et compare les
octets aux empreintes fournies. Pour les PNG natifs du village, l’inventaire
répertorie séparément la livraison et la référence. Les outils de découpe et d’export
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

Les trois planches dédiées de Davy45270 mesurent 1774 × 887. Chaque table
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
Le jeu lit leurs animations dans `assets/manifests/`. Le générateur du village
produit les tables, cadres et manifestes de ses PNG sous les sous-dossiers
`cartes/`. La planche de sol est opaque et les sprites conservent leur canal alpha. Pour la planche 02, les découpes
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
| `assets/source/*.decoupe.json` | Tables du projet, écrites pour les planches de Davy45270 (MIT pour les instructions de découpe, illustrations sous `CC-BY-SA-4.0`) |
| `assets/manifests/*.json` | Le champ `atlas` désigne le WebP livré sous `public/assets/`. Manifestes produits par `tools/assets/decouper.py` à partir des tables (`CC-BY-SA-4.0`) |
| `assets/export/*`, `assets/cutouts/*`, `assets/aseprite/*` | Découpes et projets dérivés, références individuelles dans `assets/liste-assets.json` et `assets/provenance.json` (`CC-BY-SA-4.0`) |
| `assets/redessine/*.svg` | Sources du dessin original de la Phalène lunaire et des adaptations attribuées dans `assets/provenance.json` (`CC-BY-SA-4.0`) |
| `packages/renderer-phaser/src/creatures.json` | Index des identifiants de créatures et des cadres, écrit pour le jeu sous MIT. Les dessins restent attribués dans `assets/provenance.json`. |
| `assets/cartes/decoupe.json` | Coordonnées des tuiles de la planche 02. Instruction de découpe sous MIT et planche sous `CC-BY-SA-4.0`. |
| `assets/cartes/tuiles.png` | Assemblage des coupes 16 × 16 de la planche 02 par `tools/cartes/decouper.ts` (`CC-BY-SA-4.0`). |
| `assets/cartes/tuiles-village.png`, `assets/cartes/tuiles-village.json` | Planche et table du village, produites par `tools/tuiles/village.py` depuis les palettes des planches de Davy45270 (`CC-BY-SA-4.0`). |
| `assets/liste-assets.json`, `assets/provenance.json` | Inventaires du projet (MIT pour les métadonnées) |

La palette déclarée par un manifeste est celle de sa planche, conservée en couleurs directes. Le statut
du manifeste est issu de sa table. Les atlas livrés sont marqués `provisoire` en l’absence de validation
finale de leurs sources. Un manifeste `final` exige une source déclarée `final`.
Les PNG redessinés suivent la même règle dans la liste de livraison et dans leur provenance.

Le premier cercle du village utilise vingt et une planches PNG de Davy45270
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

Le village utilise les tuiles de 16 × 16 px produites par `tools/tuiles/village.py`.
Le générateur classe par luminance les pixels des échantillons de `tools/tuiles/palettes`
et retient les centiles 10, 35, 60 et 90. Les quatre variantes d’herbe reprennent
les verts de la planche 02 (50 × 8 px en 1060, 560). Les pavés et leurs raccords
reprennent les tons de la maquette 01 (24 × 40 px en 236, 500).
Ces motifs sont générés. La dalle carrée découpée dans `place_village.png`
est un décor franchissable distinct des pavés des allées.

La vue de diagnostic des collisions utilise des sprites unis. WebGL teinte
la texture blanche intégrée à Phaser (MIT). Pour Canvas, la scène génère les
deux équivalents opaques de 1 × 1 pixel, en rouge (255, 0, 0) et en vert
(0, 255, 0). Les sprites appliquent respectivement 35 % et 50 % d’opacité.

## Phalène lunaire

Codex a dessiné `assets/redessine/phalene-lunaire.svg` pour ce jeu à la demande
de David. Le lapin ailé n’a qu’une pose. Son cadre reste disponible dans
`m02-creatures`. La phalène reprend le pivot bas et le cadre de 96 × 96 pixels.
Les 37 couleurs de `assets/source/phalene.decoupe.json` sont des échantillons
RVB exacts des PNG du lapin ailé, de la chauve-souris, de l’oiseau doré et du
dragon violet. La table décrit aussi les retouches de la miniature de carte,
en coordonnées de la moitié gauche, reproduites en miroir.

L’entrée de `tools/assets/chaine.json` associe le générateur et son empreinte au dessin, au manifeste, au PNG de référence et au WebP livré. Le contrôle automatisé compare les pixels du cadre, la palette et les empreintes des fichiers. Le champ historique `planche` de la table de découpe désigne ici le SVG du jeu.

Depuis la racine, `python3 tools/assets/phalene.py` reconstruit les deux cadres,
les manifestes, la provenance, les empreintes et le verrou. Le plafond de poids
reste contrôlé séparément par `npm run assets:check`. Pour comparer les deux
rendus aux planches originales, définir `PLANCHES` et lancer
`python3 tools/assets/phalene.py --controle /tmp/phalene-controle.png`.
