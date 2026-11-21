# Décision de réutilisation : détourage des animations de Pestouille sur JPEG noir

## Besoin

Les poses de face, de dos et de profil droit de Pestouille (57 images) sont livrées par David en JPEG sur fond noir. Il faut les
détourer sans manger le contour brun foncé du dragon, sans laisser de halo sombre (fond ou artefacts JPEG) et en
gardant les petits effets isolés (souffle, étoile, spirale, traits). La planche de profil comporte un quadrillage
brun qui dépasse le seuil de détourage, par exemple RVB (146, 115, 94) sur un trait vertical.

## Candidats

| Candidat | Licence | Constat |
|---|---|---|
| `fond` de la chaîne existante et Pillow | MIT pour la chaîne, HPND pour Pillow | Réutilisable : mesurer la luminosité maximale avant le rééchantillonnage et traiter aussi les trous entre les membres. |
| `lueur` de la chaîne existante | MIT | Sa limite de 15 % de la tache principale supprimerait les étincelles, la spirale et les traits. |
| rembg, déjà utilisé par la chaîne | MIT pour le logiciel | Le masque de segmentation vise surtout le corps ; le fond noir connu permet une recette déterministe qui garde aussi les effets isolés. |

## Choix

Le mode `noir-jpeg` de `tools/assets/decouper.py`, construit sur la chaîne existante (`fond`) et Pillow, sans nouvelle
dépendance. Les trois tables fixent l’encodage WebP à `-near_lossless 80`. La mesure du lot 23
donne un masque alpha identique à celui du codage sans perte pour chacun des trois atlas.
Pour le profil, `pestouille-east.decoupe.json` déclare les bandes du quadrillage avec une marge pour les
franges JPEG, en coordonnées de la planche. La chaîne rejette les boîtes qui coupent ces bandes avant de
calculer le masque et de réduire les images. Les coordonnées permettent de conserver les bruns du dragon.
Le pivot bas et la hauteur du corps de 45 px sont communs aux trois atlas. Les effets restent dans les boîtes.

## Tests de qualification

`tests/unit/assets-chaine.test.ts` compare les 57 silhouettes au JPEG avec une tolérance de 5 % et limite les
pixels opaques quasi noirs à 2 % du contour. Pour les 19 cadres de profil, le test vérifie aussi les
intersections des boîtes avec les bandes et recherche les teintes relevées sur les traits (±2 par canal RVB)
dans tous les pixels visibles du WebP, contour compris.
