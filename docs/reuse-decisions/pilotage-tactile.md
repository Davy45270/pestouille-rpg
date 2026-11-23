# Pilotage tactile

## Candidats

| Candidat | Licence | Décision |
| --- | --- | --- |
| Pointer Events du navigateur | Standard W3C, sans dépendance | Retenu : capturer le doigt sur la scène, même sémantique pour le toucher et la souris. |
| Gestionnaire d’entrées de Phaser | MIT | Réutilisé pour la caméra et les cadres de sprites lors du ciblage ; pas pour les gestes. |
| Bibliothèque de gestes (type Hammer.js) | MIT | Écartée : deux gestes seulement (toucher, glisser), une dépendance de plus pour rien. |
| Solveurs de grille du dépôt | MIT | Réutilisés : `gridRoute` pour les lieux, `solveMap` pour les cases libres et les sorties. |

## Choix

Toucher une case : le groupe y va par le plus court chemin. Garder le doigt posé et glisser : joystick invisible né
sous le doigt, la marche continue tant que le doigt reste posé, au-delà d’un seuil de 24 px. Toucher un lieu où l’on
n’est pas : y aller ; toucher le lieu où l’on se tient : action contextuelle. En combat, toucher un ennemi le vise.
Le repère de la case touchée est dessiné par l’habillage, la vue ne dessinant que des sprites.

## Tests de qualification

`tests/unit/gestes.test.ts`, `tests/unit/pilotage.test.ts` et `tests/e2e/doigt.spec.ts`.
