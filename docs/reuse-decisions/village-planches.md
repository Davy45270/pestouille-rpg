# Rendu du village tiré des planches

## Candidats

| Candidat | Licence | Évaluation |
| --- | --- | --- |
| Fond statique et sprites de la scène actuelle | MIT pour le code, licence privée de David Sevin pour les images | Les sprites et la caméra sont réutilisables. Le fond statique ne suit pas les cases de collision et demande un agrandissement. |
| Sprites de sol et de décor Phaser, objets Tiled pour les repères | MIT pour Phaser et le code de lecture, licence privée de David Sevin pour les images | Le sol, les repères et les collisions partagent la même grille. Chaque sprite garde son cadre et sa profondeur. |

## Choix

Le village utilise la seconde solution et reprend le déplacement du moteur et le suivi de caméra existants. Les façades sont placées dans les coordonnées de la grille. Le calque de collision reste éditable et un test recoupe ses cases avec l’alpha livré.

## Tests de qualification

- `tests/unit/village-collisions.test.ts` compare le calque de collision aux cadres livrés.
- `tests/unit/web-assets.test.ts` vérifie la provenance des atlas et le rendu par sprites.
- `tests/e2e/village-v2.spec.ts` vérifie le sol, la lisière et les échelles du village.

## Pavage des allées

| Candidat | Licence | Évaluation |
| --- | --- | --- |
| Superposer les cadres `dalle-carree` de l’atlas existant | Licence privée de David Sevin | Le détourage en losange demande des recouvrements pour couvrir la grille carrée. |
| Reprendre la génération de texture du champ d’herbe avec la palette de `dalle-carree` | MIT pour le code, licence privée de David Sevin pour le dessin dérivé | Un sprite opaque par case couvre la grille, avec des joints périodiques qui se raccordent. |

Le pavage reprend la génération en scène et utilise des sprites à la taille native de la case.
