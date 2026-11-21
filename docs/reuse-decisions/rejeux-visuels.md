# Rejeux visuels

## Besoin

Prouver quels cadres livrés apparaissent au cours d’une partie, sur bureau et sur téléphone.

## Candidats

| Candidat | Licence | Application |
| --- | --- | --- |
| Journal de partie, moteur de rejeu et panneau du jeu | MIT pour le code | Restitue l’état de la partie et affiche les contrôles et illustrations utilisés en jeu. |
| Fixtures de la scène de test et montage Phaser | MIT pour le code et Phaser | Isole les textures pour comparer leur rendu et leurs dimensions dans une scène dédiée. |

## Choix

Le rejeu du journal réutilise les écrans du jeu. Les variantes ouvrent les fiches existantes, positionnent leur défilement et affichent les transitions du moteur.

## Tests de qualification

`tests/e2e/rejeux-assets.spec.ts` vérifie l’union des cadres demandés et leur visibilité pour chaque rejeu aux deux formats.
`tests/unit/cadres-animation.test.ts` contrôle le relevé d’une animation en cours, arrêtée ou en pause, ainsi que l’exclusion des sprites masqués ou hors caméra.
