# Provenance des illustrations

Les planches de référence sont les six PNG et les deux JPEG attribués à David Sevin dans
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
`assets/manifests/`), `--script-param cutouts=...` (dossier des cadres),
`--script-param sortie=...` (chemin du projet) et
`--script tools/assets/projet-animation.lua`.

Les tables `pestouille-south` (face) et `pestouille-north` (dos) décrivent chacune
19 découpes JPEG sous la même licence que la planche 02. Les boîtes incluent le
souffle et les petits effets. Le détourage retire le fond noir accessible depuis
l’extérieur, conserve les pupilles et les plis fermés, puis réduit en tenant
compte de l’alpha. Les deux atlas sont encodés en WebP sans perte pour préserver
le contour après le détourage.

Échelle de la planche 02, pas 32×32 : décision HL&#45;537 7-3150. La cellule
commune fait 64×64 et le corps fait environ 45 pixels à cette échelle. Les
cadres de profil existants sont ramenés à cette hauteur au rendu (45/60 de
leur hauteur opaque nominale). Le pivot de rendu est (0,5 ; 1). Le manifeste
`p02-pestouille` relie les quatre directions à leurs atlas et déclare le miroir
de `east` pour `west`.

Chaque atlas de référence dans `assets/export/` accompagne son PNG du JSON
de cadres et d’une copie du manifeste de build. La chaîne les écrit ensemble.
Les copies distribuées sont le WebP et son JSON de cadres dans `public/assets/`.

Les licences de l’outillage local sont celles des distributions utilisées.

| Outil | Licence | Fonction |
| --- | --- | --- |
| Aseprite | EULA Aseprite | Projet éditable et atlas |
| ImageMagick | ImageMagick | Découpe et normalisation |
| Pillow | HPND | Détourage et mise à l’échelle des JPEG noirs |
| rembg | MIT | Détourage |
| oxipng | MIT | Optimisation PNG |
| cwebp | BSD-3-Clause | Encodage WebP |
| SVGO | MIT | Optimisation des SVG redessinés |
| librsvg | LGPL-2.1-or-later | Rastérisation des SVG redessinés |

L’EULA d’Aseprite limite la redistribution de l’éditeur compilé. Les
projets et exports illustrés relèvent de [l’avis des ressources](../../LICENSE-ASSETS.md).
Les outils sont utilisés en production des ressources, hors des dépendances
d’exécution du jeu.
