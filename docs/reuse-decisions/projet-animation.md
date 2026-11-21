# Projet d’animation éditable

## Candidats

| Candidat | Licence | Usage |
|---|---|---|
| Lua dans le mode batch d’Aseprite | Licence d’Aseprite pour l’éditeur, MIT pour le script du dépôt | Ouvre les PNG de la découpe et écrit le format natif avec calques et tags |
| Réencodage du format natif dans un outil maison | MIT pour le code du dépôt | Implique de maintenir un encodeur et son format binaire |

## Choix

Utiliser le mode batch d’Aseprite déjà employé pour l’export. Chaque animation
du manifeste reçoit un calque, un tag et ses durées. Les images viennent
des détourages de la chaîne. Le projet éditable est conservé hors du build.

## Tests de qualification

`tests/unit/preuves-socle.test.ts` contrôle les calques, les tags et les durées
du projet binaire versionné sur la CI sans dépendre de l’éditeur.
