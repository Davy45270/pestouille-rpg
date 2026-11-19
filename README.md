# Pestouille RPG — Les Chroniques des Sept Flammes

Pestouille, gentil dragon, rassemble les Sept Flammes et des alliés pour délivrer la princesse Églantine du
Seigneur des Brumes. Un RPG solo au tour par tour, hors ligne, avec métiers, créatures à apaiser et quêtes.

## État

Premier jalon : la **tranche verticale** (village, forêt, temple, boss Roncier, première flamme), jouable dans le
navigateur. Le contenu complet de la campagne est une cible, pas un engagement de livraison.

- `packages/engine` compose les règles déterministes des workspaces du [DAT](docs/architecture.md).
- `packages/content` : schémas JSON et validation du contenu.
- `content/` : données du jeu. `contracts/` : contrats JSON échangés avec l'outillage externe.
- `packages/renderer-phaser/` : adaptateur Phaser 4. `apps/web/` : entrées, menus, sauvegarde et PWA hors ligne.
- `tests/unit/` (Vitest, fast-check), `tests/integration/` (flux local), `tests/fixtures/golden/` (replays), `tests/e2e/` (Playwright), `tests/ci/`
  (contrôles du build et du scanner de secrets), `tests/acceptance.json` (40 scénarios d'acceptation).

## Démarrer

Prérequis : Node.js 26 (voir `.nvmrc`) et npm. Linux, macOS ou Windows ; aucune session graphique n'est requise
pour les tests ni pour le build.

```sh
git clone <url-du-dépôt> pestouille-rpg
cd pestouille-rpg
npm ci            # dépendances exactes du package-lock.json
npm test          # tests unitaires, propriétés, replays golden, schémas
npm run build     # vérifie les types et le contenu, puis construit dist/
npm run preview   # sert dist/ sur http://localhost:4173
```

Autres commandes : `npm run lint` (oxlint + ESLint), `npm run typecheck`, `npm run test:e2e` (Playwright, demande
`npx playwright install chromium`), `npm run sbom` (SBOM CycloneDX dans `sbom/`), `npm run check:licenses`,
`npm run check:audit`, `npm run hooks:install` (scan de secrets avant chaque commit).

## Documentation

- [Architecture](docs/architecture.md), [décisions d'architecture](docs/adr/), [décisions de réutilisation](docs/reuse-decisions/)
- [Règles du jeu](docs/game-rules/), [guide de modding](docs/modding.md), [conformité à la spécification](docs/conformite.md)
- [Contribuer](CONTRIBUTING.md), [sécurité](SECURITY.md), [code de conduite](CODE_OF_CONDUCT.md)

## Licence

Code sous licence MIT ([LICENSE](LICENSE)). Images sous CC BY 4.0 ([LICENSE-ASSETS.md](LICENSE-ASSETS.md),
texte dans [LICENSES/](LICENSES/)). Avis et provenance : [NOTICE.md](NOTICE.md).

## Images et atlas

Les illustrations du jeu viennent des planches de David Sevin. Les tables de découpe et les manifestes
sont dans `assets/` et les PNG de référence dans `assets/export/`. Le jeu charge les WebP quasi sans perte
et leurs métadonnées dans `public/assets/`. Pour régénérer les exports, fournir le dossier des planches
via `PLANCHES=/chemin/vers/les/planches python3 tools/assets/decouper.py` dans un espace de travail de
production. La chaîne livre d’abord les atlas dans `public/assets/`. Les atlas PNG sont ensuite
placés dans `assets/export/`. Les planches restent hors dépôt.
`npm run assets:check` vérifie les livrables et leurs empreintes.

## Licences

Le code est sous licence [MIT](LICENSE). Les dessins découpés sont sous licence
[CC BY 4.0](LICENSE-ASSETS.md), avec attribution à David Sevin. La provenance et les licences des autres
éléments graphiques sont indiquées par fichier.
