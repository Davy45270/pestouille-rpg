# Sélection tactile de case

## Candidats

| Candidat | Licence | Portée |
| --- | --- | --- |
| Agrandir la projection Phaser | MIT | Change le champ de vision et le facteur entier des planches |
| Réutiliser les gestes du jeu et un dialogue HTML natif | MIT, dépôt | Conserve le toucher simple |

## Choix

Un appui long ouvre au relâchement un dialogue natif. Les neuf boutons désignent directement les coordonnées voisines, indépendamment des silhouettes.

## Tests de qualification

- `tests/unit/mutants-p8.test.ts` vérifie la distinction entre appui long et glissé.
- `tests/e2e/tuiles-doigt.spec.ts` mesure les cibles et rejoint la case voisine.
