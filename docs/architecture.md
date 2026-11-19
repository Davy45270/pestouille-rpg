# Architecture

## Vue d'ensemble

```
content/*.json ──► packages/content (schémas, validation) ──► GameData
                                                         │
commande joueur ──► web/ (Phaser 4) ──► packages/engine : step(state, data, action) ──► état + événements
                         ▲                                                              │
                         └──────────── projection, rendu, sauvegarde IndexedDB ◄────────┘
```

- **`packages/engine`** : le moteur métier, pur et déterministe. Aucun accès au DOM, à l'heure ou à
  `Math.random` (règles oxlint). Le hasard est un état xoshiro128** explicite, sérialisé avec la partie.
  Mêmes graine, règles et commandes ⇒ mêmes événements et même empreinte d'état : c'est la base du rejeu.
- **`packages/content`** : schémas JSON (brouillon 2020-12, propriétés inconnues refusées) et références
  croisées. Seule dépendance d'exécution du métier : Ajv.
- **`web/`** : adaptateur Phaser 4 et DOM. Il ne contient aucune règle : il traduit les entrées en commandes,
  projette l'état et persiste les instantanés. PWA hors ligne (`vite-plugin-pwa`).
- **`contracts/`** : contrats JSON échangés avec l'outillage externe de production de contenu, validés strictement.

## Chaîne de qualité

Woodpecker, dans l'ordre de la stratégie de tests :

| Étape | Porte | Ce qui est vérifié |
|---|---|---|
| lint, typecheck | | oxlint, ESLint (dont aucun `eval`), TypeScript strict |
| G1 contrats et schémas | G1 | contenu, schémas, contrat `factory_request` |
| unitaires, propriétés, replays golden | | Vitest, fast-check, rejeux versionnés de `tests/fixtures/golden/` |
| G2 moteur et déterminisme | G2 | couverture de branches cœur/combat/quêtes ≥ 95 %, scénarios d'acceptation P0 |
| G4 niveau atteignable et équilibrage | G4 | graphe du monde, bot de parcours, simulations de 1 000 combats |
| build | | build reconstruit deux fois, empreintes identiques |
| G3 atlas | G3 | atlas Aseprite complet pour les entités du parcours |
| G6 budget et CSP | G6 | tailles de `dist/`, CSP stricte de `dist/index.html` |
| SBOM | | `sbom/` à jour avec `package-lock.json` |
| G0 provenance et licences | G0 | licence identifiée et compatible pour chaque dépendance |
| vulnérabilités, secrets | | `npm audit` avec exceptions datées, gitleaks et sa contre-épreuve |
| e2e (`e2e.yml`) | G5 | Playwright au clavier et au doigt, hors ligne, captures |

G7, la validation finale, est humaine. Les choix d'outillage sont dans [adr/](adr/), les composants réutilisés
dans [reuse-decisions/](reuse-decisions/).
