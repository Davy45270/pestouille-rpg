# Village en tuiles

## Candidats

| Candidat | Licence | Évaluation |
|---|---|---|
| Phaser Tilemaps | MIT | Lit le calque sol Tiled et fournit la projection de la grille. |
| Sprites Phaser par case | MIT | Utilisés dans le temple. Un objet de scène par case duplique le placement défini dans Tiled. |
| Pillow | HPND | Réutilise le calcul de palette de l’étude, compose les transitions en mémoire et écrit les PNG sous Python isolé. |
| ImageMagick | ImageMagick License | Déjà utilisé par la chaîne des planches. Fournit le redimensionnement et la réduction de palette. |

## Choix

Phaser Tilemaps dessine le sol. Les objets, triés par leur pied, et les personnages utilisent des sprites Phaser à leur taille native. Le générateur Pillow réduit les sprites des atlas de référence et compose le sol à partir des échantillons versionnés. La provenance indique la planche, la boîte de chaque échantillon et son empreinte. Le calque « objets » contient les emprises et le calque « décors » les positions d’affichage. Le générateur dérive le terrain de base des tuiles impraticables et exporte les emprises pour la compilation du plan. Le plan compilé doit coïncider avec le calque Tiled de collisions.

## Tests de qualification

- `tests/unit/tuiles-tailles.test.ts` vérifie la hauteur déclarée des personnages.
- `tests/unit/tuiles-emprises.test.ts` vérifie les collisions dérivées des pieds et de l’eau.
- `tests/unit/web-assets.test.ts` vérifie les manifestes, la provenance et les empreintes des ressources.
