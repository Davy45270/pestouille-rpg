# Générateur de cartes d'exploration

## Besoin

Produire des variantes des cartes d'exploration, apprises des cartes Tiled du jeu, déterministes par graine, avec un
chemin garanti entre l'arrivée du groupe et ses repères, puis les faire juger par le moteur du jeu.

## Candidats

| Candidat | Licence | Ce qu'il apporte | Limite |
| --- | --- | --- | --- |
| [Sturgeon](https://github.com/crowdgames/sturgeon-pub) | MIT | apprend les motifs d'exemples, prouve l'atteignabilité par un solveur SAT, contraintes de cases fixes, déterministe par graine | outil Python hors du build, lancé à la main |
| [WaveFunctionCollapse](https://github.com/mxgmn/WaveFunctionCollapse) | MIT | apprend d'un exemple | aucune garantie de jouabilité |
| [python-tcod](https://github.com/libtcod/python-tcod) `tcod.bsp` | BSD (2 clauses) | découpage en pièces déterministe | n'apprend rien des cartes du jeu |
| Générateur écrit pour le jeu | — | — | réécrit ce qui existe |

## Choix

Sturgeon, lancé par `tools/cartes/sturgeon.py` (`STURGEON=<clone>`), hors du jeu : aucune dépendance d'exécution n'est
ajoutée. Les cartes produites sont versionnées en Tiled JSON (`content/cartes-generees/*.tmj`), avec la graine et la
version de Sturgeon. Le juge reste le moteur du jeu (`appliquerCarte`, `npm run test:levels`). Sans clone de Sturgeon,
le script s'arrête : il n'existe pas de générateur de repli.

## Tests de qualification

`tests/unit/cartes-generees.test.ts` (`npm run test:levels`) : au moins trois cartes portant graine et version de
Sturgeon, chacune acceptée par le moteur avec un aller-retour Tiled sans perte, toutes différentes ; témoins refusés
(lieu emmuré, case fixe modifiée). `tests/e2e/editeur-cartes.spec.ts` : case touchée, « Jouer », la partie démarre sur
cette carte (390×844, au doigt).
