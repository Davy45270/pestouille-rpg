# Lot 24 · Chargement public des tuiles

Phaser charge `public/assets/cartes/tuiles.png` via `assetUrl`. La découpe produit cette copie en même temps que le PNG de référence utilisé par Tiled. La découpe rejouée depuis la planche de David a produit les mêmes octets que la référence versionnée. Le PNG du build est identique à cette référence et figure dans le précache du service worker.

| Vérification | Extrait de sortie |
| --- | --- |
| `npx vitest run tests/unit/architecture.test.ts` | `1 passed (1)` fichier, `4 passed (4)` tests |
| Tests nommés des cartes, du rendu et des assets, plus la garde de marque | `10 passed (10)` fichiers, `93 passed \| 1 expected fail (94)` tests |
| `npm run assets:check` | Atlas, transparence, provenance, empreintes et budget vérifiés. |
| `npm run build` | `✓ built in 1.67s`, `precache 70 entries (3840.12 KiB)`. Vite signale un chunk supérieur à 2 000 kB. |
| `npx vitest run --config vitest.ci.config.ts tests/ci/dist.test.ts --reporter=verbose` | `4 passed (4)`. Dist de 3 951 947 octets, dont 2 176 450 de scripts et 1 689 682 d’images. |

Fichiers unitaires ciblés en plus de l’architecture, sous `tests/unit/` avec le suffixe `.test.ts` : `cartes-tiled`, `web-assets`, `sprites-branchement`, `habillage`, `assets-chaine`, `lot13-preuves`, `preuves-outillage`, `preuves-a-coder`, `rythme-joueur`, `brand-guard`.
