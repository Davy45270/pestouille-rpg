# Avis

Pestouille RPG — Les Chroniques des Sept Flammes
Copyright (c) 2026 David Sevin

- **Code** (tout fichier source, script, test et configuration) : licence MIT, voir [LICENSE](LICENSE) et
  [LICENSES/MIT.txt](LICENSES/MIT.txt).
- **Images** (planches, sprites, atlas, icônes, tuiles et redessins) sous
  [`LicenseRef-David-Prive-Tous-Droits-Reserves`](LICENSES/LicenseRef-David-Prive-Tous-Droits-Reserves.txt).
  La provenance et le périmètre sont décrits dans [LICENSE-ASSETS.md](LICENSE-ASSETS.md).
- **Textes et données de jeu** (`content/`) : originaux, sous licence MIT avec le code.

## Composants tiers embarqués dans le build

La liste exacte, avec versions, licences et empreintes, est le SBOM [sbom/pestouille-rpg.cdx.json](sbom/pestouille-rpg.cdx.json).
Au moment de son écriture : Phaser (MIT), eventemitter3 (MIT), Ajv (MIT) et ses dépendances fast-deep-equal (MIT),
fast-uri (BSD-3-Clause), json-schema-traverse (MIT), require-from-string (MIT). Les outils de développement ne sont
pas embarqués ; leurs licences sont contrôlées par `npm run check:licenses`.

Un seul asset tiers : la police **Nunito** (The Nunito Project Authors, SIL Open Font License 1.1, voir
[LICENSES/OFL-1.1.txt](LICENSES/OFL-1.1.txt)), sous-ensemble latin en woff2 (400 et 700), repris tel quel de
`@fontsource/nunito` 5.3.0 dans `apps/web/polices/`. Aucune marque ni personnage d'une autre œuvre.
