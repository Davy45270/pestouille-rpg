# Habillage des écrans — lot 10

Sur téléphone, la scène ouvre le jeu et occupe 57 % de la hauteur utile. Le lieu et les cartes PV/PM sont en surimpression, les commandes restent dans un bandeau sous la scène et les fiches de navigation s’ouvrent derrière le bouton Menu. Sur bureau, la scène occupe 69 % de la hauteur utile. En exploration, la caméra Phaser cadre le groupe autour de Pestouille et reste dans les limites du décor. Les héros utilisent les profils livrés, avec un léger rebond pendant un pas si les animations sont actives.

Les 33 côte à côte du commit `3e51f3f` ont servi de référence aux trois formats du manifeste, 390 × 844, 360 × 740 et 1280 × 800. Les découpes déjà livrées sont réemployées. Le fond des libellés est opaque et le corps du texte démarre à 16 px.

## Écran par écran

| Écran | Effet | Découpes employées |
|---|---|---|
| Titre | Emblème et quatre portraits au premier plan, commandes encadrées sur le décor plein écran. | Logo et portraits d’`e03-portraits`, fond du village de `m01-fonds`, cadre d’`e03-interface`. |
| Village | Cadrage rapproché sur le groupe, bouton Menu et bandeau du lieu en haut, cartes PV/PM en bas du décor. | Fond du village de `m01-fonds`, habitants d’`e03-personnages`, profils de `m01-heros`, HUD et mini-carte d’`e03-interface`, pictogrammes d’`e03-menu`. |
| Forêt | Même composition de jeu, cadrée sur la position du héros et ses repères de terrain. | Fond de la forêt de `m01-fonds`, repères d’`e03-objets`, profils et éléments d’interface partagés. |
| Temple | Même composition autour des dalles, des énigmes et des sorties. | Fond du temple de `m01-fonds`, repères et éléments découpés des énigmes, profils et HUD partagés. |
| Combat | Placement des deux camps selon le format, cartes PV/PM sur la scène et grille de commandes illustrées. | Fond de la clairière de `m01-fonds`, cadres et jauges d’`e03-interface`, boutons de `m01-boutons` et compétences d’`e04-icones`. |
| Boss | Roncier agrandi à droite, groupe en face, jauge du boss en haut et commandes sous la scène. | Fond du Roncier de `m02-fonds`, Roncier d’`e04-boss`, même jeu de cadres, jauges et boutons de combat. |
| Recrutement | Portrait de la créature encadré à côté de ses affinités, avec deux choix pleine largeur. | Sprite de la créature et cadre d’`e03-interface`. |
| Dialogue | Grand portrait à côté de la bulle parchemin, répliques et choix dans la fiche au-dessus du décor. | Portraits existants, portrait autorisé d’Églantine déjà livré et bulle de `m01-fonds`. |
| Inventaire | Grille de cases, icônes et quantité dans un coin de chaque case occupée. | Case d’`e03-interface`, icônes provenant des atlas d’objets et d’icônes. |
| Carte | Carte en grand dans une fiche encadrée, avec repère de région. | Carte du monde de `m01-fonds`, cadre d’`e03-interface`. |
| Victoire | Parchemin avec le nom de la quête et les récompenses en grandes icônes. | Parchemin de `m01-fonds`, icône de quête de `m01-icones`, cristal et icônes des objets récompensés. |

## Vérifications locales

- `npx vitest run tests/unit/web-assets.test.ts tests/unit/options-web.test.ts tests/unit/preuves-outillage.test.ts tests/unit/brand-guard.test.ts` — 31 tests verts.
- `npm run lint`, `npm run build`, `npm run assets:check` et `git diff --check` — réussis.
- `npx playwright test --list` sur les 17 specs ci-dessous — 220 tests découverts, sans lancement de navigateur.

## Specs e2e à rejouer

- `ecrans.spec.ts`, `accessibilite.spec.ts`, `bandeau-lieu.spec.ts`, `personnages-et-jauges.spec.ts`, `preuves-rendu.spec.ts` et `preuves-a-coder.spec.ts` pour la scène, les panneaux, les contrastes, le clavier et le cadrage. L’oracle de caméra est désormais actif et vérifie aussi le zoom. Le test d’écrans mesure le canevas et les commandes aux deux tailles de téléphone.
- `options.spec.ts`, `parcours.spec.ts`, `preuves-interactions.spec.ts`, `preuves-tranche.spec.ts`, `focus-rendu.spec.ts`, `choix-dialogue.spec.ts` et `manette.spec.ts` pour les parcours et la navigation.
- `hors-ligne.spec.ts`, `atlas.spec.ts`, `demarrage-csp.spec.ts` et `preuves-fps.spec.ts` pour le chargement, les atlas et les performances.

Les appels directs aux entrées de navigation passent par `ouvrirMenu` dans `options.spec.ts`, `parcours.spec.ts`, `preuves-interactions.spec.ts`, `preuves-tranche.spec.ts` et `preuves-a-coder.spec.ts`. Le sélecteur du bouton ouvre le menu, puis la commande est cherchée dans la navigation « Menu du jeu ». Les assertions précédentes sont conservées. Dans `preuves-rendu.spec.ts`, le cadre statique de Pestouille attendu est désormais le profil `pestouille-cote-a`.

Les références de `preuves-rendu.spec.ts` correspondent à l’ancienne géométrie. Leur comparaison et leur renouvellement après revue, les e2e d’accessibilité et les nouveaux côte à côte des 11 écrans aux trois formats restent à exécuter sur l’environnement de contrôle. La preuve visuelle du nouveau build et le second regard restent ouverts.

## Commits

- `8222ad0` — Habille les écrans avec les découpes des planches.
- Le commit documentaire qui suit ajoute ce rapport.
