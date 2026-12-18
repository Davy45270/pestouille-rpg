# Rendu du village tiré des planches

## Candidats

| Candidat | Licence | Évaluation |
| --- | --- | --- |
| Fond statique et sprites de la scène actuelle | MIT pour le code, CC-BY-SA-4.0 de Davy45270 pour les images | Les sprites et la caméra sont réutilisables. Le fond statique ne suit pas les cases de collision et demande un agrandissement. |
| Sprites de sol et de décor Phaser, objets Tiled pour les repères | MIT pour Phaser et le code de lecture, CC-BY-SA-4.0 de Davy45270 pour les images | Le sol, les repères et les collisions partagent la même grille. Chaque sprite garde son cadre et sa profondeur. |

## Choix

Le village utilise la seconde solution et reprend le déplacement du moteur et le suivi de caméra existants. Les façades sont placées dans les coordonnées de la grille. Le calque de collision reste éditable et un test recoupe ses cases avec l’alpha livré.

## Tests de qualification

- `tests/unit/village-collisions.test.ts` compare le calque de collision aux cadres livrés.
- `tests/unit/web-assets.test.ts` vérifie la provenance des atlas et le rendu par sprites.
- `tests/e2e/village-v2.spec.ts` vérifie le sol, la lisière et les échelles du village.

## Pavage des allées

| Candidat | Licence | Évaluation |
| --- | --- | --- |
| Superposer les cadres `dalle-carree` de l’atlas existant | CC-BY-SA-4.0 de Davy45270 | Le détourage en losange demande des recouvrements pour couvrir la grille carrée. |
| Reprendre la génération de texture du champ d’herbe avec la palette de `dalle-carree` | MIT pour le code, CC-BY-SA-4.0 de Davy45270 pour le dessin dérivé | Un sprite opaque par case couvre la grille, avec des joints périodiques qui se raccordent. |
| Découper la rue au nord de la fontaine dans Maquette_01 | Même licence que la planche de David | Quatre rangées dégagées entre les marches et le passant. |

Le village en tuiles reprend la rue en (207, 396), sur 32 × 30 pixels. La réduction au plus proche voisin conserve les couleurs originales. Deux miroirs varient les allées avant application du masque de bordure. Le test du sol compare chaque pixel hors herbe à la découpe.

## Grain de l’herbe

| Candidat | Licence | Évaluation |
| --- | --- | --- |
| Répéter la tuile découpée `village-sol` | CC-BY-SA-4.0 de Davy45270 | Le dessin original revient tous les 16 pixels. |
| Générer un bruit de valeur périodique avec la palette de la tuile | MIT pour le code, CC-BY-SA-4.0 de Davy45270 pour la palette | Le grain se raccorde sur une période de 512 pixels et reste stable entre deux rendus. |

Le rendu génère le bruit dans le module de sol et réutilise le canevas et le
sprite répétitif de Phaser pour couvrir le village et les marges.
