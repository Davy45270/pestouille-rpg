# Échelle visible de Pestouille

## Besoin

Conserver la hauteur visible et la ligne de base entre les poses de Pestouille.

## Candidats

| Candidat | Licence | Application |
| --- | --- | --- |
| Cadres Phaser et lecture alpha avec Canvas 2D | MIT pour Phaser, API native du navigateur | Calcule l’échelle de chaque cadre livré lors du chargement et la réutilise à chaque changement de pose. |
| Table de mesures produite avec la chaîne d’assets existante | MIT pour le code du dépôt, HPND pour Pillow | Permet le même calcul après chaque export, avec un fichier de mesures supplémentaire à produire et à vérifier. |

## Choix

Le rendu réutilise les cadres et les animations Phaser. La lecture alpha au chargement suit automatiquement les images livrées. La formation réserve les mêmes emplacements et la largeur du dessin reste dans son emplacement.

## Tests de qualification

`tests/e2e/expressions-et-souffle.spec.ts` relève les hauteurs opaques et le rapport aux compagnons.
`tests/e2e/habillage-mesures.spec.ts` contrôle la ligne de base et les écarts entre les silhouettes.
