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
- Après `npm ci`, chaque étape tourne même si une précédente a échoué, pour que chaque porte rende son verdict ;
  le pipeline reste rouge. Les e2e dépendent des contrôles.
- La couverture est mesurée sur les suites schémas, unitaires, propriétés et golden, fusionnées, avec un seuil de
  95 % de branches sur le cœur, le combat et les quêtes.

## Conséquences

Un pipeline rouge montre toutes les portes en échec d'un coup au lieu de la première seulement.
