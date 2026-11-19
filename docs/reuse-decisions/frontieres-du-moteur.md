# Frontières entre les paquets du moteur

Le DAT et le slice fixent les domaines. Le moteur et le rendu existants fournissent les implémentations et les scénarios de qualification.

## Candidats

| Candidat | Licence | Évaluation |
| --- | --- | --- |
| Workspaces npm, exports Node et analyse syntaxique TypeScript | MIT pour npm, Apache-2.0 pour TypeScript | Outils déjà épinglés. Les exports fonctionnent dans Node et Vite. Le test peut contrôler aussi les imports de types et les chemins relatifs. |
| dependency-cruiser | MIT | Analyse de graphe spécialisée. Son intégration ajouterait une dépendance de développement et une configuration de résolution à maintenir. |
| Alias TypeScript dans un workspace unique | Apache-2.0 pour TypeScript | Peu de maintenance, mais les alias nécessitent un câblage dans les outils et ne matérialisent pas les packages demandés. |

## Choix

Le projet utilise les workspaces npm, les exports Node et le compilateur TypeScript déjà présent. La façade du moteur conserve l'API utilisée par les parcours existants. La scène Phaser reçoit le contenu depuis le point d'entrée web.

## Tests de qualification

- `tests/unit/architecture.test.ts` contrôle les frontières.
- `tests/unit/golden.test.ts` et `tests/unit/scenarios-p0.test.ts` qualifient le déplacement des règles.
