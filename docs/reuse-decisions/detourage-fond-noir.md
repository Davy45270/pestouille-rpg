# Décision de réutilisation : détourage des animations de Pestouille sur JPEG noir

## Besoin

Les poses de face et de dos de Pestouille (HL-541, 38 images) sont livrées par David en JPEG sur fond noir. Il faut les
détourer sans manger le contour brun foncé du dragon, sans laisser de halo sombre (fond ou artefacts JPEG) et en
gardant les petits effets isolés (souffle, étoile, spirale, traits).

## Candidats

| Candidat | Licence | Constat |
|---|---|---|
| `fond` de la chaîne existante et Pillow | MIT pour la chaîne, HPND pour Pillow | Réutilisable : mesurer la luminosité maximale avant le rééchantillonnage et traiter aussi les trous entre les membres. |
| `lueur` de la chaîne existante | MIT | Sa limite de 15 % de la tache principale supprimerait les étincelles, la spirale et les traits. |
| rembg, déjà utilisé par la chaîne | MIT pour le logiciel | Le masque de segmentation vise surtout le corps ; le fond noir connu permet une recette déterministe qui garde aussi les effets isolés. |

## Choix

Le mode `noir-jpeg` de `tools/assets/decouper.py`, construit sur la chaîne existante (`fond`) et Pillow, sans nouvelle
dépendance. Les WebP de ces atlas sont encodés strictement sans perte (`-near_lossless 100`).

## Tests de qualification

`tests/unit/assets-chaine.test.ts` : « JPEG noir : les 38 cadres gardent leur silhouette à 5 % près et ont au plus 2 % de
bord opaque quasi noir », mesuré sur le WebP livré et comparé à un seuil indépendant sur le JPEG.
