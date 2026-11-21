# Projectile de combat

## Candidats

| Candidat | Licence | Intégration |
| --- | --- | --- |
| Gestionnaire de tweens Phaser | MIT | Utilise les coordonnées et les sprites de la scène. |
| Animations Web | W3C Software and Document License pour la spécification | API native avec calque DOM et conversion des coordonnées de la caméra. |

## Choix

Le tween Phaser suit les sprites de combat, y compris quand la caméra se redimensionne.

## Tests de qualification

- `tests/unit/souffle.test.ts` vérifie la cible et le trajet sur un tour résolu.
- `tests/e2e/expressions-et-souffle.spec.ts` relève le projectile dans la scène.
