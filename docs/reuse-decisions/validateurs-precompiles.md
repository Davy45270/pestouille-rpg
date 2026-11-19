# Validation JSON sous CSP stricte

## Candidats

| Candidat | Licence | Constat |
|---|---|---|
| AJV standalone | MIT | Produit les validateurs des schémas existants avec les options strictes et les mêmes erreurs. |
| Hyperjump JSON Schema | MIT | Interprète les schémas sans compilation dynamique. Le changement de bibliothèque demanderait de requalifier les diagnostics et les contrats. |

## Choix

AJV standalone réutilise les schémas et la configuration existants. Le générateur s'exécute sous Node et la CI vérifie que le module versionné correspond aux schémas. Le navigateur reçoit les fonctions produites et les petits modules d'exécution qu'elles appellent.

## Tests de qualification

`tests/unit/quest-schema-ajv.test.ts`, `tests/unit/content.test.ts`, `tests/ci/dist.test.ts` et `tests/e2e/demarrage-csp.spec.ts`.
