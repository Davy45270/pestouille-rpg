# Inventaire des composants et matrice de réutilisation

| Domaine | Composant du dépôt | Réutilisé | Fiche |
|---|---|---|---|
| commerce et évolution | `packages/engine/src/game.ts` | Inventaire et créatures | [services-du-groupe](services-du-groupe.md) |
| visée tactile | `apps/web/scene-gestes.ts` | Dialogue HTML | [selection-tactile](selection-tactile.md) |
| rendu, entrées | `apps/web/`, `packages/renderer-phaser/` | Phaser 4 | [rendu-et-interface](rendu-et-interface.md), [habillage-adaptatif](habillage-adaptatif.md), [effets-de-scene](effets-de-scene.md) |
| HUD et journal en exploration | `apps/web/ui.ts`, `apps/web/style.css`, `index.html` | Superposition HTML, portraits, jauges et gardes tactiles | [hud-exploration](hud-exploration.md) |
| souffle de Pestouille en combat | `packages/renderer-phaser/src/souffle.ts`, `view.ts` | Phaser (sprites et tweens) | [rendu-du-souffle](rendu-du-souffle.md), [projectile-combat](projectile-combat.md) |
| échelle de Pestouille | `packages/renderer-phaser/src/echelle-pestouille.ts` | Phaser, Canvas 2D | [echelle-visible-pestouille](echelle-visible-pestouille.md) |
| hasard, empreinte | `packages/core/src/rng.ts`, `hash.ts`, `sha256.ts` | algorithmes publiés | [rng](rng.md), [empreinte-sauvegarde](empreinte-sauvegarde.md) |
| combat, versions de règles | `packages/combat/src/combat*.ts` | — (règles propres au jeu) | [combat-versionne](combat-versionne.md) |
| aperçu du recrutement | `apps/web/ui.ts`, `packages/combat/` | Contrôles de recrutement du moteur | [apercu-recrutement](apercu-recrutement.md) |
| progression, quêtes | `packages/characters/src/progression.ts`, `quests.ts` | — | [progression-et-quetes](progression-et-quetes.md) |
| rencontres | `packages/solver/src/simulation.ts` | — | [variantes-rencontres](variantes-rencontres.md), [simulation](simulation.md) |
| dialogues | `content/dialogues/` | — | [dialogues](dialogues.md) |
| validation du contenu | `packages/content` | Ajv | [validation-contenu](validation-contenu.md), [validateurs-précompilés](validateurs-precompiles.md) |
| sauvegarde | `apps/web/store.ts` | IndexedDB du navigateur | [persistance](persistance.md) |
| diagnostic local | `apps/web/diagnostic.ts` | API Web Performance et Blob, empreinte de l’état | [diagnostic-local](diagnostic-local.md) |
| tests, couverture | `tests/` | Vitest, fast-check, Playwright | [outillage-qualite](outillage-qualite.md) |
| rejeux visuels | `apps/web/rejeu-visuel.ts`, `tests/e2e/rejeux-assets.spec.ts` | journal de partie, moteur de rejeu, Phaser | [rejeux-visuels](rejeux-visuels.md) |
| lint, typage | `eslint.config.mjs`, `tsconfig.json`, `.oxlintrc.json` | TypeScript, ESLint, oxlint | [lint-et-types](lint-et-types.md) |
| détourage des poses sur fond noir | `tools/assets/decouper.py` (mode `noir-jpeg`) | Pillow, chaîne `fond` | [detourage-fond-noir](detourage-fond-noir.md) |
| SBOM, licences, vulnérabilités | `scripts/sbom.ts`, `check-licenses.ts`, `audit.ts` | `npm audit` | [sbom-et-licences](sbom-et-licences.md) |
| secrets | `.githooks/pre-commit` | gitleaks | [secrets](secrets.md) |
| pilotage au doigt | `apps/web/gestes.ts`, `scene-gestes.ts`, `pilotage.ts` | Pointer Events, Phaser, solveurs du dépôt | [pilotage-tactile](pilotage-tactile.md) |
| cartes, parcours | `content/maps/`, `packages/world/src/tile-map.ts` | — | [cartes-et-parcours](cartes-et-parcours.md), [exploration](exploration.md) |
| cartes générées, éditeur de cartes | `tools/cartes/sturgeon.py`, `content/cartes-generees/`, `apps/web/pilote.ts` | Sturgeon (hors build), format Tiled | [generateur-de-cartes](generateur-de-cartes.md) |
| import de cartes | `apps/web/carte-import.ts`, `packages/content/src/game-data.ts` | Décodage Tiled et validation des cartes éditées | [import-de-cartes](import-de-cartes.md) |
| village des planches | `packages/renderer-phaser/src/village.ts`, `content/tiled/village.json` | Phaser, Tiled | [village-planches](village-planches.md) |
| village en tuiles | `tools/tuiles/`, `content/tiled/village.json` | Phaser Tilemaps, Tiled, Pillow | [village-en-tuiles](village-en-tuiles.md) |
| atlas, planches | `assets/`, `public/assets/` | Aseprite, Phaser | [atlas-des-planches](atlas-des-planches.md), [encodage-fonds](encodage-fonds.md) |
| projectile de combat | `packages/renderer-phaser/src/` | Phaser | [projectile-combat](projectile-combat.md) |
| Phalène lunaire | `tools/assets/phalene.py` | librsvg, Pillow, Aseprite | [phalene-lunaire](phalene-lunaire.md) |
| projet éditable | `assets/aseprite/` | Aseprite en mode batch | [projet-animation](projet-animation.md) |

Le jeu d'action de Pestouille vit dans un autre dépôt et ne partage aucun code avec ce RPG : pas de doublon à
fusionner. Seul l'aspect du personnage est commun.

La [fiche des frontières du moteur](frontieres-du-moteur.md) décrit la composition des domaines et le contrôle de leurs imports.
