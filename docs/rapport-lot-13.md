# Pestouille RPG, lot 13

Une nouvelle partie s’ouvre sur une introduction passable puis propose cinq gestes à essayer au village. La première victoire de la forêt enseigne Braise douce et rapporte un talisman d’écorce. L’équiper ajoute trois points de défense, visibles dans la fiche et utilisés en combat. La suite du parcours mène au temple par les verrous de quête existants. Les planches, fonds, sprites et poses des lots précédents gardent leurs fichiers d’image et leurs empreintes.

## Fonctionnalités et preuves

| Exigence | Effet et fichiers | Preuve |
| --- | --- | --- |
| E306, E386 | Le village affiche une consigne par geste. Un déplacement accepté, l’action Parler et l’ouverture des fiches Carte, Objets et Quêtes cochent leur ligne. La sauvegarde conserve les coches. Textes dans `content/scenes/first_flame.json`, interface dans `apps/web/ui.ts` et `apps/web/main.ts`. | `tests/e2e/preuves-a-coder.spec.ts` conserve l’oracle d’arrivée et ajoute le scénario des cinq coches. |
| E308 | La première victoire rapporte Braise douce au héros. Le moteur mémorise la compétence et écrit la ligne d’apprentissage. Le rejeu de la forêt affiche le journal des combats. `content/encounters/forest_intro.json`, `content/skills/warm_ember.json`, `packages/engine/src/game.ts`, `apps/web/rejeu.ts`. | Oracle activé dans `tests/e2e/preuves-a-coder.spec.ts`. `tests/unit/lot13-regles.test.ts` vérifie l’apprentissage, le journal, le rejeu et la sérialisation. |
| E230 | Un dialogue modal lit l’introduction JSON. Le focus se pose sur « Passer », activable au clavier, au doigt et avec A sur une manette standard. `index.html`, `apps/web/main.ts`, `apps/web/manette.ts`, `content/scenes/first_flame.json`. | Oracle activé dans `tests/e2e/preuves-a-coder.spec.ts`. `tests/e2e/manette.spec.ts` vérifie le focus et le passage par A. |
| E047 | Le talisman provient du butin. La fiche Équipement permet de le porter ou de le retirer. Le moteur utilise l’inventaire existant pour déplacer l’exemplaire, et calcule le bonus dans les statistiques. `content/items/bark_charm.json`, `content/encounters/forest_intro.json`, `packages/engine/src/game.ts`, `apps/web/ui.ts`. | `tests/unit/lot13-regles.test.ts` vérifie acquisition, consommation du stock, refus d’équiper sans exemplaire, défense effective en combat et retrait après sauvegarde. `tests/e2e/parcours.spec.ts` joue le parcours jusqu’à la forêt, équipe le butin et atteint le temple. |
| E019 | Les trois fichiers lisent les identités, libellés des régions, avertissement du boss et références de contenu depuis les données ou le registre de rendu. `apps/web/ui.ts`, `apps/web/main.ts`, `packages/renderer-phaser/src/view.ts`, `packages/content/src/game-data.ts`. | Oracle activé avec ses assertions d’origine dans `tests/unit/preuves-a-coder.test.ts`. |
| E039 | Schémas complets pour la scène, le graphe, sa surcouche, les références et la localisation. Les schémas de rencontre et d’objet couvrent la leçon et l’équipement. Le registre de `scripts/content-files.ts` exige un validateur AJV pour chaque JSON de `content/`, via `scripts/validate-content.ts`. | `tests/unit/lot13-preuves.test.ts` valide chaque fichier et présente un document invalide aux cinq nouveaux validateurs. |
| E505, E507 | Le zoom existant de 1,55 reste appliqué au cadrage de couverture du fond. Les quatre pas à droite au départ font avancer le groupe et déplacent le centre calculé de la caméra après application des limites. `packages/renderer-phaser/src/layout.ts`, `packages/renderer-phaser/src/view.ts`. | `tests/unit/web-assets.test.ts` vérifie le calcul pour les formats des deux téléphones et du bureau. L’oracle de suivi Phaser dans `tests/e2e/preuves-a-coder.spec.ts` garde son scénario et ses assertions. |

## Preuves bon marché

| Exigence | Vérification |
| --- | --- |
| E002 | `tests/unit/lot13-preuves.test.ts` détecte les chemins et imports du jeu d’action, les imports qui sortent du dépôt, les signatures du contrat de jeu d’action et les copies exactes de ses contrats de référence et de son exemple de puzzle. |
| E250 | `docs/feuille-de-route.md` précise le statut du contenu complet. Un test nommé contrôle le texte dans `tests/unit/lot13-preuves.test.ts`. |
| E860 | Un test nommé contrôle `pixelArt` dans `view.ts` et `image-rendering: pixelated` dans `style.css`. |
| E861 | `tools/assets/decouper.py` déclare la palette de la planche. `packages/assets-pipeline/src/index.ts` vérifie palette, pivots, noms et copies exportées. Un test parcourt les 21 atlas livrés et injecte trois erreurs de contrat dans une copie temporaire. |
| E867 | Les tables et les manifestes marquent les atlas `provisoire`. La liste de livraison et la provenance portent le même statut pour les PNG redessinés. Un test vérifie le refus d’une promotion en `final` pour un atlas et un PNG redessiné dont la source est provisoire. |
| E972 | `docs/content-provenance/illustrations.md` associe chaque famille à sa provenance et à sa licence. Un test croise tous les fichiers de `assets/` avec la documentation et les inventaires, contrôle les licences, empreintes et liens de provenance, puis vérifie le branchement du scanner. |
| E1001 | Un test nommé contrôle la présence de fichiers dans `tests/unit/`, `tests/integration/`, `tests/e2e/` et `tests/fixtures/`. |

