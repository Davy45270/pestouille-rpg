# 0008 — CSP injectée au build

- Date : 2026-11-19
- Statut : acceptée

## Contexte

La spécification exige une CSP stricte. Le serveur de développement de Vite injecte des styles en ligne qu'une CSP
`style-src 'self'` bloquerait. Le chargeur de Phaser crée des URL `blob:` pour les textures.

## Décision

`csp.ts` définit la politique et un greffon Vite l'injecte en `<meta>` en tête de `dist/index.html`, au build
seulement : `default-src 'self'`, `script-src 'self'`, aucun `unsafe-*`, `object-src 'none'`, `base-uri 'none'`,
`img-src` et `connect-src` limités à `'self'`, `data:` et `blob:`. `tests/ci/dist.test.ts` vérifie le fichier
construit.

## Conséquences

Le développement local n'a pas de CSP ; la prévisualisation et les e2e tournent sur le build, avec CSP.
