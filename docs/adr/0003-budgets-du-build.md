# 0003 — Budgets de taille du build

- Date : 2026-11-19
- Statut : acceptée

## Contexte

La porte G6 (budget et performance) n'a pas de chiffre dans la spécification. Au 2026-11-19, `dist/` pèse
1,47 Mo, dont 1,43 Mo de JavaScript (Phaser compris) et moins de 10 Ko d'images.

## Décision

Budgets vérifiés par `tests/ci/dist.test.ts` : 3 Mio pour `dist/` entier, 2 Mio de scripts, 1 Mio d'images. Les
seuils laissent la place aux planches de la campagne sans laisser passer un doublement du bundle.

## Conséquences

Un dépassement fait échouer G6. On relève un budget par une nouvelle décision, chiffres mesurés à l'appui.
