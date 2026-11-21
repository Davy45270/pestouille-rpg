# Habillage adaptatif des écrans

## Candidats

| Candidat | Licence | Application |
|---|---|---|
| Panneau DOM de Pestouille et fonction `spriteImage` | MIT, illustrations de David sous CC BY 4.0 | Conserve les commandes, leurs noms accessibles et la restauration du focus. CSS Grid place les portraits, les jauges et les panneaux. |
| Rendu des contrôles dans Phaser | MIT | Le canevas sait placer les combattants. Les contrôles et les textes nécessiteraient un second arbre accessible et une gestion de focus supplémentaire. |

## Choix

Le panneau DOM reste le point d'entrée de l'interface. Phaser reçoit uniquement la nouvelle géométrie du combat.
Les images manquantes sont découpées avec la chaîne existante et les libellés restent du texte HTML.

## Tests de qualification

- `tests/unit/habillage.test.ts` calcule les dimensions, l’échelle et le contraste.
- `tests/unit/dialogue-interface.test.ts` vérifie le portrait et le nom produits par le DOM.
