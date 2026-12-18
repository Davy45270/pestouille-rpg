# 0007 — Ordre des portes G0–G6 dans le pipeline

- Date : 2026-11-19
- Statut : acceptée

## Contexte

La stratégie de tests impose l'ordre lint → typecheck → schémas → unitaires → propriétés → replays golden → build
→ smoke Playwright → licences et taille. Les portes de la chaîne de production sont numérotées G0 (provenance et
licences) à G7 (validation humaine).

## Décision

- L'ordre de la stratégie de tests prime ; chaque porte est une étape nommée à sa place : G1 avec les schémas,
  G2 après les replays golden (couverture fusionnée et scénarios P0), G4 avec la simulation, G3 et G6 après le
  build, G0 avec les scans, G5 dans `e2e.yml`.
- Dans `checks.yml`, après `npm ci`, chaque étape tourne même si une précédente a échoué.
  G0 détecte les problèmes de licence avant de lancer un navigateur.
- `e2e.yml` dépend du succès de `checks.yml`. Juste après le smoke G5 sous CSP, une seule étape rejoue
  `npm run check:licenses` et `npm run assets:check` (dont le budget de taille) avant les e2e sélectionnés.
  Elle réutilise les dépendances installées pour le smoke.
- La couverture est mesurée sur les suites schémas, unitaires, propriétés et golden, fusionnées, avec un seuil de
  95 % de branches sur le cœur, le combat et les quêtes.

## Conséquences

Le pipeline affiche les échecs de toutes les portes de `checks.yml`. Dans `e2e.yml`, un échec du smoke
ou des contrôles qui le suivent arrête le pipeline avant les captures.
