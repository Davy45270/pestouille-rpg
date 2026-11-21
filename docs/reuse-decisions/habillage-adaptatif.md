# Habillage adaptatif des écrans

## Candidats

| Candidat | Licence | Application |
|---|---|---|
| Panneau DOM de Pestouille et fonction `spriteImage` | MIT, illustrations de David sous `LicenseRef-David-Prive-Tous-Droits-Reserves` | Conserve les commandes, leurs noms accessibles et la restauration du focus. CSS Grid place les portraits, les jauges et les panneaux. |
| Rendu des contrôles dans Phaser | MIT | Le canevas sait placer les combattants. Les contrôles et les textes nécessiteraient un second arbre accessible et une gestion de focus supplémentaire. |

## Choix

Le panneau DOM reste le point d'entrée de l'interface. Phaser reçoit uniquement la nouvelle géométrie du combat.
Les images manquantes sont découpées avec la chaîne existante et les libellés restent du texte HTML.

## Tests de qualification

- `tests/unit/habillage.test.ts` calcule les dimensions, l’échelle et le contraste.
- `tests/unit/dialogue-interface.test.ts` vérifie le portrait, le nom et le passage d’une réplique à la suivante.
- `tests/e2e/habillage-mesures.spec.ts` vérifie les boîtes rendues aux trois formats.

Le dialogue avance dans le panneau existant avec un bouton natif. Un élément image charge le portrait
et un cadre de découpe CSS isole la zone utile dans les atlas à plusieurs images. Cette solution réutilise
les atlas hors ligne et permet de vérifier le chargement de l’image. Un rendu des portraits dans le canevas
rendrait ce contrôle et le texte accessible dépendants d’un second affichage.

Le crochet de mesure existant donne accès aux boîtes de rendu Phaser dans les coordonnées de sa caméra.
Le spec les projette dans la boîte du canevas mesurée par le navigateur, puis mesure directement le reste du DOM.
