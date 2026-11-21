# Décision de réutilisation : lint, types et analyse statique

## Besoin

Vérifier le typage strict de tout le code TypeScript, interdire les erreurs courantes et les avertissements dans le
moteur pur comme dans l'interface, et le faire assez vite pour chaque commit et chaque étape de CI.

## Candidats

| Composant | Candidat | Version | Licence | Constat |
|---|---|---|---|---|
| typage | typescript | 6.0.3 | Apache-2.0 | compilateur de référence, `tsc --noEmit` en mode strict |
| typage | @types/node | 26.6.6 | MIT | types de Node pour les scripts et la configuration (Vite, Playwright, outils) |
| lint rapide | oxlint | 1.92.0 | MIT | lint natif très rapide, règles « moteur pur » sans configuration lourde |
| lint rapide | oxlint-tsgolint | 7.0.2006 | MIT | règles d'oxlint qui demandent l'information de type |
| lint complet | eslint | 9.39.5 | MIT | demandé par la spec ; configuration plate `eslint.config.mjs` |
| lint complet | typescript-eslint | 8.73.0 | MIT | analyse TypeScript pour ESLint, règles typées |
| lint complet | Biome | 2 | MIT | lint et formatage en un outil, mais ne remplace pas ESLint que la spec nomme |
| lint complet | TSLint | 6 | Apache-2.0 | abandonné par ses auteurs |

Sources : registre npm et dépôts des projets, consultés le 2026-11-21.

## Choix

`typescript` et `@types/node` pour le typage ; `oxlint` et `oxlint-tsgolint` en premier passage rapide ; `eslint` et
`typescript-eslint` parce que la spec demande ESLint. Les deux lints tournent avec `--max-warnings=0`
(`npm run lint`). Outils de développement uniquement : rien n'est embarqué dans le jeu.

## Risques

Deux lints peuvent diverger sur une même règle : la configuration d'ESLint désactive ce qu'oxlint couvre déjà.
Une montée majeure de TypeScript peut casser `typescript-eslint` : les deux montent ensemble.

## Tests de qualification

`npm run lint` et `npm run typecheck` dans la CI (`tests/unit/ci-pipeline.test.ts`).
