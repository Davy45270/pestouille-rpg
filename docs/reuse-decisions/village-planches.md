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
| Découper la place à droite du sage dans le dialogue de Maquette_01 | Même licence que la planche de David | Deux rangées décalées, joints sombres, coins arrondis et reflets. La rue de la vue générale et celle d’Elements_03 ont un grain plus fin. Planche_02 ne donne pas de carré équivalent dégagé. |

Le dialogue fournit deux pas de 16 pixels en largeur et deux rangs de 11 et 12 pixels entre les joints vers y = 719, 731 et 742. La fenêtre de 32 × 23 en (838, 725) couvre donc quatre pierres par case après réduction Lanczos à 16 × 16. Un décalage circulaire horizontal de deux pixels place la coupe dans les pierres. Les bords opposés partagent leur intensité moyenne. Deux miroirs locaux et une modulation des tons clairs varient les pierres sans déplacer ces bords. Six couleurs relevées dans cette fenêtre séparent ombre, joints, pierre et reflet sans tramage.

Le dialogue ne montre pas de transition dégagée avec l’herbe à cette échelle. Les fleurs et le mobilier masquent les bords. Le générateur reprend les masques de voisinage du village, arrondit les coins et conserve les joints de la découpe jusqu’au liseré d’ombre.

Le test compare la luminance relative sRGB moyenne des pixels opaques de chaque cadre à celle de chaque pavé plein. Le rapport (sol + 0,05) / (personnage + 0,05) doit atteindre celui du plus clair des anciens pavés générés (0,579). Le plancher de 1,73 correspond au cadre le plus clair sur la moyenne des anciens pavés. Le plafond de 0,62 pour le sol est à mi-chemin entre l’ancien sol (0,572) et la rue délavée (0,663), arrondi au centième.

## Grain de l’herbe

| Candidat | Licence | Évaluation |
| --- | --- | --- |
| Répéter la tuile découpée `village-sol` | CC-BY-SA-4.0 de Davy45270 | Le dessin original revient tous les 16 pixels. |
| Générer un bruit de valeur périodique avec la palette de la tuile | MIT pour le code, CC-BY-SA-4.0 de Davy45270 pour la palette | Le grain se raccorde sur une période de 512 pixels et reste stable entre deux rendus. |

Le rendu génère le bruit dans le module de sol et réutilise le canevas et le
sprite répétitif de Phaser pour couvrir le village et les marges.
