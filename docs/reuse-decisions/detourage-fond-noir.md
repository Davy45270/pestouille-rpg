# Détourage des animations sur JPEG noir

| Candidat | Licence | Décision |
|---|---|---|
| `fond` de la chaîne existante et Pillow | MIT pour la chaîne, HPND pour Pillow | Réutiliser la chaîne. Mesurer la luminosité maximale avant le rééchantillonnage et traiter aussi les trous entre les membres. |
| `lueur` de la chaîne existante | MIT | Sa limite de 15 % de la tache principale supprimerait les étincelles, la spirale et les traits. |
| rembg déjà utilisé par la chaîne | MIT pour le logiciel | Le masque de segmentation vise principalement le corps. Le fond noir connu permet une recette déterministe qui garde aussi les effets isolés. |

Le test sur le WebP livré mesure le bord sombre et compare les aires à un seuil indépendant sur le JPEG.
