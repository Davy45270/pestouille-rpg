# Pestouille RPG, lot 14

Le groupe peut échanger ses recrues au camp. On arrive en forêt une case avant le premier ennemi et le combat se lance en entrant sur sa case. Les points de repos et les transitions sûres écrivent une sauvegarde qu’on peut reprendre depuis le titre. Le menu Diagnostic affiche trois mesures exportables en JSON. Les cartes du village, de la forêt et du temple sont éditables dans Tiled. En jeu, elles fournissent les collisions et les repères sous les fonds illustrés déjà cadrés par la caméra.

## Exigences et preuves

| Exigence | Effet et fichiers | Preuve |
| --- | --- | --- |
| E053 | Les créatures et compagnons vont dans l’équipe jusqu’à quatre membres, puis en réserve. Le meneur reste dans l’équipe. Le menu Camp permet l’échange sur place et affiche le fond de campement. `packages/engine/src/game.ts`, `apps/web/ui.ts`, `content/scenes/first_flame.json`. | `tests/unit/lot14.test.ts` vérifie les deux types de recrutement, l’échange et son refus hors camp. `tests/e2e/lot14.spec.ts` joue jusqu’au camp et échange Moussin avec Lila. |
| E084 | Le moteur et les sprites lisent les rencontres des mêmes repères. L’arrivée en forêt est en (16, 13) et le premier ennemi en (16, 12). Un ennemi de quête disponible se déclenche au contact. La commande « Affronter » est disponible sur le repère lorsqu’un ennemi y apparaît après un dialogue ou une énigme. `packages/engine/src/game.ts`, `packages/engine/src/exploration.ts`, `packages/renderer-phaser/src/view.ts`, `content/tiled/foret.json`. | `tests/unit/lot14.test.ts` contrôle les placements de tous les combats de campagne, parcourt les cases libres des trois cartes selon trois graines et vérifie le contact d’un ennemi de quête. `tests/e2e/lot14.spec.ts` vérifie la présence du sprite avant le pas qui ouvre le premier combat. |
| E085 | « Se reposer » soigne et écrit le point de reprise. Les transitions de lieu et les actions qui modifient la progression en sécurité peuvent déclencher une écriture. Une partie en combat conserve le dernier instantané sûr. `apps/web/sauvegarde.ts`, `apps/web/main.ts`, `apps/web/ui.ts`, `apps/web/store.ts`. | `tests/unit/lot14.test.ts` lit le résultat des écritures dans IndexedDB simulé et vérifie que le combat conserve l’instantané. `tests/e2e/lot14.spec.ts` recharge après la transition, après le repos, puis en plein combat. |
| E145, E146 | Le diagnostic présente le dernier temps de chargement mesuré, le nombre d’erreurs capturées et le hash canonique utilisé par le moteur pour les états de rejeu. « Exporter le diagnostic » télécharge ces trois valeurs en JSON. Les messages, piles, URL et états de sauvegarde restent hors du fichier. `apps/web/diagnostic.ts`, `apps/web/main.ts`, `apps/web/ui.ts`. | `tests/e2e/lot14.spec.ts` émet une erreur, lit le compteur et ouvre le fichier téléchargé pour vérifier ses trois champs. |
| E097 | La preuve mesure le temps entre l’activation du voyage de la forêt au temple et la visibilité de `[data-lieu="temple"]`. Playwright attache la mesure en millisecondes et exige moins de 3 000 ms. | `tests/e2e/lot14.spec.ts`. Mesure à établir sur l’hôte Playwright. |
| E103 | Phaser charge le JSON Tiled et construit une tilemap par région. Le rendu lit ses calques de collision et de repères, avec les fonds illustrés pour la présentation. `packages/renderer-phaser/src/view.ts`, `packages/content/src/tiled-map.ts`. | L’oracle d’origine de `tests/unit/preuves-a-coder.test.ts` est activé. Seuls le marqueur et `it.fails` ont changé. Le parseur de Phaser a aussi lu les trois cartes sous Node avec son module de détection d’appareil neutralisé. |
| E141, E344, E345 | Trois cartes dans `content/tiled/`, neuf tuiles de la planche 02 et leurs coordonnées dans `assets/cartes/`. Le validateur enchaîne Ajv, références, BFS, progression effective par invitations, énigmes et clé, simulations de rencontre et aperçus PNG. `tools/cartes/valider.ts` et `tools/cartes/decouper.ts`. | `tests/unit/cartes-tiled.test.ts` contrôle aussi le refus d’un placement supprimé et d’un coffre qui cesse de fournir la clé. [Rapport des cartes et aperçus](cartes/rapport.md). |
| E966 | Sporillon, Pollen vif, Voile de spores, la branche d’évolution vers Gardebosquet et la rencontre facultative de la Mare aux spores sont en JSON. `content/creatures/sporillon.json`, `content/skills/pollen_vif.json`, `content/skills/voile_spore.json`, `content/encounters/veille_des_spores.json`. | `tests/unit/cartes-tiled.test.ts` valide les références et atteint la rencontre sur la grille. `tests/unit/played-content.test.ts` garde les douze espèces du parcours de référence. |

