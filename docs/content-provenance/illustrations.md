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

Le premier cercle du village utilise vingt planches PNG de David Sevin datées du
21 novembre 2026. Elles fournissent sept bâtiments et accès, onze cadres de
mobilier de la place et douze animations de quatre cadres. L’inventaire
`assets/provenance.json` donne la planche, son empreinte et la recette de chaque
cadre. Les 100 fichiers publics et de référence figurent dans
`assets/liste-assets.json`. Les 66 cadres sont couverts par les relevés de couleur
de `tests/assets/empreintes-planches.json`. Le sol reprend les tuiles existantes
de la planche 02.
