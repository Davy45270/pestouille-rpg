# 0001 — CI Woodpecker, commits sur `main`

- Date : 2026-11-19
- Statut : acceptée

## Contexte

La spécification de la chaîne de production cite une CI GitLab et des branches protégées avec PR. Les autres jeux
du mainteneur partagent une chaîne commune : npm, Phaser 4, Woodpecker auto-hébergé, Renovate, commits sur `main`.

## Décision

- CI : Woodpecker, `.woodpecker/checks.yml` puis `.woodpecker/e2e.yml`, sur un agent Linux sans affichage.
- Pas de GitLab CI, pas de GitHub Actions, pas de Dependabot (Renovate suit les dépendances).
- Commits sur `main`, sans PR obligatoire. La barrière est la CI : rien n'est publié tant qu'une porte est rouge.
- Lint : oxlint et ESLint. Pas de Prettier.

## Conséquences

Le contrôle « pas de fusion si une porte est rouge » devient « pas de publication si le pipeline est rouge ». La
publication refuse un commit dont le pipeline n'est pas vert.
