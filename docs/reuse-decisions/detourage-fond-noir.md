# Détourage des animations de Pestouille

## Besoin

Les trois PNG de David doivent conserver les silhouettes, les petits effets et un
pivot bas commun. La face possède un alpha doux avec des résidus faibles autour
du sujet. Le dos présente un voile d’alpha. Le profil présente un fond noir
opaque et un quadrillage orange.

## Candidats

| Candidat | Licence | Constat |
|---|---|---|
| Pillow et canal alpha de la planche | HPND | Préserve les valeurs de transparence de la face et permet de masquer le voile du dos avant le rééchantillonnage. |
| Mode `noir-jpeg` de la chaîne et Pillow | MIT et HPND | Le seuil de luminosité, avec conservation de l’encre enfermée, convient à la planche de profil sur fond noir. |
| rembg, déjà utilisé par la chaîne | MIT pour le logiciel | Un masque estimé peut perdre de petits effets et ferait double emploi avec l’alpha de la face. |

## Choix

La face utilise `alpha`. Le support est délimité par les pixels à 64/255 ou
plus, étendu de deux pixels. Dans ce support, la chaîne conserve l’alpha de la
planche, y compris ses franges. Hors support, elle annule l’alpha. Après la
projection BOX, la retouche déclarée `alpha_plein: 250` porte à 255 les alphas
d’au moins 250. Le RVB et les alphas inférieurs à 250 sont conservés.
La chaîne inscrit cette transformation et son seuil dans les manifestes et
dans la provenance de chaque cadre. Les bandes
du quadrillage sont exclues des boîtes.

Le dos utilise `alpha` avec `seuil_alpha: 96` (37,65 %). Sur la planche entière,
42,72 % des pixels atteignent 13/255, 19,92 % atteignent 64, 19,46 % atteignent
80, 19,24 % atteignent 96 et 19,04 % atteignent 112. Le seuil 96 se place après
la chute due au voile et conserve les effets. Après réduction BOX, la chaîne
garde la couverture majoritaire, enlève les pixels quasi noirs du bord et les
points isolés. Le WebP livré du dos a uniquement des alphas 0 et 255.

Le profil réutilise `noir-jpeg` avec les bandes orange mesurées dans le PNG.
La chaîne rejette les boîtes qui touchent une bande déclarée. Les trois
planches partagent la projection BOX avec alpha, le pivot bas et une hauteur
de corps de 45 à 46 px sur des cadres de 64×64. La face prend 46 px pour
conserver l’aire malgré le bord doux. La deuxième image de marche du dos
prend aussi 46 px pour conserver son aire.

## Tests de qualification

`tests/unit/assets-chaine.test.ts` compare les 57 silhouettes aux projections
des PNG et aux aires livrées avec les anciens JPEG (tolérance de 5 %), vérifie
les boîtes par rapport aux bandes déclarées et borne le bord quasi noir à 2 %.
Le test contrôle également le voile du dos, l’alpha doux de la face et la présence
des pupilles et des effets. `tests/unit/assets-planches.test.ts` compare les
couleurs des cadres aux empreintes des PNG avant compression.
