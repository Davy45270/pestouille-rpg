# Architecture

## Workspaces et responsabilités

| Workspace npm | Responsabilité | Dépendances internes |
| --- | --- | --- |
| [core](../packages/core/) | Types, événements, xoshiro128**, empreintes | — |
| [characters](../packages/characters/) | Progression, statistiques, métiers | core |
| [creatures](../packages/creatures/) | Recrutement, évolution | core, characters |
| [combat](../packages/combat/) | Réducteur, boss, IA, API de combat | core, characters, creatures |
| [quests](../packages/quests/) | Machine à états de quête | core |
| [inventory](../packages/inventory/) | Objets, économie, récompenses | core |
| [world](../packages/world/) | Transitions, cartes, collisions, énigmes | core, quests (types d’objectifs) |
| [solver](../packages/solver/) | Simulation des rencontres | core, combat |
| [engine](../packages/engine/) | Composition d’une partie, instantanés, rejeu et façade publique | Les huit paquets métier ci-dessus |
| [content](../packages/content/) | Chargement et validation JSON Schema et références | engine |
| [renderer-phaser](../packages/renderer-phaser/) | Adaptateur Phaser 4 et projections visuelles | engine |
| [assets-pipeline](../packages/assets-pipeline/) | Validation des exports graphiques en CLI | — |
| [web](../apps/web/) | Entrées clavier, tactile et manette, PWA et stockage IndexedDB | engine, content, renderer-phaser, world |

Le DAT nomme les domaines `characters` et `creatures`. Ils hébergent respectivement la progression
et le recrutement nommés dans le slice. Chaque workspace expose ses points d’entrée dans son manifeste npm.
Le sens des imports est contrôlé par [architecture.test.ts](../tests/unit/architecture.test.ts). Ajv reste dans
`content`, et Phaser dans `renderer-phaser`.

## Commandes et données

```text
clavier, bouton tactile, manette → GameAction → step(état, contenu, commande)
                                                 │
                     ┌────────── état, lignes et événements ──────────┐
                     ▼                                                 ▼
               projections et rendu                          serialize → IndexedDB
```

`step` valide les déplacements, actions et cibles avant application. Le combat consomme le RNG sérialisé
dans l’état. L’adaptateur charge le contenu avant de créer la scène et lui passe les données à projeter.
Le jeu embarque ses données et conserve localement l’état complet. Les projections de la scène et du journal
lisent l’état et les événements. [Le test d’intégration](../tests/integration/commande-locale.ts) exerce
ces interfaces et la reprise depuis IndexedDB.

Les schémas du contenu et le [contrat de production](../contracts/factory_request.schema.json) valident des
données déclaratives. La chaîne de découpe et d’export reste dans [tools/assets/](../tools/assets/). Le paquet de validation
est réservé aux outils de développement. Le script `npm run assets:check` en appelle l’API.

## Chaîne de qualité

Le pipeline `checks` précède `e2e`. Les étapes sont listées dans leur ordre d’exécution.

| Étape | Porte | Ce qui est vérifié |
|---|---|---|
| npm ci | | installation du lockfile |
| lint, typecheck | | oxlint, ESLint (dont aucun `eval`), TypeScript strict |
| G1 contrats et schémas | G1 | contenu, schémas, contrat `factory_request` |
| unitaires, propriétés, replays golden | | Vitest, fast-check, rejeux versionnés de `tests/fixtures/golden/` |
| G2 moteur et déterminisme | G2 | couverture de branches cœur/combat/quêtes ≥ 95 %, scénarios d'acceptation P0 |
| G4 niveau atteignable et équilibrage | G4 | graphe du monde, bot de parcours, simulations de 1 000 combats |
| build | | build reconstruit deux fois, empreintes identiques |
| G3 atlas | G3 | atlas Aseprite complet pour les entités du parcours |
| ressources graphiques | | contrôle des empreintes, cadres, alpha, provenance et budgets |
| G6 budget et CSP | G6 | tailles de `dist/`, CSP stricte de `dist/index.html` |
| SBOM | | `sbom/` à jour avec `package-lock.json` |
| G0 provenance et licences | G0 | licence identifiée et compatible pour chaque dépendance |
| vulnérabilités | | `npm audit` avec exceptions datées |
| secrets | | gitleaks sur l’historique, le SBOM et le build |
| secrets, contre-épreuve | | vérification du détecteur avec une chaîne factice |
| G5 démarrage sous CSP | G5 | préparation des polices, installation, build puis démarrage clavier |
| G5 e2e et captures | G5 | Playwright au clavier et au doigt, hors ligne, captures |

G7, la validation finale, est humaine. Les choix d'outillage sont dans [adr/](adr/), les composants réutilisés
dans [reuse-decisions/](reuse-decisions/).
