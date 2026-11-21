# Provenance des illustrations

Les planches de référence sont les six PNG et les trois JPEG attribués à David Sevin dans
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

Les tables `pestouille-south` (face), `pestouille-north` (dos) et `pestouille-east` (profil droit) décrivent chacune
19 découpes JPEG sous la même licence que la planche 02. Les boîtes incluent le
souffle et les petits effets. Le détourage retire le fond noir accessible depuis
l’extérieur, conserve les pupilles et les plis fermés, puis réduit en tenant
compte de l’alpha. Les boîtes de profil excluent le quadrillage brun. Les trois atlas sont encodés en WebP sans perte pour préserver
le contour après le détourage.

La cellule commune fait 64×64 et le corps fait environ 45 pixels à cette échelle.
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