## Vérifications locales

Les exécutions Vitest ont ciblé les 24 fichiers nommés ci-dessous. Bilan par fichier après rejeu ciblé des deux dernières anomalies de vérification, 288 tests réussis et un échec attendu pour un oracle hors lot. Un test de propriété de `mvp-world` a dépassé le délai lors d’une exécution concurrente. Il est passé lors du rejeu isolé avec `source-content`, qui a confirmé l’ajout du détour facultatif.

- Cartes et campagne — `cartes-tiled.test.ts`, `lot14.test.ts`, `preuves-a-coder.test.ts`, `grid-exploration.test.ts`, `mvp-world.test.ts`, `slice.test.ts`, `source-maps.test.ts`, `rejeu-web.test.ts`.
- Contenu, interface et stockage — `content.test.ts`, `lot13-preuves.test.ts`, `played-content.test.ts`, `preuves-contenu-riche.test.ts`, `dialogue-interface.test.ts`, `store-web.test.ts`, `brand-guard.test.ts`, `source-content.test.ts`.
- Sauvegardes, rejeux et rendu — `save.test.ts`, `lot13-regles.test.ts`, `golden.test.ts`, `web-assets.test.ts`, `sorties-conditionnelles.test.ts`, `world.test.ts`, `assets-chaine.test.ts`, `simulation.test.ts`.

Tous ces fichiers sont sous `tests/unit/`. `npm run lint`, `npm run build` et `npm run assets:check` réussissent. Le build comprend le typage et la validation du contenu. Vite signale le bloc JavaScript de 2 155 ko avant compression. Le précache contient 70 entrées. Le contrôle des changements indexés a rendu zéro fuite.

`node tools/cartes/valider.ts docs/cartes` a généré trois PNG de 512 × 384. Les 116 commandes rejouées atteignent le boss après les verrous de groupe, de fresque, de blocs, d’interrupteurs et de clé. Les 224 simulations se terminent, avec 160 victoires et 64 défaites pour la politique d’attaque simple. Les neuf tuiles exportées ont zéro pixel RVB différent des coupes d’origine. La découpe est reproductible avec `PLANCHES` pointant vers le dossier des planches et `node tools/cartes/decouper.ts`.

La requête Graphify sur Pestouille, les cartes Tiled et la chaîne graphique a été resserrée sur le nœud de la chaîne graphique. Elle retourne 29 nœuds. Réutilisation du runbook graphique pour les coupes, des contrôles de `packages/content/src/map-validation.ts`, du BFS de `packages/world/src/tile-map.ts` et de la simulation de `packages/solver/src/simulation.ts`.

## Specs Playwright à rejouer

Avec les projets clavier et tactile de `playwright.config.ts`.

- `tests/e2e/lot14.spec.ts`
- `tests/e2e/accessibilite.spec.ts`
- `tests/e2e/atlas.spec.ts`
- `tests/e2e/bandeau-lieu.spec.ts`
- `tests/e2e/demarrage-csp.spec.ts`
- `tests/e2e/ecrans.spec.ts`
- `tests/e2e/focus-rendu.spec.ts`
- `tests/e2e/hors-ligne.spec.ts`
- `tests/e2e/parcours.spec.ts`
- `tests/e2e/pestouille-directions.spec.ts`
- `tests/e2e/preuves-a-coder.spec.ts`
- `tests/e2e/preuves-fps.spec.ts`
- `tests/e2e/preuves-interactions.spec.ts`
- `tests/e2e/preuves-rendu.spec.ts`
- `tests/e2e/preuves-tranche.spec.ts`

## Points à confirmer sur l’autre hôte

Le brief réserve les tests navigateur à l’autre hôte. La mesure des trois secondes, le téléchargement sous la CSP de production et les comparaisons visuelles aux résolutions Playwright restent à confirmer. Le code de rendu conserve les fonds et leur projection. Les PNG livrés représentent le calque de tuiles éditable. La relecture indépendante et les mutations orchestrées relèvent de la passe de revue.

L’arrivée sûre change l’ancienne assertion qui déclenchait déjà le combat au franchissement de la sortie du village. Le test de grille vérifie désormais le franchissement et le pas de contact séparément. Les contrôles de contenu reconnaissent le détour facultatif tout en vérifiant le catalogue et le parcours historiques.

## Commits

- `9da30a8` — Ajoute le camp, les rencontres visibles et les cartes de la campagne.
- Consigne les preuves et les vérifications du lot 14 — commit du présent rapport.