Les tests nommés E860, E861, E867, E972 et E1001 sont dans `tests/unit/lot13-preuves.test.ts`.

## Exécutions locales

Commande Vitest avec les 14 fichiers nommés ci-dessous. Résultat final de 197 tests réussis et trois échecs attendus, soit 200 tests. Les premiers passages ont identifié l’effet du butin sur les inventaires et les empreintes golden, les nouvelles entrées du contrat des schémas, et la troncature du journal de rejeu. Les deux fixtures golden ont été régénérées avec la commande ciblée `GOLDEN_WRITE=1 npx vitest run tests/unit/golden.test.ts`. Seule leur empreinte attendue a changé. Le rejeu de référence conserve respectivement 64 et 66 commandes.

- `tests/unit/assets-chaine.test.ts`
- `tests/unit/brand-guard.test.ts`
- `tests/unit/dialogue-interface.test.ts`
- `tests/unit/golden.test.ts`
- `tests/unit/lot13-preuves.test.ts`
- `tests/unit/lot13-regles.test.ts`
- `tests/unit/preuves-a-coder.test.ts`
- `tests/unit/preuves-contenu-riche.test.ts`
- `tests/unit/preuves-contenu.test.ts`
- `tests/unit/rejeu-web.test.ts`
- `tests/unit/save.test.ts`
- `tests/unit/slice.test.ts`
- `tests/unit/source-content.test.ts`
- `tests/unit/web-assets.test.ts`

`npm run lint`, `npm run build` et `npm run assets:check` réussissent. Le build comprend le typage et la validation AJV du contenu. Vite signale un bloc JavaScript au-dessus de son seuil indicatif. Les scans Gitleaks de l’historique, de `assets/` et du build n’ont signalé aucune fuite. Les commits ont aussi passé le crochet de contrôle des changements indexés.

## Specs Playwright à rejouer sur l’autre hôte

Rejouer ces fichiers avec les projets clavier et tactile définis dans `playwright.config.ts`. Les résolutions des captures et des mesures restent spécifiées dans les tests.

- `tests/e2e/accessibilite.spec.ts`
- `tests/e2e/bandeau-lieu.spec.ts`
- `tests/e2e/choix-dialogue.spec.ts`
- `tests/e2e/demarrage-csp.spec.ts`
- `tests/e2e/ecrans.spec.ts`
- `tests/e2e/focus-rendu.spec.ts`
- `tests/e2e/hors-ligne.spec.ts`
- `tests/e2e/manette.spec.ts`
- `tests/e2e/options.spec.ts`
- `tests/e2e/parcours.spec.ts`
- `tests/e2e/personnages-et-jauges.spec.ts`
- `tests/e2e/pestouille-directions.spec.ts`
- `tests/e2e/preuves-a-coder.spec.ts`
- `tests/e2e/preuves-fps.spec.ts`
- `tests/e2e/preuves-interactions.spec.ts`
- `tests/e2e/preuves-rendu.spec.ts`
- `tests/e2e/preuves-tranche.spec.ts`

## Écarts et vérifications restantes

- L’oracle historique E047 demande un bouton avec du butin immédiatement après avoir démarré, avant l’exploration et le combat, et cherche l’entrée alors que le menu est fermé. Ses assertions et son statut d’échec attendu sont conservés. Le nouveau scénario part de la même graine, ouvre le menu après avoir joué le parcours et mesure la défense après équipement. L’équipement reste facultatif pour franchir le verrou de quête. Une sauvegarde où la rencontre est déjà enregistrée comme récompensée reste lisible, avec le butin et les compétences qu’elle détenait.
- L’oracle historique E039 utilise une liste de chemins codée dans le test qui exclut les deux fichiers de localisation et de références, le graphe de base et sa surcouche. Il continuera à les signaler même avec leurs validateurs en place. Ses assertions et son statut d’échec attendu sont conservés. Le test actif vérifie le registre et l’exécution d’AJV.
- Les contrôles Playwright, l’observation des captures et le suivi de la caméra dans Chromium restent à refaire sur l’autre hôte, conformément au brief. Les écrans de rejeu conservent leur rôle de témoins visuels du parcours. Le tutoriel s’affiche dans les parties jouées.
- Graphify a été interrogé sur le moteur, les schémas et le rendu. La requête resserrée a rendu les 203 nœuds du parcours. La passe réutilise la résolution de rencontre de `packages/engine/src/game.ts`, les validateurs précompilés de `packages/content/src/source-schemas.ts` et les conventions de navigation de `docs/reuse-decisions/rendu-et-interface.md`.
- La passe locale couvre le rôle d’auteur. La contre-lecture indépendante et les preuves de publication relèvent de la passe de contrôle.

## Commits locaux sur main

- `987b98e` — Guide le départ et attribue les premières récompenses de la forêt.
- `6cca85d` — Vérifie les manifestes, les droits et les preuves de structure.
- Le présent rapport est enregistré dans le commit « Consigne les résultats du lot 13 ».

Aucun push.
