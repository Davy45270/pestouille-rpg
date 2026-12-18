# Conformité de Pestouille RPG

## Lot 1a — Moteur, état à sa livraison

220 exigences prouvées sur 259. Les 39 autres figurent dans le second tableau.

La comparaison s’appuie sur les textes originaux, le contrat TypeScript v1.0 et les données et scénarios du slice v1.1.
Graphify a rendu 246 nœuds pour la requête « Pestouille RPG lot moteur, spécification originale, oracle, chaîne graphique, tests et arbitrages de David ». Les 14 empreintes du manifeste source concordent et les 15 fichiers demandés correspondent à leur entrée d’archive.
Le contrat contracts/types.ts définit les DTO, docs/03_regles_algorithmes.md.txt fixe les formules, vertical-slice/docs/tests.md.txt fournit les scénarios et vertical-slice/data/boss_roncier.json fixe les phases et la récompense.

Les tests de forme TypeScript font foi au typage. Les tests des règles du slice et les recettes v1.0 exécutent chacune leur version. Les tests d’équilibrage utilisent le groupe de quatre héros aux niveaux de départ.

## Exigences prouvées

| Exigence | Où c’est prouvé |
| --- | --- |
| E007 | [rulesets.test.ts](../tests/unit/rulesets.test.ts#L228) |
| E048 | [slice.test.ts](../tests/unit/slice.test.ts#L83) |
| E049 | [slice.test.ts](../tests/unit/slice.test.ts#L83) |
| E050 | [slice.test.ts](../tests/unit/slice.test.ts#L83) |
| E052 | [slice.test.ts](../tests/unit/slice.test.ts#L42) |
| E054 | [slice.test.ts](../tests/unit/slice.test.ts#L64) |
| E055 | [rulesets.test.ts](../tests/unit/rulesets.test.ts#L297) · [slice.test.ts](../tests/unit/slice.test.ts#L190) |
| E057 | [jobs.test.ts](../tests/unit/jobs.test.ts#L30) |
| E058 | [jobs.test.ts](../tests/unit/jobs.test.ts#L8) |
| E059 | [content.test.ts](../tests/unit/content.test.ts#L50) |
| E060 | [slice.test.ts](../tests/unit/slice.test.ts#L101) |
| E061 | [recruit.test.ts](../tests/unit/recruit.test.ts#L24) |
| E062 | [evolution.test.ts](../tests/unit/evolution.test.ts#L27) |
| E064 | [combat.test.ts](../tests/unit/combat.test.ts#L16) |
| E065 | [combat-api.test.ts](../tests/unit/combat-api.test.ts#L102) |
| E066 | [rulesets.test.ts](../tests/unit/rulesets.test.ts#L93) |
| E067 | [rulesets.test.ts](../tests/unit/rulesets.test.ts#L44) |
| E068 | [rulesets.test.ts](../tests/unit/rulesets.test.ts#L270) |
| E069 | [slice.test.ts](../tests/unit/slice.test.ts#L48) |
| E070 | [progression.test.ts](../tests/unit/progression.test.ts#L17) |
| E071 | [progression.test.ts](../tests/unit/progression.test.ts#L27) |
| E072 | [jobs.test.ts](../tests/unit/jobs.test.ts#L16) |
| E073 | [inventory.test.ts](../tests/unit/inventory.test.ts#L47) |
| E074 | [inventory.test.ts](../tests/unit/inventory.test.ts#L64) |
| E075 | [save.test.ts](../tests/unit/save.test.ts#L73) |
| E076 | [quests.test.ts](../tests/unit/quests.test.ts#L43) |
| E077 | [quests.test.ts](../tests/unit/quests.test.ts#L43) |
| E078 | [quests.test.ts](../tests/unit/quests.test.ts#L43) |
| E079 | [slice.test.ts](../tests/unit/slice.test.ts#L141) |
| E096 | [architecture.test.ts](../tests/unit/architecture.test.ts#L29) |
| E121 | [architecture.test.ts](../tests/unit/architecture.test.ts#L19) |
| E123 | [combat-api.test.ts](../tests/unit/combat-api.test.ts#L67) |
| E124 | [rng.test.ts](../tests/unit/rng.test.ts#L50) |
| E125 | [combat-api.test.ts](../tests/unit/combat-api.test.ts#L54) |
| E126 | [rulesets.test.ts](../tests/unit/rulesets.test.ts#L22) |
| E127 | [combat.test.ts](../tests/unit/combat.test.ts#L16) |
| E128 | [règles de lint du moteur](../.oxlintrc.json#L322), contrôle local exécuté |
| E144 | [slice.test.ts](../tests/unit/slice.test.ts#L118) |
| E147 | [combat-api.test.ts](../tests/unit/combat-api.test.ts#L67) |
| E148 | [progression.test.ts](../tests/unit/progression.test.ts#L27) |
| E149 | [combat-api.test.ts](../tests/unit/combat-api.test.ts#L91) |
| E150 | [evolution.test.ts](../tests/unit/evolution.test.ts#L27) |
| E151 | [quests.test.ts](../tests/unit/quests.test.ts#L43) |
| E156 | [combat-api.test.ts](../tests/unit/combat-api.test.ts#L30) |
| E157 | [combat-api.test.ts](../tests/unit/combat-api.test.ts#L67) |
| E158 | [rulesets.test.ts](../tests/unit/rulesets.test.ts#L244) |
| E159 | [ai.test.ts](../tests/unit/ai.test.ts#L60) |
| E160 | [rulesets.test.ts](../tests/unit/rulesets.test.ts#L260) |
| E161 | [rulesets.test.ts](../tests/unit/rulesets.test.ts#L22) |
| E162 | [rulesets.test.ts](../tests/unit/rulesets.test.ts#L22) |
| E163 | [rulesets.test.ts](../tests/unit/rulesets.test.ts#L44) |
| E164 | [rulesets.test.ts](../tests/unit/rulesets.test.ts#L36) |
| E165 | [rulesets.test.ts](../tests/unit/rulesets.test.ts#L22) |
| E166 | [rulesets.test.ts](../tests/unit/rulesets.test.ts#L53) |
| E167 | [rulesets.test.ts](../tests/unit/rulesets.test.ts#L61) |
| E168 | [rulesets.test.ts](../tests/unit/rulesets.test.ts#L93) |
| E169 | [rulesets.test.ts](../tests/unit/rulesets.test.ts#L112) |
| E170 | [rulesets.test.ts](../tests/unit/rulesets.test.ts#L126) |
| E171 | [rulesets.test.ts](../tests/unit/rulesets.test.ts#L93) |
| E172 | [rulesets.test.ts](../tests/unit/rulesets.test.ts#L69) |
| E173 | [rulesets.test.ts](../tests/unit/rulesets.test.ts#L76) |
| E174 | [rulesets.test.ts](../tests/unit/rulesets.test.ts#L76) |
| E175 | [rulesets.test.ts](../tests/unit/rulesets.test.ts#L166) |
| E176 | [rulesets.test.ts](../tests/unit/rulesets.test.ts#L150) |
| E177 | [rulesets.test.ts](../tests/unit/rulesets.test.ts#L179) |
| E178 | [rulesets.test.ts](../tests/unit/rulesets.test.ts#L189) |
| E179 | [rulesets.test.ts](../tests/unit/rulesets.test.ts#L189) · [slice.test.ts](../tests/unit/slice.test.ts#L217) |
| E180 | [evolution.test.ts](../tests/unit/evolution.test.ts#L17) |
| E181 | [evolution.test.ts](../tests/unit/evolution.test.ts#L27) |
| E182 | [evolution.test.ts](../tests/unit/evolution.test.ts#L27) |
| E183 | [evolution.test.ts](../tests/unit/evolution.test.ts#L27) |
| E184 | [evolution.test.ts](../tests/unit/evolution.test.ts#L42) |
| E185 | [inventory.test.ts](../tests/unit/inventory.test.ts#L31) · [slice.test.ts](../tests/unit/slice.test.ts#L163) |
| E186 | [inventory.test.ts](../tests/unit/inventory.test.ts#L7) |
| E187 | [inventory.test.ts](../tests/unit/inventory.test.ts#L23) |
| E188 | [inventory.test.ts](../tests/unit/inventory.test.ts#L23) |
| E189 | [inventory.test.ts](../tests/unit/inventory.test.ts#L18) |
| E190 | [quests.test.ts](../tests/unit/quests.test.ts#L43) |
| E191 | [quests.test.ts](../tests/unit/quests.test.ts#L43) |
| E198 | [simulation.test.ts](../tests/unit/simulation.test.ts#L19) |
| E228 | [inventory.test.ts](../tests/unit/inventory.test.ts#L23) |
| E244 | [combat-api.test.ts](../tests/unit/combat-api.test.ts#L67) |
| E245 | [rulesets.test.ts](../tests/unit/rulesets.test.ts#L201) |
| E246 | [rulesets.test.ts](../tests/unit/rulesets.test.ts#L201) |
| E247 | [slice.test.ts](../tests/unit/slice.test.ts#L83) |
| E248 | [progression.test.ts](../tests/unit/progression.test.ts#L17) |
| E312 | [slice.test.ts](../tests/unit/slice.test.ts#L42) |
| E313 | [slice.test.ts](../tests/unit/slice.test.ts#L64) |
| E314 | [slice.test.ts](../tests/unit/slice.test.ts#L64) |
| E317 | [combat-api.test.ts](../tests/unit/combat-api.test.ts#L102) |
| E318 | [combat.test.ts](../tests/unit/combat.test.ts#L16) |
| E319 | [combat.test.ts](../tests/unit/combat.test.ts#L29) |
| E320 | [combat.test.ts](../tests/unit/combat.test.ts#L91) |
| E321 | [combat.test.ts](../tests/unit/combat.test.ts#L8) |
| E322 | [combat.test.ts](../tests/unit/combat.test.ts#L56) |
| E323 | [rulesets.test.ts](../tests/unit/rulesets.test.ts#L228) |
| E324 | [recruit.test.ts](../tests/unit/recruit.test.ts#L72) |
| E325 | [recruit.test.ts](../tests/unit/recruit.test.ts#L31) · [recruit.test.ts](../tests/unit/recruit.test.ts#L84) |
| E326 | [recruit.test.ts](../tests/unit/recruit.test.ts#L17) |
| E327 | [recruit.test.ts](../tests/unit/recruit.test.ts#L39) |
| E328 | [recruit.test.ts](../tests/unit/recruit.test.ts#L24) |
| E330 | [ai.test.ts](../tests/unit/ai.test.ts#L23) |
| E331 | [ai.test.ts](../tests/unit/ai.test.ts#L50) |
| E332 | [ai.test.ts](../tests/unit/ai.test.ts#L35) |
| E333 | [slice.test.ts](../tests/unit/slice.test.ts#L30) |
| E335 | [architecture.test.ts](../tests/unit/architecture.test.ts#L19) |
| E336 | [rulesets.test.ts](../tests/unit/rulesets.test.ts#L212) |
| E337 | [world.test.ts](../tests/unit/world.test.ts#L48) |
| E339 | [slice.test.ts](../tests/unit/slice.test.ts#L118) |
| E349 | [rulesets.test.ts](../tests/unit/rulesets.test.ts#L212) |
| E352 | [quests.test.ts](../tests/unit/quests.test.ts#L21) |
| E354 | [combat.test.ts](../tests/unit/combat.test.ts#L91) |
| E355 | [combat.test.ts](../tests/unit/combat.test.ts#L16) |
| E356 | [combat.test.ts](../tests/unit/combat.test.ts#L29) |
| E357 | [combat.test.ts](../tests/unit/combat.test.ts#L56) |
| E358 | [combat.test.ts](../tests/unit/combat.test.ts#L62) |
| E359 | [recruit.test.ts](../tests/unit/recruit.test.ts#L10) |
| E360 | [recruit.test.ts](../tests/unit/recruit.test.ts#L17) |
| E361 | [recruit.test.ts](../tests/unit/recruit.test.ts#L24) |
| E362 | [recruit.test.ts](../tests/unit/recruit.test.ts#L39) |
| E363 | [quests.test.ts](../tests/unit/quests.test.ts#L21) |
| E367 | [slice.test.ts](../tests/unit/slice.test.ts#L48) |
| E370 | [inventory.test.ts](../tests/unit/inventory.test.ts#L12) |
| E371 | [progression.test.ts](../tests/unit/progression.test.ts#L9) |
| E372 | [boss.test.ts](../tests/unit/boss.test.ts#L14) |
| E373 | [slice.test.ts](../tests/unit/slice.test.ts#L30) |
| E379 | [combat.test.ts](../tests/unit/combat.test.ts#L91) |
| E380 | [combat-api.test.ts](../tests/unit/combat-api.test.ts#L123) |
| E381 | [jobs.test.ts](../tests/unit/jobs.test.ts#L42) |
| E382 | [recruit.test.ts](../tests/unit/recruit.test.ts#L72) |
| E383 | [quests.test.ts](../tests/unit/quests.test.ts#L43) |
| E385 | [content.test.ts](../tests/unit/content.test.ts#L9) |
| E391 | [save.test.ts](../tests/unit/save.test.ts#L38) |
| E394 | [simulation.test.ts](../tests/unit/simulation.test.ts#L6) |
| E399 | [ai.test.ts](../tests/unit/ai.test.ts#L23) |
| E400 | [ai.test.ts](../tests/unit/ai.test.ts#L27) |
| E401 | [boss.test.ts](../tests/unit/boss.test.ts#L31) |
| E402 | [boss.test.ts](../tests/unit/boss.test.ts#L9) |
| E405 | [quests.test.ts](../tests/unit/quests.test.ts#L13) |
| E406 | [quests.test.ts](../tests/unit/quests.test.ts#L21) |
| E417 | [rulesets.test.ts](../tests/unit/rulesets.test.ts#L212) |
| E418 | [rulesets.test.ts](../tests/unit/rulesets.test.ts#L244) |
| E419 | [rulesets.test.ts](../tests/unit/rulesets.test.ts#L53) |
| E420 | [rulesets.test.ts](../tests/unit/rulesets.test.ts#L36) |
| E421 | [rulesets.test.ts](../tests/unit/rulesets.test.ts#L61) |
| E422 | [rulesets.test.ts](../tests/unit/rulesets.test.ts#L44) |
| E423 | [rulesets.test.ts](../tests/unit/rulesets.test.ts#L44) |
| E424 | [rulesets.test.ts](../tests/unit/rulesets.test.ts#L260) |
| E425 | [rulesets.test.ts](../tests/unit/rulesets.test.ts#L270) |
| E426 | [rulesets.test.ts](../tests/unit/rulesets.test.ts#L260) |
| E427 | [rulesets.test.ts](../tests/unit/rulesets.test.ts#L69) |
| E428 | [rulesets.test.ts](../tests/unit/rulesets.test.ts#L76) |
| E429 | [rulesets.test.ts](../tests/unit/rulesets.test.ts#L112) |
| E430 | [rulesets.test.ts](../tests/unit/rulesets.test.ts#L93) |
| E431 | [rulesets.test.ts](../tests/unit/rulesets.test.ts#L279) |
| E432 | [rulesets.test.ts](../tests/unit/rulesets.test.ts#L279) |
| E433 | [rulesets.test.ts](../tests/unit/rulesets.test.ts#L279) |
| E434 | [rulesets.test.ts](../tests/unit/rulesets.test.ts#L279) |
| E435 | [rulesets.test.ts](../tests/unit/rulesets.test.ts#L166) |
| E436 | [rulesets.test.ts](../tests/unit/rulesets.test.ts#L150) |
| E437 | [rulesets.test.ts](../tests/unit/rulesets.test.ts#L179) |
| E438 | [rulesets.test.ts](../tests/unit/rulesets.test.ts#L189) |
| E439 | [rulesets.test.ts](../tests/unit/rulesets.test.ts#L201) |
| E440 | [evolution.test.ts](../tests/unit/evolution.test.ts#L17) |
| E441 | [evolution.test.ts](../tests/unit/evolution.test.ts#L17) |
| E442 | [evolution.test.ts](../tests/unit/evolution.test.ts#L27) |
| E443 | [jobs.test.ts](../tests/unit/jobs.test.ts#L8) |
| E444 | [jobs.test.ts](../tests/unit/jobs.test.ts#L16) |
| E445 | [quests.test.ts](../tests/unit/quests.test.ts#L43) |
| E446 | [quests.test.ts](../tests/unit/quests.test.ts#L43) |
| E447 | [content.test.ts](../tests/unit/content.test.ts#L36) |
| E467 | [rng.test.ts](../tests/unit/rng.test.ts#L50) |
| E468 | [rng.test.ts](../tests/unit/rng.test.ts#L41) |
| E470 | [combat-api.test.ts](../tests/unit/combat-api.test.ts#L67) |
| E471 | [rulesets.test.ts](../tests/unit/rulesets.test.ts#L244) |
| E473 | [rulesets.test.ts](../tests/unit/rulesets.test.ts#L22) |
| E474 | [rulesets.test.ts](../tests/unit/rulesets.test.ts#L44) |
| E475 | [rulesets.test.ts](../tests/unit/rulesets.test.ts#L36) |
| E477 | [rulesets.test.ts](../tests/unit/rulesets.test.ts#L93) |
| E478 | [rulesets.test.ts](../tests/unit/rulesets.test.ts#L279) |
| E480 | [rulesets.test.ts](../tests/unit/rulesets.test.ts#L69) |
| E481 | [rulesets.test.ts](../tests/unit/rulesets.test.ts#L260) |
| E482 | [rulesets.test.ts](../tests/unit/rulesets.test.ts#L270) |
| E483 | [progression.test.ts](../tests/unit/progression.test.ts#L9) |
| E484 | [progression.test.ts](../tests/unit/progression.test.ts#L9) |
| E485 | [progression.test.ts](../tests/unit/progression.test.ts#L9) |
| E486 | [progression.test.ts](../tests/unit/progression.test.ts#L9) |
| E488 | [jobs.test.ts](../tests/unit/jobs.test.ts#L8) |
| E489 | [jobs.test.ts](../tests/unit/jobs.test.ts#L16) |
| E490 | [jobs.test.ts](../tests/unit/jobs.test.ts#L30) |
| E492 | [inventory.test.ts](../tests/unit/inventory.test.ts#L23) |
| E493 | [inventory.test.ts](../tests/unit/inventory.test.ts#L31) |
| E494 | [inventory.test.ts](../tests/unit/inventory.test.ts#L7) |
| E496 | [quests.test.ts](../tests/unit/quests.test.ts#L43) |
| E497 | [slice.test.ts](../tests/unit/slice.test.ts#L141) |
| E515 | [rulesets.test.ts](../tests/unit/rulesets.test.ts#L189) |
| E516 | [rulesets.test.ts](../tests/unit/rulesets.test.ts#L189) |
| E518 | [evolution.test.ts](../tests/unit/evolution.test.ts#L27) |
| E519 | [slice.test.ts](../tests/unit/slice.test.ts#L64) |
| E530 | [simulation.test.ts](../tests/unit/simulation.test.ts#L6) |
| E550 | [combat-api.test.ts](../tests/unit/combat-api.test.ts#L10) |
| E551 | [combat-api.test.ts](../tests/unit/combat-api.test.ts#L10) |
| E552 | [combat-api.test.ts](../tests/unit/combat-api.test.ts#L10) |
| E553 | [combat-api.test.ts](../tests/unit/combat-api.test.ts#L19) |
| E554 | [combat-api.test.ts](../tests/unit/combat-api.test.ts#L19) |
| E555 | [combat-api.test.ts](../tests/unit/combat-api.test.ts#L19) |
| E556 | [combat-api.test.ts](../tests/unit/combat-api.test.ts#L19) |
| E557 | [combat-api.test.ts](../tests/unit/combat-api.test.ts#L19) |
| E558 | [combat-api.test.ts](../tests/unit/combat-api.test.ts#L19) |
| E559 | [combat-api.test.ts](../tests/unit/combat-api.test.ts#L19) |
| E560 | [combat-api.test.ts](../tests/unit/combat-api.test.ts#L10) |
| E561 | [combat-api.test.ts](../tests/unit/combat-api.test.ts#L30) |
| E562 | [combat-api.test.ts](../tests/unit/combat-api.test.ts#L30) |
| E563 | [combat-api.test.ts](../tests/unit/combat-api.test.ts#L30) |
| E564 | [combat-api.test.ts](../tests/unit/combat-api.test.ts#L30) |
| E565 | [combat-api.test.ts](../tests/unit/combat-api.test.ts#L30) |
| E567 | [combat-api.test.ts](../tests/unit/combat-api.test.ts#L10) |
| E568 | [combat-api.test.ts](../tests/unit/combat-api.test.ts#L30) |
| E569 | [combat-api.test.ts](../tests/unit/combat-api.test.ts#L30) |
| E1045 | [rulesets.test.ts](../tests/unit/rulesets.test.ts#L212) |

## Exigences ouvertes

| Exigence | Raison |
| --- | --- |
| E006 | Packages créés conformément au DAT (02_architecture). L’arborescence du dépôt sépare ces fonctions en modules du paquet moteur. Les workspaces nommés par la source restent à arbitrer. |
| E008 | Les fixtures s'exécutent (tests de règles). La preuve de clôture demandée inclut une exécution du pipeline CI. Le lot fournit des essais locaux ciblés. |
| E018 | Aucune règle de jeu dans le code Phaser. La frontière métier est testée. La source attend aussi un paquet de rendu dédié, hors de ce lot. |
| E021 | Chaque modification du moteur ajoute des fixtures. Les changements de ce lot ont des fixtures unitaires. La preuve attendue sur l’historique et son répertoire de fixtures reste ouverte. |
| E023 | Ordre de développement 1 : contrats et validateurs. L’ordre historique original ne peut pas être attesté. Le moteur préexistant avait déjà livré certaines étapes dans un ordre différent. |
| E024 | Ordre 2 : RNG et combat pur. L’ordre historique original ne peut pas être attesté. Le moteur préexistant avait déjà livré certaines étapes dans un ordre différent. |
| E025 | Ordre 3 : statistiques et métiers. L’ordre historique original ne peut pas être attesté. Le moteur préexistant avait déjà livré certaines étapes dans un ordre différent. |
| E026 | Ordre 4 : inventaire et quêtes. L’ordre historique original ne peut pas être attesté. Le moteur préexistant avait déjà livré certaines étapes dans un ordre différent. |
| E029 | Ordre 7 : recrutement et évolution. L’ordre historique original ne peut pas être attesté. Le moteur préexistant avait déjà livré certaines étapes dans un ordre différent. |
| E030 | Ordre 8 : simulateur. L’ordre historique original ne peut pas être attesté. Le moteur préexistant avait déjà livré certaines étapes dans un ordre différent. |
| E053 | Réserve de compagnons et créatures au camp. Le test moteur couvre la réserve. L’écran de camp demandé comme preuve relève du lot interface. |
| E110 | Package core : RNG, événements, types. L’arborescence du dépôt sépare ces fonctions en modules du paquet moteur. Les workspaces nommés par la source restent à arbitrer. |
| E111 | Package combat : réducteur pur. L’arborescence du dépôt sépare ces fonctions en modules du paquet moteur. Les workspaces nommés par la source restent à arbitrer. |
| E112 | Package characters : statistiques, métiers. L’arborescence du dépôt sépare ces fonctions en modules du paquet moteur. Les workspaces nommés par la source restent à arbitrer. |
| E113 | Package creatures : recrutement, évolution. L’arborescence du dépôt sépare ces fonctions en modules du paquet moteur. Les workspaces nommés par la source restent à arbitrer. |
| E114 | Package quests : machine à états. L’arborescence du dépôt sépare ces fonctions en modules du paquet moteur. Les workspaces nommés par la source restent à arbitrer. |
| E116 | Package inventory : économie. L’arborescence du dépôt sépare ces fonctions en modules du paquet moteur. Les workspaces nommés par la source restent à arbitrer. |
| E118 | Package solver : simulateur. L’arborescence du dépôt sépare ces fonctions en modules du paquet moteur. Les workspaces nommés par la source restent à arbitrer. |
| E122 | Flux input → DTO → validation → reducer(state,command,content,rng) → état + événements → rendu et persistance. Le moteur traite le DTO et les événements. La preuve jusqu’au rendu et à la persistance navigateur relève de l’intégration. |
| E130 | État complet local, projections UI séparées. L’état local et la projection de combat existent. La séparation de toutes les projections de l’interface reste à vérifier dans le lot interface. |
| E145 | Métriques : temps de chargement, crash, hash de replay. Le hash de rejeu existe. Les métriques d’exécution et le diagnostic exportable relèvent du lot interface. |
| E146 | Export manuel d'un diagnostic. Le hash de rejeu existe. Les métriques d’exécution et le diagnostic exportable relèvent du lot interface. |
| E199 | Taux de victoire visé 75–95 % (normal), 50–80 % (tactique). Le groupe de référence gagne 1 000 essais sur 1 000 dans chaque rencontre mesurée. Les fourchettes de la source restent à atteindre. |
| E200 | Aucune rencontre obligatoire à 0 % de victoire pour un build autorisé. La simulation couvre le groupe de référence du slice. La preuve doit aussi couvrir les autres builds autorisés et la campagne complète. |
| E334 | Packages core, combat, progression, recruitment, quests, world, content, renderer-phaser, web. L’arborescence du dépôt sépare ces fonctions en modules du paquet moteur. Les workspaces nommés par la source restent à arbitrer. |
| E378 | VS01 (P0, Workspace/CI) terminé : build, lint, test. La preuve de clôture demandée inclut une exécution du pipeline CI. Le lot fournit des essais locaux ciblés. |
| E384 | VS07 (P0, Monde) terminé : collisions, portes, checkpoints. Les portes et checkpoints du graphe logique sont vérifiés. Les collisions de cartes relèvent du lot monde. |
| E393 | VS16 (P1, Accessibilité) terminé : contraste, remappage. Les critères de rendu, d’accessibilité et d’animations relèvent des lots de présentation. Le son est exclu par le brief. |
| E395 | VS18 (P1, Polish) terminé : VFX, audio, animations. Les critères de rendu, d’accessibilité et d’animations relèvent des lots de présentation. Le son est exclu par le brief. |
| E466 | Tâche tâche 3 de la backlog (P0, Core) livrée : RNG déterministe et hash replay. La preuve de clôture demandée inclut une exécution du pipeline CI. Le lot fournit des essais locaux ciblés. |
| E469 | Tâche tâche 4 de la backlog (P0, Combat) livrée : State machine, ordonnancement. La preuve de clôture demandée inclut une exécution du pipeline CI. Le lot fournit des essais locaux ciblés. |
| E472 | Tâche tâche 5 de la backlog (P0, Combat) livrée : Dégâts, éléments, critiques. La preuve de clôture demandée inclut une exécution du pipeline CI. Le lot fournit des essais locaux ciblés. |
| E476 | Tâche tâche 6 de la backlog (P0, Combat) livrée : Statuts et consommables. La preuve de clôture demandée inclut une exécution du pipeline CI. Le lot fournit des essais locaux ciblés. |
| E479 | Tâche tâche 7 de la backlog (P0, Combat) livrée : Fuite, victoire, défaite. La preuve de clôture demandée inclut une exécution du pipeline CI. Le lot fournit des essais locaux ciblés. |
| E487 | Tâche tâche 9 de la backlog (P0, Jobs) livrée : Métiers, compétences, spécialisations. La preuve de clôture demandée inclut une exécution du pipeline CI. Le lot fournit des essais locaux ciblés. |
| E491 | Tâche tâche 10 de la backlog (P0, Inventory) livrée : Inventaire, loot, économie. La preuve de clôture demandée inclut une exécution du pipeline CI. Le lot fournit des essais locaux ciblés. |
| E495 | Tâche tâche 11 de la backlog (P0, Quests) livrée : Quêtes et dialogues déclaratifs. La preuve de clôture demandée inclut une exécution du pipeline CI. Le lot fournit des essais locaux ciblés. |
| E514 | Tâche tâche 17 de la backlog (P0, Creatures) livrée : Recrutement et affinité. La preuve de clôture demandée inclut une exécution du pipeline CI. Le lot fournit des essais locaux ciblés. |
| E517 | Tâche tâche 18 de la backlog (P0, Creatures) livrée : Évolution et réserve. La preuve de clôture demandée inclut une exécution du pipeline CI. Le lot fournit des essais locaux ciblés. |

## Écarts proposés hors de la sélection

La matrice générale propose notamment des arbitrages sur le gestionnaire de workspaces (E005, E099, E458, E459), les menus React (E102, E390), la couche IndexedDB/Dexie (E107), le lint (E108), GitLab CI (E109), la validation humaine et ses conditions (E273, E849, E877, E895, E908, E926, E1023). Ces lignes attendent une décision dans la matrice générale. La sélection des 259 lignes du moteur ne contient aucune ligne marquée comme écart proposé.

## Mesures et relectures

Les essais locaux restent limités aux fichiers ciblés. Les tests de l’auteur ont tué 112 mutations d’exécution et 10 mutations des contrats au typage. Les journaux locaux de ces contre-épreuves sont dans le dossier ignoré .codex-logs. L’orchestrateur et le relecteur adverse doivent reprendre les sources originales et les contre-épreuves sur un clone neuf. Le pipeline de rendu, les planches, les essais navigateur et la publication relèvent des lots suivants.

## Lot 1b — Contenu et sauvegarde

210 exigences prouvées sur 232 dans la matrice du lot. Les corrections de l’équilibrage, du lint et de T16 sont comptées dans les identifiants de cette matrice. Les six choix du lot moteur sont documentés avec leur passage source et un exemple dans [les règles de combat](game-rules/combat.md#choix-dimplémentation-du-lot-moteur).

La recherche Graphify sur les planches, la chaîne graphique, les tests et les arbitrages a renvoyé 141 nœuds. Les 14 empreintes Drive concordent et 48 fichiers lus correspondent à leurs entrées dans l’archive d’origine. Les sources réutilisées comprennent le contrat TypeScript, le chapitre des algorithmes versionnés et les scénarios de la tranche verticale. Le rapport de validation local confirme 12 créatures, 8 métiers, 15 quêtes, un boss et 17 lieux accessibles dans le graphe logique.

Le catalogue comprend les deux quêtes principales jouables, une par version. Les 13 autres quêtes sont des plans validés et exécutés dans le réducteur de quête. Leurs déclencheurs restent à intégrer au parcours. La validation de carte, la revue visuelle, la CI, la revue adverse et la publication suivent leurs procédures respectives.

### Preuves

| Exigence | Où c’est prouvé |
| --- | --- |
| E020 | [source-content.test.ts](../tests/unit/source-content.test.ts#L20) |
| E040 | [source-content.test.ts](../tests/unit/source-content.test.ts#L60) |
| E041 | [source-content.test.ts](../tests/unit/source-content.test.ts#L30) |
| E042 | [source-content.test.ts](../tests/unit/source-content.test.ts#L438) |
| E043 | [source-content.test.ts](../tests/unit/source-content.test.ts#L327) |
| E056 | [source-content.test.ts](../tests/unit/source-content.test.ts#L99) |
| E063 | [played-content.test.ts](../tests/unit/played-content.test.ts) |
| E098 | [save.test.ts](../tests/unit/save.test.ts#L16) |
| E106 | [source-content.test.ts](../tests/unit/source-content.test.ts#L20) |
| E108 | [Script lint](../package.json) et [configuration plate](../eslint.config.mjs). Le pipeline existant appelle ce script. |
| E117 | [source-content.test.ts](../tests/unit/source-content.test.ts#L20) |
| E129 | [save.test.ts](../tests/unit/save.test.ts#L58) |
| E131 | [source-content.test.ts](../tests/unit/source-content.test.ts#L363) |
| E132 | [storage.test.ts](../tests/unit/storage.test.ts#L13) |
| E133 | [save.test.ts](../tests/unit/save.test.ts#L41) |
| E134 | [source-content.test.ts](../tests/unit/source-content.test.ts#L30) |
| E135 | [source-content.test.ts](../tests/unit/source-content.test.ts#L47) |
| E136 | [source-content.test.ts](../tests/unit/source-content.test.ts#L30) |
| E153 | [source-content.test.ts](../tests/unit/source-content.test.ts#L20) |
| E154 | [save.test.ts](../tests/unit/save.test.ts#L58) |
| E155 | [save.test.ts](../tests/unit/save.test.ts#L58) |
| E192 | [source-content.test.ts](../tests/unit/source-content.test.ts#L73) |
| E199 | [simulation.test.ts](../tests/unit/simulation.test.ts#L20) |
| E200 | [simulation.test.ts](../tests/unit/simulation.test.ts#L20) |
| E218 | [source-content.test.ts](../tests/unit/source-content.test.ts#L327) |
| E221 | [source-content.test.ts](../tests/unit/source-content.test.ts#L107) |
| E222 | [played-content.test.ts](../tests/unit/played-content.test.ts) |
| E223 | [source-content.test.ts](../tests/unit/source-content.test.ts#L90) |
| E224 | [played-content.test.ts](../tests/unit/played-content.test.ts) |
| E225 | [source-content.test.ts](../tests/unit/source-content.test.ts#L147) |
| E227 | [source-content.test.ts](../tests/unit/source-content.test.ts#L385) |
| E229 | [source-content.test.ts](../tests/unit/source-content.test.ts#L338) |
| E234 | [source-content.test.ts](../tests/unit/source-content.test.ts#L20) |
| E241 | [source-content.test.ts](../tests/unit/source-content.test.ts#L60) |
| E242 | [save.test.ts](../tests/unit/save.test.ts#L58) |
| E249 | [source-content.test.ts](../tests/unit/source-content.test.ts#L338) |
| E316 | [source-content.test.ts](../tests/unit/source-content.test.ts#L99) |
| E329 | [source-content.test.ts](../tests/unit/source-content.test.ts#L147) |
| E338 | [storage.test.ts](../tests/unit/storage.test.ts#L42) |
| E346 | [source-content.test.ts](../tests/unit/source-content.test.ts#L350) |
| E348 | [save.test.ts](../tests/unit/save.test.ts#L16) |
| E368 | [save.test.ts](../tests/unit/save.test.ts#L16) |
| E369 | [save.test.ts](../tests/unit/save.test.ts#L26) · [save.test.ts](../tests/unit/save.test.ts#L115) |
| E376 | [source-content.test.ts](../tests/unit/source-content.test.ts#L20) |
| E397 | [source-content.test.ts](../tests/unit/source-content.test.ts#L147) |
| E398 | [source-content.test.ts](../tests/unit/source-content.test.ts#L147) |
| E403 | [source-content.test.ts](../tests/unit/source-content.test.ts#L147) |
| E404 | [source-content.test.ts](../tests/unit/source-content.test.ts#L120) |
| E464 | [source-schemas.test.ts](../tests/unit/source-schemas.test.ts#L134) |
| E465 | [source-content.test.ts](../tests/unit/source-content.test.ts#L20) |
| E512 | [storage.test.ts](../tests/unit/storage.test.ts#L13) |
| E513 | [save.test.ts](../tests/unit/save.test.ts#L41) |
| E566 | [save.test.ts](../tests/unit/save.test.ts#L142) |
| E570 | [save.test.ts](../tests/unit/save.test.ts#L58) |
| E571 | [save.test.ts](../tests/unit/save.test.ts#L58) |
| E572 | [save.test.ts](../tests/unit/save.test.ts#L58) |
| E573 | [source-schemas.test.ts](../tests/unit/source-schemas.test.ts#L43) |
| E574 | [source-schemas.test.ts](../tests/unit/source-schemas.test.ts#L43) |
| E575 | [source-schemas.test.ts](../tests/unit/source-schemas.test.ts#L44) |
| E576 | [source-schemas.test.ts](../tests/unit/source-schemas.test.ts#L45) |
| E577 | [source-schemas.test.ts](../tests/unit/source-schemas.test.ts#L46) |
| E578 | [source-schemas.test.ts](../tests/unit/source-schemas.test.ts#L47) |
| E579 | [source-schemas.test.ts](../tests/unit/source-schemas.test.ts#L48) |
| E580 | [source-schemas.test.ts](../tests/unit/source-schemas.test.ts#L49) |
| E581 | [source-schemas.test.ts](../tests/unit/source-schemas.test.ts#L50) |
| E582 | [source-schemas.test.ts](../tests/unit/source-schemas.test.ts#L53) |
| E583 | [source-schemas.test.ts](../tests/unit/source-schemas.test.ts#L53) |
| E584 | [source-schemas.test.ts](../tests/unit/source-schemas.test.ts#L54) |
| E585 | [source-schemas.test.ts](../tests/unit/source-schemas.test.ts#L55) |
| E586 | [source-schemas.test.ts](../tests/unit/source-schemas.test.ts#L56) |
| E587 | [source-schemas.test.ts](../tests/unit/source-schemas.test.ts#L57) |
| E588 | [source-schemas.test.ts](../tests/unit/source-schemas.test.ts#L58) |
| E589 | [source-schemas.test.ts](../tests/unit/source-schemas.test.ts#L61) |
| E590 | [source-schemas.test.ts](../tests/unit/source-schemas.test.ts#L61) |
| E591 | [source-schemas.test.ts](../tests/unit/source-schemas.test.ts#L62) |
| E592 | [source-schemas.test.ts](../tests/unit/source-schemas.test.ts#L63) |
| E593 | [source-schemas.test.ts](../tests/unit/source-schemas.test.ts#L64) |
| E594 | [source-schemas.test.ts](../tests/unit/source-schemas.test.ts#L65) |
| E595 | [source-schemas.test.ts](../tests/unit/source-schemas.test.ts#L66) |
| E596 | [source-schemas.test.ts](../tests/unit/source-schemas.test.ts#L67) |
| E597 | [source-schemas.test.ts](../tests/unit/source-schemas.test.ts#L70) |
| E598 | [source-schemas.test.ts](../tests/unit/source-schemas.test.ts#L70) |
| E599 | [source-schemas.test.ts](../tests/unit/source-schemas.test.ts#L71) |
| E600 | [source-schemas.test.ts](../tests/unit/source-schemas.test.ts#L72) |
| E601 | [source-schemas.test.ts](../tests/unit/source-schemas.test.ts#L73) |
| E602 | [source-schemas.test.ts](../tests/unit/source-schemas.test.ts#L74) |
| E603 | [source-schemas.test.ts](../tests/unit/source-schemas.test.ts#L75) |
| E604 | [source-schemas.test.ts](../tests/unit/source-schemas.test.ts#L78) |
| E605 | [source-schemas.test.ts](../tests/unit/source-schemas.test.ts#L78) |
| E606 | [source-schemas.test.ts](../tests/unit/source-schemas.test.ts#L79) |
| E607 | [source-schemas.test.ts](../tests/unit/source-schemas.test.ts#L80) |
| E608 | [source-schemas.test.ts](../tests/unit/source-schemas.test.ts#L81) |
| E609 | [source-schemas.test.ts](../tests/unit/source-schemas.test.ts#L82) |
| E610 | [source-schemas.test.ts](../tests/unit/source-schemas.test.ts#L83) |
| E611 | [source-schemas.test.ts](../tests/unit/source-schemas.test.ts#L84) |
| E612 | [source-schemas.test.ts](../tests/unit/source-schemas.test.ts#L85) |
| E613 | [source-schemas.test.ts](../tests/unit/source-schemas.test.ts#L86) |
| E614 | [source-schemas.test.ts](../tests/unit/source-schemas.test.ts#L87) |
| E615 | [source-schemas.test.ts](../tests/unit/source-schemas.test.ts#L90) |
| E616 | [source-schemas.test.ts](../tests/unit/source-schemas.test.ts#L90) |
| E617 | [source-schemas.test.ts](../tests/unit/source-schemas.test.ts#L91) |
| E618 | [source-schemas.test.ts](../tests/unit/source-schemas.test.ts#L92) |
| E619 | [source-schemas.test.ts](../tests/unit/source-schemas.test.ts#L95) |
| E620 | [source-schemas.test.ts](../tests/unit/source-schemas.test.ts#L95) |
| E621 | [source-schemas.test.ts](../tests/unit/source-schemas.test.ts#L96) |
| E622 | [source-schemas.test.ts](../tests/unit/source-schemas.test.ts#L97) |
| E623 | [source-schemas.test.ts](../tests/unit/source-schemas.test.ts#L98) |
| E624 | [source-schemas.test.ts](../tests/unit/source-schemas.test.ts#L99) |
| E625 | [source-schemas.test.ts](../tests/unit/source-schemas.test.ts#L100) |
| E626 | [source-schemas.test.ts](../tests/unit/source-schemas.test.ts#L103) |
| E627 | [source-schemas.test.ts](../tests/unit/source-schemas.test.ts#L103) |
| E628 | [source-schemas.test.ts](../tests/unit/source-schemas.test.ts#L104) |
| E629 | [source-schemas.test.ts](../tests/unit/source-schemas.test.ts#L105) |
| E630 | [source-schemas.test.ts](../tests/unit/source-schemas.test.ts#L106) |
| E631 | [source-schemas.test.ts](../tests/unit/source-schemas.test.ts#L107) |
| E632 | [source-schemas.test.ts](../tests/unit/source-schemas.test.ts#L108) |
| E633 | [source-schemas.test.ts](../tests/unit/source-schemas.test.ts#L109) |
| E634 | [source-schemas.test.ts](../tests/unit/source-schemas.test.ts#L110) |
| E635 | [source-schemas.test.ts](../tests/unit/source-schemas.test.ts#L113) |
| E636 | [source-schemas.test.ts](../tests/unit/source-schemas.test.ts#L113) |
| E637 | [source-schemas.test.ts](../tests/unit/source-schemas.test.ts#L114) |
| E638 | [source-schemas.test.ts](../tests/unit/source-schemas.test.ts#L115) |
| E639 | [source-schemas.test.ts](../tests/unit/source-schemas.test.ts#L116) |
| E640 | [source-schemas.test.ts](../tests/unit/source-schemas.test.ts#L117) |
| E641 | [source-schemas.test.ts](../tests/unit/source-schemas.test.ts#L118) |
| E642 | [source-schemas.test.ts](../tests/unit/source-schemas.test.ts#L119) |
| E643 | [source-schemas.test.ts](../tests/unit/source-schemas.test.ts#L120) |
| E644 | [source-schemas.test.ts](../tests/unit/source-schemas.test.ts#L121) |
| E645 | [source-schemas.test.ts](../tests/unit/source-schemas.test.ts#L124) |
| E646 | [source-schemas.test.ts](../tests/unit/source-schemas.test.ts#L134) |
| E647 | [source-content.test.ts](../tests/unit/source-content.test.ts#L157) |
| E648 | [source-content.test.ts](../tests/unit/source-content.test.ts#L157) |
| E649 | [source-content.test.ts](../tests/unit/source-content.test.ts#L157) |
| E650 | [source-content.test.ts](../tests/unit/source-content.test.ts#L157) |
| E651 | [source-content.test.ts](../tests/unit/source-content.test.ts#L165) |
| E652 | [source-content.test.ts](../tests/unit/source-content.test.ts#L165) |
| E653 | [source-content.test.ts](../tests/unit/source-content.test.ts#L165) |
| E654 | [source-content.test.ts](../tests/unit/source-content.test.ts#L165) |
| E655 | [source-content.test.ts](../tests/unit/source-content.test.ts#L173) |
| E656 | [source-content.test.ts](../tests/unit/source-content.test.ts#L173) |
| E657 | [source-content.test.ts](../tests/unit/source-content.test.ts#L173) |
| E658 | [source-content.test.ts](../tests/unit/source-content.test.ts#L173) |
| E659 | [source-content.test.ts](../tests/unit/source-content.test.ts#L181) |
| E660 | [source-content.test.ts](../tests/unit/source-content.test.ts#L181) |
| E661 | [source-content.test.ts](../tests/unit/source-content.test.ts#L181) |
| E662 | [source-content.test.ts](../tests/unit/source-content.test.ts#L181) |
| E663 | [source-content.test.ts](../tests/unit/source-content.test.ts#L189) |
| E664 | [source-content.test.ts](../tests/unit/source-content.test.ts#L189) |
| E665 | [source-content.test.ts](../tests/unit/source-content.test.ts#L189) |
| E666 | [source-content.test.ts](../tests/unit/source-content.test.ts#L189) |
| E667 | [source-content.test.ts](../tests/unit/source-content.test.ts#L197) |
| E668 | [source-content.test.ts](../tests/unit/source-content.test.ts#L197) |
| E669 | [source-content.test.ts](../tests/unit/source-content.test.ts#L197) |
| E670 | [source-content.test.ts](../tests/unit/source-content.test.ts#L197) |
| E671 | [source-content.test.ts](../tests/unit/source-content.test.ts#L205) |
| E672 | [source-content.test.ts](../tests/unit/source-content.test.ts#L205) |
| E673 | [source-content.test.ts](../tests/unit/source-content.test.ts#L205) |
| E674 | [source-content.test.ts](../tests/unit/source-content.test.ts#L205) |
| E675 | [source-content.test.ts](../tests/unit/source-content.test.ts#L213) |
| E676 | [source-content.test.ts](../tests/unit/source-content.test.ts#L213) |
| E677 | [source-content.test.ts](../tests/unit/source-content.test.ts#L213) |
| E678 | [source-content.test.ts](../tests/unit/source-content.test.ts#L213) |
| E679 | [source-content.test.ts](../tests/unit/source-content.test.ts#L221) |
| E680 | [source-content.test.ts](../tests/unit/source-content.test.ts#L221) |
| E681 | [source-content.test.ts](../tests/unit/source-content.test.ts#L221) |
| E682 | [source-content.test.ts](../tests/unit/source-content.test.ts#L221) |
| E683 | [source-content.test.ts](../tests/unit/source-content.test.ts#L229) |
| E684 | [source-content.test.ts](../tests/unit/source-content.test.ts#L229) |
| E685 | [source-content.test.ts](../tests/unit/source-content.test.ts#L229) |
| E686 | [source-content.test.ts](../tests/unit/source-content.test.ts#L229) |
| E687 | [source-content.test.ts](../tests/unit/source-content.test.ts#L237) |
| E688 | [source-content.test.ts](../tests/unit/source-content.test.ts#L237) |
| E689 | [source-content.test.ts](../tests/unit/source-content.test.ts#L237) |
| E690 | [source-content.test.ts](../tests/unit/source-content.test.ts#L237) |
| E691 | [source-content.test.ts](../tests/unit/source-content.test.ts#L245) |
| E692 | [source-content.test.ts](../tests/unit/source-content.test.ts#L245) |
| E693 | [source-content.test.ts](../tests/unit/source-content.test.ts#L245) |
| E694 | [source-content.test.ts](../tests/unit/source-content.test.ts#L245) |
| E695 | [source-content.test.ts](../tests/unit/source-content.test.ts#L253) |
| E696 | [source-content.test.ts](../tests/unit/source-content.test.ts#L253) |
| E697 | [source-content.test.ts](../tests/unit/source-content.test.ts#L257) |
| E698 | [source-content.test.ts](../tests/unit/source-content.test.ts#L257) |
| E699 | [source-content.test.ts](../tests/unit/source-content.test.ts#L261) |
| E700 | [source-content.test.ts](../tests/unit/source-content.test.ts#L261) |
| E701 | [source-content.test.ts](../tests/unit/source-content.test.ts#L265) |
| E702 | [source-content.test.ts](../tests/unit/source-content.test.ts#L265) |
| E703 | [source-content.test.ts](../tests/unit/source-content.test.ts#L269) |
| E704 | [source-content.test.ts](../tests/unit/source-content.test.ts#L269) |
| E705 | [source-content.test.ts](../tests/unit/source-content.test.ts#L273) |
| E706 | [source-content.test.ts](../tests/unit/source-content.test.ts#L273) |
| E707 | [source-content.test.ts](../tests/unit/source-content.test.ts#L277) |
| E708 | [source-content.test.ts](../tests/unit/source-content.test.ts#L277) |
| E709 | [source-content.test.ts](../tests/unit/source-content.test.ts#L281) |
| E710 | [source-content.test.ts](../tests/unit/source-content.test.ts#L281) |
| E711 | [source-content.test.ts](../tests/unit/source-content.test.ts#L285) |
| E712 | [source-content.test.ts](../tests/unit/source-content.test.ts#L285) |
| E713 | [source-content.test.ts](../tests/unit/source-content.test.ts#L285) |
| E714 | [source-content.test.ts](../tests/unit/source-content.test.ts#L285) |
| E715 | [source-content.test.ts](../tests/unit/source-content.test.ts#L285) |
| E716 | [source-content.test.ts](../tests/unit/source-content.test.ts#L295) |
| E717 | [source-content.test.ts](../tests/unit/source-content.test.ts#L295) |
| E718 | [source-content.test.ts](../tests/unit/source-content.test.ts#L295) |
| E719 | [source-content.test.ts](../tests/unit/source-content.test.ts#L301) |
| E720 | [source-content.test.ts](../tests/unit/source-content.test.ts#L301) |
| E721 | [source-content.test.ts](../tests/unit/source-content.test.ts#L301) |
| E722 | [source-content.test.ts](../tests/unit/source-content.test.ts#L301) |
| E723 | [source-content.test.ts](../tests/unit/source-content.test.ts#L301) |
| E724 | [source-content.test.ts](../tests/unit/source-content.test.ts#L321) |
| E725 | [source-content.test.ts](../tests/unit/source-content.test.ts#L321) |
| E726 | [source-content.test.ts](../tests/unit/source-content.test.ts#L321) |

### Exigences ouvertes

| Exigence | Raison |
| --- | --- |
| E031 | L’ordre historique entre le chantier PWA et la sauvegarde ne peut pas être attesté. La PWA préexistait au lot. |
| E037 | La validation du build est verte localement. Le constat demandé en CI reste à produire. |
| E039 | Le build contrôle tous les JSON livrés. Le générateur de la factory relève d’un chantier distinct. |
| E044 | La preuve inclut l’accessibilité des commandes et écrans. Elle relève du lot interface et des essais de bout en bout. |
| E051 | La revue fonctionnelle du parcours complet sans paiement ni compte relève des essais d’intégration. |
| E085 | La persistance de l’instantané est testée. Le déclenchement automatique aux points de repos et lors des transitions sûres reste à éprouver côté navigateur. |
| E142 | Le chargeur du lot utilise des fichiers JSON statiques. Le contrôle demandé pour le pipeline de génération complet reste ouvert. |
| E201 | Le village existe dans le graphe et le parcours logique. La preuve demande aussi la carte du prologue. |
| E202 | La forêt existe dans le graphe et les rencontres. La preuve demande aussi la carte du chapitre. |
| E209 | Le récit annonce les Sept Flammes. Le MVP ne joue que la première. La preuve attend sept drapeaux de restauration. |
| E213 | Identité du héros testée par le contenu. L’exigence demande aussi le sprite. |
| E214 | Identité de la mage testée par le contenu. L’exigence demande aussi le sprite. |
| E215 | Identité du gardien testée par le contenu. L’exigence demande aussi le sprite. |
| E216 | Identité de l’éclaireur testée par le contenu. L’exigence demande aussi le sprite. |
| E217 | Églantine intervient dans le dialogue initial. L’exigence demande aussi le sprite. |
| E220 | Le graphe logique relie le village, la forêt et le sanctuaire. Les cartes et la preuve de bout en bout relèvent du lot monde. |
| E315 | Les quatre définitions existent. Le Guérisseur n’est pas proposé comme métier de départ aux quatre héros du parcours actuel. |
| E463 | Contrats et validateurs livrés. La définition de terminé demande aussi le résultat de la CI. |
| E511 | Migrations et transactions en mémoire testées. La définition de terminé demande aussi le résultat de la CI. |
| E520 | Validateur et rapport de build disponibles. La définition de terminé demande aussi le résultat de la CI et le chantier de génération. |
| E966 | La demande d’exemple de la factory décrit une variante particulière de Flammèche avec trois compétences et une évolution au niveau 10. Les fichiers d’origine importés prescrivent une évolution au niveau 12. |
| E999 | Les créatures, compétences, quêtes et dialogues sont présents. Les cartes sont réservées au lot monde. |

### Persistance et revue

L’essai IndexedDB en mémoire confirme qu’une transaction interrompue laisse en place le snapshot précédent. L’adaptateur existant peut annoncer le succès au retour de la requête avant la validation de la transaction. Un abandon tardif peut donc démentir l’accusé d’écriture de l’interface.

La première mesure d’équilibrage a échoué avec 1 000 victoires sur 1 000 dans les quatre rencontres du slice. Les résultats des deux versions sont archivés dans [les règles de rejeu](game-rules/rejeu.md#mesure-des-rencontres). Les journaux locaux contiennent les 96 contre-épreuves exécutées par l’auteur et le rapport du build.

Le scénario navigateur existant s’arrête à la première défaite. Avec les taux mesurés, le contrôle de ce parcours devra couvrir la reprise au point de repos.

## Lot 1c — Monde, cartes et quêtes

73 exigences du lot prouvées sur 87, auxquelles s’ajoute la reprise E224. 14 lignes restent ouvertes.

Les 16 plans JSON et le graphe original du slice proviennent de la spécification de David. Les tests régénèrent les 16 aperçus depuis les plans et comparent leurs empreintes aux fichiers texte d’origine. Trois plans sont chargés par le parcours du MVP. Le [document de règles](game-rules/cartes-et-parcours.md) précise les correspondances, les conditions de passage et les exemples de rejeu.

La spécification originale (`docs/04_narration_et_regions.md.txt`) indique « MVP : village, forêt, sanctuaire racines, 4 héros, 12 ennemis, 6 espèces recrutables, 15 quêtes, 1 boss. » Un seul parcours utilise une seule version de La première flamme. La réserve du sanctuaire complète les treize quêtes secondaires existantes. Elle se débloque après La ronde des lanternes et demande deux herbes dans l’antichambre.

### Preuves

| Exigence | Où c’est prouvé |
| --- | --- |
| E027 | [Ordre de livraison](#antériorité-et-arbitrages) |
| E082 | [world.test.ts](../tests/unit/world.test.ts#L9) |
| E083 | [mvp-world.test.ts](../tests/unit/mvp-world.test.ts#L109) · [source-maps.test.ts](../tests/unit/source-maps.test.ts#L90) |
| E115 | [world.test.ts](../tests/unit/world.test.ts#L48) |
| E152 | [world.test.ts](../tests/unit/world.test.ts#L48) |
| E193 | [source-maps.test.ts](../tests/unit/source-maps.test.ts#L34) |
| E194 | [mvp-world.test.ts](../tests/unit/mvp-world.test.ts#L97) · [source-maps.test.ts](../tests/unit/source-maps.test.ts#L34) |
| E195 | [source-maps.test.ts](../tests/unit/source-maps.test.ts#L34) |
| E196 | [source-maps.test.ts](../tests/unit/source-maps.test.ts#L34) |
| E197 | [source-maps.test.ts](../tests/unit/source-maps.test.ts#L34) |
| E201 | [mvp-world.test.ts](../tests/unit/mvp-world.test.ts#L131) |
| E202 | [mvp-world.test.ts](../tests/unit/mvp-world.test.ts#L131) |
| E209 | [mvp-world.test.ts](../tests/unit/mvp-world.test.ts#L55) |
| E211 | [mvp-world.test.ts](../tests/unit/mvp-world.test.ts#L131) |
| E224 | [played-content.test.ts](../tests/unit/played-content.test.ts) · [parcours.spec.ts](../tests/e2e/parcours.spec.ts) |
| E236 | [mvp-world.test.ts](../tests/unit/mvp-world.test.ts#L161) · [source-maps.test.ts](../tests/unit/source-maps.test.ts#L34) |
| E240 | [mvp-world.test.ts](../tests/unit/mvp-world.test.ts#L131) |
| E252 | [mvp-world.test.ts](../tests/unit/mvp-world.test.ts#L97) |
| E315 | [mvp-world.test.ts](../tests/unit/mvp-world.test.ts#L35) |
| E340 | [mvp-world.test.ts](../tests/unit/mvp-world.test.ts#L7) |
| E341 | [mvp-world.test.ts](../tests/unit/mvp-world.test.ts#L7) |
| E342 | [mvp-world.test.ts](../tests/unit/mvp-world.test.ts#L7) |
| E343 | [world.test.ts](../tests/unit/world.test.ts#L31) · [mvp-world.test.ts](../tests/unit/mvp-world.test.ts#L200) |
| E364 | [world.test.ts](../tests/unit/world.test.ts#L9) |
| E365 | [mvp-world.test.ts](../tests/unit/mvp-world.test.ts#L109) |
| E366 | [mvp-world.test.ts](../tests/unit/mvp-world.test.ts#L131) |
| E377 | [mvp-world.test.ts](../tests/unit/mvp-world.test.ts#L131) |
| E407 | [mvp-world.test.ts](../tests/unit/mvp-world.test.ts#L7) |
| E408 | [mvp-world.test.ts](../tests/unit/mvp-world.test.ts#L7) |
| E409 | [mvp-world.test.ts](../tests/unit/mvp-world.test.ts#L7) |
| E410 | [world.test.ts](../tests/unit/world.test.ts#L64) · [mvp-world.test.ts](../tests/unit/mvp-world.test.ts#L200) |
| E411 | [world.test.ts](../tests/unit/world.test.ts#L64) · [mvp-world.test.ts](../tests/unit/mvp-world.test.ts#L200) |
| E412 | [world.test.ts](../tests/unit/world.test.ts#L64) |
| E413 | [world.test.ts](../tests/unit/world.test.ts#L64) |
| E414 | [world.test.ts](../tests/unit/world.test.ts#L9) |
| E415 | [mvp-world.test.ts](../tests/unit/mvp-world.test.ts#L109) |
| E416 | [world.test.ts](../tests/unit/world.test.ts#L64) · [mvp-world.test.ts](../tests/unit/mvp-world.test.ts#L200) |
| E499 | [source-maps.test.ts](../tests/unit/source-maps.test.ts#L34) |
| E500 | [mvp-world.test.ts](../tests/unit/mvp-world.test.ts#L97) |
| E501 | [mvp-world.test.ts](../tests/unit/mvp-world.test.ts#L75) |
| E503 | [mvp-world.test.ts](../tests/unit/mvp-world.test.ts#L187) |
| E504 | [world.test.ts](../tests/unit/world.test.ts#L64) |
| E738 | [source-maps.test.ts](../tests/unit/source-maps.test.ts#L11) |
| E739 | [source-maps.test.ts](../tests/unit/source-maps.test.ts#L11) |
| E740 | [source-maps.test.ts](../tests/unit/source-maps.test.ts#L11) |
| E741 | [mvp-world.test.ts](../tests/unit/mvp-world.test.ts#L24) · [source-maps.test.ts](../tests/unit/source-maps.test.ts#L11) |
| E742 | [source-maps.test.ts](../tests/unit/source-maps.test.ts#L11) |
| E743 | [source-maps.test.ts](../tests/unit/source-maps.test.ts#L11) |
| E744 | [source-maps.test.ts](../tests/unit/source-maps.test.ts#L11) |
| E745 | [source-maps.test.ts](../tests/unit/source-maps.test.ts#L12) |
| E746 | [source-maps.test.ts](../tests/unit/source-maps.test.ts#L12) |
| E747 | [source-maps.test.ts](../tests/unit/source-maps.test.ts#L12) |
| E748 | [mvp-world.test.ts](../tests/unit/mvp-world.test.ts#L24) · [source-maps.test.ts](../tests/unit/source-maps.test.ts#L12) |
| E749 | [source-maps.test.ts](../tests/unit/source-maps.test.ts#L12) |
| E750 | [source-maps.test.ts](../tests/unit/source-maps.test.ts#L12) |
| E753 | [source-maps.test.ts](../tests/unit/source-maps.test.ts#L13) |
| E760 | [source-maps.test.ts](../tests/unit/source-maps.test.ts#L14) |
| E816 | [source-maps.test.ts](../tests/unit/source-maps.test.ts#L23) |
| E817 | [source-maps.test.ts](../tests/unit/source-maps.test.ts#L23) |
| E818 | [source-maps.test.ts](../tests/unit/source-maps.test.ts#L23) |
| E819 | [source-maps.test.ts](../tests/unit/source-maps.test.ts#L23) |
| E820 | [source-maps.test.ts](../tests/unit/source-maps.test.ts#L23) |
| E821 | [source-maps.test.ts](../tests/unit/source-maps.test.ts#L23) |
| E822 | [source-maps.test.ts](../tests/unit/source-maps.test.ts#L24) |
| E823 | [source-maps.test.ts](../tests/unit/source-maps.test.ts#L24) |
| E824 | [source-maps.test.ts](../tests/unit/source-maps.test.ts#L24) |
| E825 | [source-maps.test.ts](../tests/unit/source-maps.test.ts#L24) |
| E826 | [source-maps.test.ts](../tests/unit/source-maps.test.ts#L24) |
| E829 | [source-maps.test.ts](../tests/unit/source-maps.test.ts#L11) |
| E830 | [source-maps.test.ts](../tests/unit/source-maps.test.ts#L12) |
| E841 | [source-maps.test.ts](../tests/unit/source-maps.test.ts#L23) |
| E842 | [source-maps.test.ts](../tests/unit/source-maps.test.ts#L24) |
| E843 | [source-maps.test.ts](../tests/unit/source-maps.test.ts#L34) |
| E870 | [mvp-world.test.ts](../tests/unit/mvp-world.test.ts#L131) · [source-maps.test.ts](../tests/unit/source-maps.test.ts#L121) |

### Preuves ouvertes

| Exigence | Raison |
| --- | --- |
| E011 | Enrichissement graphique et capture réservés au lot de rendu. |
| E080 | Déplacements testés dans le moteur. La preuve dans l’adaptateur exige un parcours navigateur. |
| E081 | Interactions testées dans le moteur. La preuve E2E est hors lot. |
| E084 | Les rencontres sont associées à des lieux fixes. La visibilité à l’écran relève du lot de rendu. |
| E097 | Le chargement réel d’une région dans le jeu et sa mesure nécessitent le navigateur. |
| E212 | Le graphe du MVP ne spécifie aucun raccourci conditionnel distinct de ses portes. Aucun raccourci supplémentaire n’a été ajouté. |
| E220 | Les trois cartes sont chargées et le moteur les parcourt. La preuve E2E reste à produire. |
| E251 | Cartes Tiled et enrichissement graphique réservés au lot de rendu. |
| E310 | Les tests de moteur rejouent l’énigme complète. La preuve E2E du temple reste à produire. |
| E344 | Les cartes Tiled détaillées et leurs captures relèvent du lot de rendu. |
| E498 | Cartes, collisions et déclencheurs testés localement. La validation CI reste à produire. |
| E502 | Transitions et checkpoints testés localement. La validation CI reste à produire. |
| E871 | Parcours en largeur prouvés. La qualification avec preuve E2E reste à produire. |
| E999 | Le catalogue de jeu est dans `content/monsters/`. Les données sources restent dans `content/v1.0/creatures/`. |

### Antériorité et arbitrages

L’historique place la livraison des cartes du lot 1c après le moteur ([progression et inventaire](../packages/characters/src/progression.ts)) et les passes contenu et sauvegarde terminées au commit `48bf057`. Le premier graphe du slice avait été livré avec le moteur au commit `d033660`. Cette passe conserve le graphe original et lui adjoint les coordonnées et déclencheurs du MVP.

La source du slice, section Groupe, dit « Métiers de départ : gardien, mage, guérisseur, éclaireur. » Le document fonctionnel, section Métiers, dit « autres personnages peuvent changer de métier au sanctuaire à partir du chapitre 2 ». Le choix initial de Guérisseur est proposé à Lila lors de son recrutement. Le changement de métier au sanctuaire relève du chapitre 2.

Le Village des Lucioles, la Forêt des Murmures et le sanctuaire des racines forment le parcours jouable. Le sanctuaire reprend le plan du donjon de la forêt. Les autres plans restent des références de validation. Les deux recettes de première flamme, du slice et de la version classique, utilisent ce parcours et gardent chacune leurs récompenses. Les six flammes suivantes sont annoncées à la fin du récit.

## Lot 3 — État antérieur de l’outillage, de la CI et de l’OSS

Exigences ci, docs, oss et factory du lot 3 : 89 prouvées, 66 ouvertes. Une ligne est prouvée par un test dont le titre porte son identifiant, ou par le fichier qui la réalise.

Pipeline (`.woodpecker/checks.yml`) : npm ci → lint → typecheck → G1 contrats et schémas → unitaires → propriétés → replays golden → G2 moteur et déterminisme (couverture fusionnée, scénarios P0) → G4 niveau atteignable et équilibrage → build (deux fois, empreintes comparées) → G3 atlas → ressources graphiques → G6 budget et CSP → SBOM → G0 provenance et licences → vulnérabilités → secrets → secrets, contre-épreuve. Puis `.woodpecker/e2e.yml` : G5 démarrage sous CSP → G5 e2e et captures.

### Preuves

| Exigence | Où c’est prouvé |
| --- | --- |
| E012 | [docs.test.ts](../tests/unit/docs.test.ts#L21) |
| E014 | [licenses.test.ts](../tests/unit/licenses.test.ts#L30) |
| E032 | [tsconfig.json](../tsconfig.json), étape typecheck de [checks.yml](../.woodpecker/checks.yml) |
| E033 | étape unitaires de [checks.yml](../.woodpecker/checks.yml) |
| E034 | fichiers fast-check classés par [ci-suite.ts](../scripts/ci-suite.ts) |
| E035 | [docs.test.ts](../tests/unit/docs.test.ts#L44) |
| E036 | [ci-pipeline.test.ts](../tests/unit/ci-pipeline.test.ts#L23) |
| E100 | [tsconfig.json](../tsconfig.json) (`strict`, `noUncheckedIndexedAccess`), étape typecheck de [checks.yml](../.woodpecker/checks.yml) |
| E101 | [vite.config.ts](../vite.config.ts) |
| E104 | [vitest.config.ts](../vitest.config.ts) |
| E108 | étape lint de [checks.yml](../.woodpecker/checks.yml) |
| E137 | [security.test.ts](../tests/unit/security.test.ts#L12) · [security.test.ts](../tests/unit/security.test.ts#L18) |
| E139 | [dist.test.ts](../tests/ci/dist.test.ts#L46) · [dist.test.ts](../tests/ci/dist.test.ts#L49) |
| E143 | [ci-pipeline.test.ts](../tests/unit/ci-pipeline.test.ts#L23) |
| E231 | [ci-pipeline.test.ts](../tests/unit/ci-pipeline.test.ts#L78) |
| E232 | [ci-pipeline.test.ts](../tests/unit/ci-pipeline.test.ts#L78) · [ci-pipeline.test.ts](../tests/unit/ci-pipeline.test.ts#L84) |
| E235 | [golden.test.ts](../tests/unit/golden.test.ts#L36) · [golden.test.ts](../tests/unit/golden.test.ts#L43) · [golden.test.ts](../tests/unit/golden.test.ts#L51) |
| E237 | étape G4 de [checks.yml](../.woodpecker/checks.yml), [simulation.test.ts](../tests/unit/simulation.test.ts), résultats dans [rejeu.md](game-rules/rejeu.md#mesure-des-rencontres) |
| E238 | [ci-pipeline.test.ts](../tests/unit/ci-pipeline.test.ts#L43) |
| E243 | [acceptance.test.ts](../tests/unit/acceptance.test.ts#L33) · [acceptance.test.ts](../tests/unit/acceptance.test.ts#L42) |
| E460 | [tsconfig.json](../tsconfig.json) |
| E461 | étape lint de [checks.yml](../.woodpecker/checks.yml), [eslint.config.mjs](../eslint.config.mjs), [.oxlintrc.json](../.oxlintrc.json) |
| E462 | [ci-pipeline.test.ts](../tests/unit/ci-pipeline.test.ts#L23) |
| E521 | étapes propriétés et replays golden de [checks.yml](../.woodpecker/checks.yml), [golden.test.ts](../tests/unit/golden.test.ts) |
| E522 | [ci-suite.ts](../scripts/ci-suite.ts) (suite « property »), étape propriétés de [checks.yml](../.woodpecker/checks.yml) |
| E523 | [golden.test.ts](../tests/unit/golden.test.ts#L36) · [golden.test.ts](../tests/unit/golden.test.ts#L43) |
| E544 | [licenses.test.ts](../tests/unit/licenses.test.ts#L30) |
| E546 | [docs.test.ts](../tests/unit/docs.test.ts#L74) |
| E547 | [docs.test.ts](../tests/unit/docs.test.ts#L74) |
| E848 | [checks.yml](../.woodpecker/checks.yml), scripts en ligne de commande de [scripts/](../scripts/) |
| E872 | [ci-pipeline.test.ts](../tests/unit/ci-pipeline.test.ts#L78) · [golden.test.ts](../tests/unit/golden.test.ts#L43) |
| E880 | [ci-pipeline.test.ts](../tests/unit/ci-pipeline.test.ts#L70) |
| E881 | [ci-pipeline.test.ts](../tests/unit/ci-pipeline.test.ts#L56) · [secrets.test.ts](../tests/ci/secrets.test.ts#L30) |
| E901 | [ci-pipeline.test.ts](../tests/unit/ci-pipeline.test.ts#L32) |
| E902 | [ci-pipeline.test.ts](../tests/unit/ci-pipeline.test.ts#L32) |
| E903 | [ci-pipeline.test.ts](../tests/unit/ci-pipeline.test.ts#L32) |
| E904 | [ci-pipeline.test.ts](../tests/unit/ci-pipeline.test.ts#L32) |
| E905 | [ci-pipeline.test.ts](../tests/unit/ci-pipeline.test.ts#L32) |
| E906 | [ci-pipeline.test.ts](../tests/unit/ci-pipeline.test.ts#L32) |
| E907 | [ci-pipeline.test.ts](../tests/unit/ci-pipeline.test.ts#L32) · [dist.test.ts](../tests/ci/dist.test.ts#L63) |
| E909 | [ci-pipeline.test.ts](../tests/unit/ci-pipeline.test.ts#L32) |
| E910 | [ci-pipeline.test.ts](../tests/unit/ci-pipeline.test.ts#L43) |
| E912 | [ci-pipeline.test.ts](../tests/unit/ci-pipeline.test.ts#L56) |
| E944 | [factory-request.test.ts](../tests/unit/factory-request.test.ts#L19) |
| E945 | [factory-request.test.ts](../tests/unit/factory-request.test.ts#L23) |
| E946 | [factory-request.test.ts](../tests/unit/factory-request.test.ts#L29) |
| E947 | [factory-request.test.ts](../tests/unit/factory-request.test.ts#L33) |
| E948 | [factory-request.test.ts](../tests/unit/factory-request.test.ts#L38) |
| E949 | [factory-request.test.ts](../tests/unit/factory-request.test.ts#L42) |
| E950 | [factory-request.test.ts](../tests/unit/factory-request.test.ts#L43) |
| E951 | [factory-request.test.ts](../tests/unit/factory-request.test.ts#L50) |
| E952 | [factory-request.test.ts](../tests/unit/factory-request.test.ts#L55) |
| E953 | [factory-request.test.ts](../tests/unit/factory-request.test.ts#L56) |
| E955 | [factory-request.test.ts](../tests/unit/factory-request.test.ts#L61) |
| E974 | [checks.yml](../.woodpecker/checks.yml) : images node et Playwright sans affichage, aucune étape interactive |
| E977 | [docs.test.ts](../tests/unit/docs.test.ts#L68) |
| E981 | [licenses.test.ts](../tests/unit/licenses.test.ts#L13) |
| E984 | [docs.test.ts](../tests/unit/docs.test.ts#L44) |
| E986 | [rendu-et-interface.md](reuse-decisions/rendu-et-interface.md) |
| E987 | [rng.md](reuse-decisions/rng.md), [validation-contenu.md](reuse-decisions/validation-contenu.md) |
| E989 | [outillage-qualite.md](reuse-decisions/outillage-qualite.md), [sbom-et-licences.md](reuse-decisions/sbom-et-licences.md) |
| E1000 | [contracts/factory_request.schema.json](../contracts/factory_request.schema.json) |
| E1001 | [tests/unit](../tests/unit/), [tests/e2e](../tests/e2e/), [tests/fixtures](../tests/fixtures/golden/) ; pas de dossier integration (voir ouvertes) |
| E1003 | [sbom/pestouille-rpg.cdx.json](../sbom/pestouille-rpg.cdx.json) |
| E1004 | [docs.test.ts](../tests/unit/docs.test.ts#L21) |
| E1005 | [docs.test.ts](../tests/unit/docs.test.ts#L21) |
| E1006 | sources TypeScript de [packages/](../packages/) publiées telles quelles |
| E1008 | [ci-pipeline.test.ts](../tests/unit/ci-pipeline.test.ts#L65) · [sbom.test.ts](../tests/unit/sbom.test.ts#L16) · [sbom.test.ts](../tests/unit/sbom.test.ts#L27) |
| E1009 | [sbom.test.ts](../tests/unit/sbom.test.ts#L47) |
| E1010 | [audit.test.ts](../tests/unit/audit.test.ts#L19) · [audit.test.ts](../tests/unit/audit.test.ts#L23) · [audit.test.ts](../tests/unit/audit.test.ts#L30) |
| E1011 | [SECURITY.md](../SECURITY.md#ce-que-fait-la-ci), [ADR 0002](adr/0002-sbom-depuis-le-lockfile.md) |
| E1012 | [ci-pipeline.test.ts](../tests/unit/ci-pipeline.test.ts#L56) · [secrets.test.ts](../tests/ci/secrets.test.ts#L39) |
| E1015 | [ci-pipeline.test.ts](../tests/unit/ci-pipeline.test.ts#L70) |
| E1017 | [docs.test.ts](../tests/unit/docs.test.ts#L44) |
| E1018 | [docs.test.ts](../tests/unit/docs.test.ts#L37) |
| E1028 | [docs.test.ts](../tests/unit/docs.test.ts#L68) |
| E1029 | [docs.test.ts](../tests/unit/docs.test.ts#L21) |
| E1032 | [ci-pipeline.test.ts](../tests/unit/ci-pipeline.test.ts#L23) |
| E1033 | [ci-pipeline.test.ts](../tests/unit/ci-pipeline.test.ts#L65) |
| E1034 | étapes G0, vulnérabilités, secrets de [checks.yml](../.woodpecker/checks.yml) ; [audit-exceptions.json](../security/audit-exceptions.json) |
| E1036 | [docs/game-rules/](game-rules/), dont [rejeu](game-rules/rejeu.md) |
| E1037 | [ci-pipeline.test.ts](../tests/unit/ci-pipeline.test.ts#L52) |
| E1039 | [licenses.test.ts](../tests/unit/licenses.test.ts#L6) · [licenses.test.ts](../tests/unit/licenses.test.ts#L13) · [licenses.test.ts](../tests/unit/licenses.test.ts#L30) |
| E1041 | [sbom.test.ts](../tests/unit/sbom.test.ts#L36) · [sbom.test.ts](../tests/unit/sbom.test.ts#L47) |
| E1042 | [audit.test.ts](../tests/unit/audit.test.ts#L15) · [audit.test.ts](../tests/unit/audit.test.ts#L19) |
| E1043 | [secrets.test.ts](../tests/ci/secrets.test.ts#L30) · [secrets.test.ts](../tests/ci/secrets.test.ts#L39) |
| E1044 | [docs.test.ts](../tests/unit/docs.test.ts#L29) |
| E1049 | [contracts/](../contracts/), [tests/](../tests/), [docs/](.) |
| E1052 | [ci-pipeline.test.ts](../tests/unit/ci-pipeline.test.ts#L52) · [sbom.test.ts](../tests/unit/sbom.test.ts#L47) |

### Exigences ouvertes

| Exigence | Raison |
| --- | --- |
| E001 | Hors du périmètre outillage et CI de ce lot. |
| E002 | Hors du périmètre outillage et CI de ce lot. |
| E004 | Hors du périmètre outillage et CI de ce lot. |
| E093 | Relève des e2e (autre lot). |
| E094 | Relève des e2e (autre lot). |
| E140 | Relève des e2e (autre lot). |
| E239 | Porte en place (seuil de 95 % de branches, appliqué par `npm run test:coverage`, étape G2). Mesure ciblée du 2026-11-19 sur 6 fichiers de tests : 86,8 % de branches (combat 88,5 %, combat-api 82,1 %, quêtes 82,4 %, hash 83,3 %, rng 50 %). Le seuil n’est pas baissé ; il manque des tests. |
| E250 | Hors du périmètre outillage et CI de ce lot. |
| E300 | Validateur d’assets manquants ou mal détourés : pipeline d’assets, lot 2. |
| E350 | Demande un pipeline Woodpecker exécuté ; ce lot n’a rien poussé. |
| E396 | Hors du périmètre outillage et CI de ce lot. |
| E457 | Le test existe et reste rouge : aucun des 25 scénarios P0 n’a encore de test dont le titre porte « scénario N ». |
| E543 | Relève des e2e (autre lot). |
| E548 | Demande un pipeline Woodpecker exécuté ; ce lot n’a rien poussé. |
| E549 | Hors du périmètre outillage et CI de ce lot. |
| E851 | Chaîne de production renvoyée vers un autre projet ([ADR 0005](adr/0005-factory-hors-du-jeu.md)). |
| E854 | Chaîne de production renvoyée vers un autre projet ([ADR 0005](adr/0005-factory-hors-du-jeu.md)). |
| E857 | Chaîne de production renvoyée vers un autre projet ([ADR 0005](adr/0005-factory-hors-du-jeu.md)). |
| E876 | Hors du périmètre outillage et CI de ce lot. |
| E882 | Hors du périmètre outillage et CI de ce lot. |
| E884 | Chaîne de production renvoyée vers un autre projet ([ADR 0005](adr/0005-factory-hors-du-jeu.md)). |
| E885 | Chaîne de production renvoyée vers un autre projet ([ADR 0005](adr/0005-factory-hors-du-jeu.md)). |
| E886 | Chaîne de production renvoyée vers un autre projet ([ADR 0005](adr/0005-factory-hors-du-jeu.md)). |
| E887 | Chaîne de production renvoyée vers un autre projet ([ADR 0005](adr/0005-factory-hors-du-jeu.md)). |
| E916 | Chaîne de production renvoyée vers un autre projet ([ADR 0005](adr/0005-factory-hors-du-jeu.md)). |
| E917 | Chaîne de production renvoyée vers un autre projet ([ADR 0005](adr/0005-factory-hors-du-jeu.md)). |
| E918 | Chaîne de production renvoyée vers un autre projet ([ADR 0005](adr/0005-factory-hors-du-jeu.md)). |
| E921 | Chaîne de production renvoyée vers un autre projet ([ADR 0005](adr/0005-factory-hors-du-jeu.md)). |
| E922 | Chaîne de production renvoyée vers un autre projet ([ADR 0005](adr/0005-factory-hors-du-jeu.md)). |
| E923 | Chaîne de production renvoyée vers un autre projet ([ADR 0005](adr/0005-factory-hors-du-jeu.md)). |
| E925 | Chaîne de production renvoyée vers un autre projet ([ADR 0005](adr/0005-factory-hors-du-jeu.md)). |
| E927 | Chaîne de production renvoyée vers un autre projet ([ADR 0005](adr/0005-factory-hors-du-jeu.md)). |
| E930 | Chaîne de production renvoyée vers un autre projet ([ADR 0005](adr/0005-factory-hors-du-jeu.md)). |
| E932 | Chaîne de production renvoyée vers un autre projet ([ADR 0005](adr/0005-factory-hors-du-jeu.md)). |
| E933 | Chaîne de production renvoyée vers un autre projet ([ADR 0005](adr/0005-factory-hors-du-jeu.md)). |
| E934 | Chaîne de production renvoyée vers un autre projet ([ADR 0005](adr/0005-factory-hors-du-jeu.md)). |
| E935 | Chaîne de production renvoyée vers un autre projet ([ADR 0005](adr/0005-factory-hors-du-jeu.md)). |
| E936 | Chaîne de production renvoyée vers un autre projet ([ADR 0005](adr/0005-factory-hors-du-jeu.md)). |
| E937 | Chaîne de production renvoyée vers un autre projet ([ADR 0005](adr/0005-factory-hors-du-jeu.md)). |
| E938 | Chaîne de production renvoyée vers un autre projet ([ADR 0005](adr/0005-factory-hors-du-jeu.md)). |
| E939 | Chaîne de production renvoyée vers un autre projet ([ADR 0005](adr/0005-factory-hors-du-jeu.md)). |
| E941 | Chaîne de production renvoyée vers un autre projet ([ADR 0005](adr/0005-factory-hors-du-jeu.md)). |
| E969 | Hors du périmètre outillage et CI de ce lot. |
| E970 | Fiches de réutilisation : 7 fiches du lot moteur n’ont ni tableau de candidats, ni choix, ni tests de qualification (test rouge). |
| E972 | Provenance des images et `LICENSE-ASSETS.md` : lot 2. |
| E975 | Relève de la barrière de publication et de la relecture, hors du dépôt. |
| E976 | Hors du périmètre outillage et CI de ce lot. |
| E978 | Même raison que E970. |
| E979 | Même raison que E970. |
| E980 | Hors du périmètre outillage et CI de ce lot. |
| E983 | Même raison que E970. |
| E985 | Hors du périmètre outillage et CI de ce lot. |
| E991 | Même raison que E970. |
| E993 | Relève de la barrière de publication et de la relecture, hors du dépôt. |
| E994 | Hors du périmètre outillage et CI de ce lot. |
| E997 | Hors du périmètre outillage et CI de ce lot. |
| E998 | Hors du périmètre outillage et CI de ce lot. |
| E1002 | `docs/architecture.md` est un fichier (consigne du lot) ; `docs/content-provenance/` relève du lot 2. |
| E1007 | Hors du périmètre outillage et CI de ce lot. |
| E1013 | Provenance des images et `LICENSE-ASSETS.md` : lot 2. |
| E1019 | Relève de la barrière de publication et de la relecture, hors du dépôt. |
| E1022 | Relève des e2e (autre lot). |
| E1025 | Relève de la barrière de publication et de la relecture, hors du dépôt. |
| E1027 | Relève de la barrière de publication et de la relecture, hors du dépôt. |
| E1048 | Hors du périmètre outillage et CI de ce lot. |
| E1051 | Demande un pipeline Woodpecker exécuté ; ce lot n’a rien poussé. |

## Lot 2 — Planches, rejeu et interface

### Preuves associées à la livraison

| Exigences | Preuve |
|---|---|
| E013, E138, E264, E295, E296, E297, E300, E1046 | `tests/unit/web-assets.test.ts` et `npm run assets:check`. Le validateur lit les pixels alpha des PNG de référence, les en-têtes VP8L des WebP (sans perte ou quasi sans perte), les cadres, les durées et les empreintes livrées. |
| E087 à E092 | `tests/unit/options-web.test.ts` et test de taille persistante dans `tests/e2e/options.spec.ts`. Les pictogrammes ont des silhouettes différentes et les contrôles portent un libellé. |
| E213 à E217 | Registre réellement utilisé par l’interface, preuve des clés dans `tests/unit/web-assets.test.ts`. Le contrat de dialogue existant vérifie aussi le redessin d’Églantine à l’écran. |
| E269, E271, E278 à E280, E282 à E284, E289, E899, E956, E963 | Contrat des manifestes, tags, cadres et pivots dans `tests/unit/web-assets.test.ts`, contrôlé par `assets:check` en CI. |
| E255, E270, E287, E288, E858, E862, E897 | Chaîne Python et export Aseprite en mode batch dans `tools/assets/`. La version du binaire figure dans la provenance. La chaîne est reprise telle que livrée. |
| E003, E022, E219, E285, E879, E878, E982, E1014 | Tables, garde de marque, licence et [provenance des illustrations](content-provenance/illustrations.md). |
| E009, E010, E086, E105, E233, E305, E347, E351, E353, E374, E375, E392, E524 à E529, E873, E900 | Rejeu authentifié du bot et preuves d’interaction dans les specs Playwright. Le parcours de bout en bout utilise les commandes HTML, y compris après le retour au point de repos. Exécution navigateur à confirmer en CI. |
| E265, E267, E272, E277, E299, E506, E509, E510, E859, E860, E861, E863 | Vérification des atlas et E2E Phaser pour observer les animations. Le rendu utilise l’échantillonnage nearest-neighbor. La revue de silhouette et la comparaison des captures restent à faire. |
| E866 | Ensemble des dépendances inchangé, vérifié par l’outillage de licence du dépôt. |

### Exigences à compléter ou hors du périmètre de cette livraison

| Exigences | Motif |
|---|---|
| E017, E253, E257, E274, E291, E874, E875 | Validation artistique, captures côte à côte et archivage CI à confirmer au créneau navigateur. |
| E019 | Les chiffres et règles de jeu viennent de l’état et du contenu. Les associations entre lieux, éléments d’interface et découpes sont des données de présentation dans le code web. |
| E028 | L’historique du chantier conserve l’ordre des lots déjà réalisés. |
| E038, E047, E306 à E309, E311, E386 à E389, E505, E507, E508 | Le périmètre de cette passe couvre la présentation et le parcours existant. La totalité des interactions, la caméra de suivi, le retour final au village et toutes les preuves du parcours étendu restent à vérifier au-delà des captures du slice. |
| E046, E095, E304 | Durée humaine et fréquence d’images à mesurer sur une session complète. Aucun navigateur exécuté localement sur ce lot. |
| E103, E119, E120 | Le brief impose Phaser 4 et conserve la structure existante dans `web/`. |
| E230 | Cinématiques hors de cette livraison. |
| E254, E864, E865, E898 | Jeu d’action, autre packer et filière 3D hors du périmètre du lot. |
| E256, E276, E298, E302, E303 | Sources et journaux du découpage fournis par la chaîne graphique. Le brief interdit de relancer le découpage. La reproductibilité des sorties de la chaîne reste à vérifier séparément. |
| E258 à E263, E962, E967 | Les planches, détourages individuels et projets de travail ne sont pas livrés. Le brief fixe les PNG dans `assets/export/`, les JSON de cadres avec les WebP dans `public/assets/` et les manifestes dans `assets/manifests/`. Il retient le contrat minimal et les empreintes de la liste livrée, sans métadonnées de collision. |
| E266, E867 | Le contrôle d’alpha vérifie les pixels. La détection des faux damiers et la qualification des éléments provisoires relèvent du contrôle artistique. |
| E268, E275, E846, E988 | La chaîne livrée importe les PNG par l’interface batch d’Aseprite au format JSON hash. Les scripts Lua et les évaluations complémentaires des outils de production ne font pas partie du lot. |
| E281, E290, E957 à E961 | Les directions, tailles, pivots, nombres d’images et durées sont ceux des atlas immuables livrés. Les animations manquantes ne peuvent pas être produites sans reprendre la chaîne. |

Les preuves pour les éléments et écrans à partir de E1300 restent les découpes livrées et
les captures côte à côte. Les fonds de combat portent déjà des personnages dans l’image source.
Le jeu rend aussi ses propres combattants à partir de l’état courant. Les panneaux de recrutement
et de victoire reprennent la typographie, les fonds et les liserés de la planche en HTML.

## Lot 3 — DAT et réexamen de la sélection

La sélection contient 134 lignes. 88 sont prouvées, 4 partielles et 42 restent ouvertes.
La revue adverse et les étapes Woodpecker distantes restent à exécuter.

Le graphe du dépôt a rendu 218 nœuds pour la recherche « Pestouille RPG DAT architecture moteur paquets contrats
couverture arbitrages David ». Les sources structurantes sont le chapitre « Architecture technique détaillée »,
le chapitre « Stratégie de tests », la section « Architecture » du slice et l’addendum de réutilisation.

Les 18 fichiers ciblés du relevé initial passent (227 tests). La couverture de branches atteint **98,52 % (402/408)**,
soit **100 %** pour core, **98,17 %** pour combat et **100 %** pour quests sur les fichiers critiques. La fusion en CI
applique le seuil de 95 % à chaque domaine.

| Exigence | Statut | Preuve ou raison |
| --- | --- | --- |
| E001 | Partielle | [docs.test.ts](../tests/unit/docs.test.ts#L36) Le titre et le libellé accessible concordent. La capture visuelle reste en attente. |
| E002 | Prouvée | [Inventaire des composants](reuse-decisions/inventaire.md). Le RPG et le jeu d’action ont des dépôts distincts. |
| E004 | Prouvée | [Docs](.), [contrats](../contracts/), [contenu](../content/), [cartes](../content/maps/), [tests](../tests/), [feuille de route](feuille-de-route.md) et [guide des agents](../AGENTS.md). |
| E006 | Prouvée | [architecture.test.ts](../tests/unit/architecture.test.ts#L110) |
| E008 | Prouvée | [golden.test.ts](../tests/unit/golden.test.ts#L36) |
| E011 | Partielle | [grid-exploration.test.ts](../tests/unit/grid-exploration.test.ts#L20) Les empreintes du décor sont appliquées avant utilisation. Capture visuelle en attente. |
| E018 | Prouvée | [architecture.test.ts](../tests/unit/architecture.test.ts#L140) |
| E021 | Prouvée | [Règle de contribution](../CONTRIBUTING.md#règles) et [fixture de cette passe](../tests/fixtures/commandes/clavier-village.json). |
| E023 | Ouverte | Les premiers schémas et validateurs (4951daa) arrivent après le RNG et le combat du slice. |
| E024 | Ouverte | Le RNG (687da1a) et le combat (c9c7caf) précèdent les premiers schémas et validateurs (4951daa). |
| E025 | Ouverte | Les quêtes et le monde du slice précèdent les niveaux et statistiques (10814d0). |
| E026 | Ouverte | La quête précède le monde, mais la première logique d’achat arrive avec la progression (10814d0). |
| E027 | Ouverte | Le graphe initial (d033660) précède l’inventaire. Les cartes enrichies arrivent ensuite. |
| E029 | Ouverte | L’apaisement (4d0f60e) précède quêtes, cartes et progression. |
| E030 | Ouverte | Le premier build PWA (c826bd8) et la sauvegarde du slice précèdent le simulateur (763d658). |
| E031 | Ouverte | Le premier build PWA (c826bd8) et la sauvegarde du slice précèdent le simulateur (763d658). |
| E032 | Prouvée | [tsconfig.json](../tsconfig.json) et étape typecheck de [Woodpecker](../.woodpecker/checks.yml). |
| E033 | Prouvée | [Unitaires par fonctionnalité](../tests/unit/) et [répartition des suites](../scripts/ci-suite.ts). |
| E034 | Prouvée | [rulesets.test.ts](../tests/unit/rulesets.test.ts#L212) |
| E053 | Ouverte | La réserve existe dans le moteur et s’affiche dans l’inventaire. L’écran de gestion dédié au camp manque. Son ajout changerait l’interface. |
| E080 | Partielle | [commande-locale.ts](../tests/integration/commande-locale.ts#L12) Adaptateur de commande et projection exercés sans navigateur. Contrôle clavier/tactile prévu au [parcours](../tests/e2e/parcours.spec.ts). |
| E081 | Partielle | [source-maps.test.ts](../tests/unit/source-maps.test.ts#L90) · [commande-locale.ts](../tests/integration/commande-locale.ts#L81) Interactions vérifiées sans navigateur. Exécution E2E en attente. |
| E084 | Ouverte | La scène associe les ennemis à des repères avant combat. La capture d’exploration demandée reste à produire. |
| E085 | Ouverte | Le [parcours navigateur](../tests/e2e/parcours.spec.ts) vérifie la reprise aux repos et après le retour au village. La preuve titrée et l’exécution de cette passe restent en attente. |
| E093 | Ouverte | Le scénario [hors ligne](../tests/e2e/hors-ligne.spec.ts) recharge la PWA sans réseau. La preuve titrée et l’exécution de cette passe restent en attente. |
| E094 | Prouvée | [Interface](../apps/web/ui.ts), [options](../apps/web/options.ts) et [IndexedDB](../apps/web/store.ts). Le parcours se joue sans compte ni champ d’identité. |
| E097 | Ouverte | La mesure de chargement des régions sur matériel médian exige une exécution instrumentée en navigateur. |
| E100 | Prouvée | [tsconfig.json](../tsconfig.json) et étape typecheck de [Woodpecker](../.woodpecker/checks.yml). |
| E101 | Prouvée | [Configuration Vite](../vite.config.ts) et [script build](../package.json). |
| E104 | Prouvée | [Configuration Vitest](../vitest.config.ts) et [sélection des suites](../scripts/ci-suite.ts). |
| E108 | Prouvée | [ESLint](../eslint.config.mjs), [script lint](../package.json) et [étape lint](../.woodpecker/checks.yml). |
| E110 | Prouvée | [architecture.test.ts](../tests/unit/architecture.test.ts#L110) |
| E111 | Prouvée | [architecture.test.ts](../tests/unit/architecture.test.ts#L110) |
| E112 | Prouvée | [architecture.test.ts](../tests/unit/architecture.test.ts#L110) |
| E113 | Prouvée | [architecture.test.ts](../tests/unit/architecture.test.ts#L110) |
| E114 | Prouvée | [architecture.test.ts](../tests/unit/architecture.test.ts#L110) |
| E116 | Prouvée | [architecture.test.ts](../tests/unit/architecture.test.ts#L110) |
| E118 | Prouvée | [architecture.test.ts](../tests/unit/architecture.test.ts#L110) |
| E122 | Prouvée | [commande-locale.ts](../tests/integration/commande-locale.ts#L12) |
| E128 | Prouvée | [architecture.test.ts](../tests/unit/architecture.test.ts#L140) |
| E130 | Prouvée | [commande-locale.ts](../tests/integration/commande-locale.ts#L12) |
| E140 | Ouverte | Le scénario [hors ligne](../tests/e2e/hors-ligne.spec.ts) recharge la PWA sans réseau. La preuve titrée et l’exécution de cette passe restent en attente. |
| E145 | Ouverte | Le moteur calcule le hash de rejeu. Les mesures de chargement et de crash et l’export manuel demandent une instrumentation et une interface supplémentaires. |
| E146 | Ouverte | Le moteur calcule le hash de rejeu. Les mesures de chargement et de crash et l’export manuel demandent une instrumentation et une interface supplémentaires. |
| E212 | Prouvée | [sorties-conditionnelles.test.ts](../tests/unit/sorties-conditionnelles.test.ts#L63) · [world.test.ts](../tests/unit/world.test.ts#L48) · [commande-locale.ts](../tests/integration/commande-locale.ts#L95) |
| E237 | Prouvée | [simulation.test.ts](../tests/unit/simulation.test.ts#L25) [Résultats pour 16 000 combats](game-rules/rejeu.md#mesure-des-rencontres). |
| E250 | Prouvée | [Périmètre dans le README](../README.md#état). |
| E251 | Prouvée | [grid-exploration.test.ts](../tests/unit/grid-exploration.test.ts#L20) |
| E334 | Prouvée | [architecture.test.ts](../tests/unit/architecture.test.ts#L110) |
| E344 | Ouverte | Trois plans du MVP sont enrichis en JSON. Les fichiers Tiled détaillés et leurs captures restent à livrer. |
| E350 | Ouverte | Le verdict exige l’exécution Woodpecker de ces commits. La livraison est locale. |
| E378 | Prouvée | [Workspaces et commandes](../package.json) et [pipeline build, lint et tests](../.woodpecker/checks.yml). |
| E384 | Prouvée | [grid-exploration.test.ts](../tests/unit/grid-exploration.test.ts#L11) · [grid-exploration.test.ts](../tests/unit/grid-exploration.test.ts#L52) · [world.test.ts](../tests/unit/world.test.ts#L31) |
| E396 | Prouvée | [Feuille de route en quatre sprints](feuille-de-route.md), d’après le backlog indicatif du slice. |
| E460 | Prouvée | [tsconfig.json](../tsconfig.json) et étape typecheck de [Woodpecker](../.woodpecker/checks.yml). |
| E461 | Prouvée | [ESLint](../eslint.config.mjs), [script lint](../package.json) et [étape lint](../.woodpecker/checks.yml). |
| E466 | Prouvée | [golden.test.ts](../tests/unit/golden.test.ts#L43) |
| E469 | Prouvée | [combat-api.test.ts](../tests/unit/combat-api.test.ts#L67) · [combat.test.ts](../tests/unit/combat.test.ts#L16) |
| E472 | Prouvée | [rulesets.test.ts](../tests/unit/rulesets.test.ts#L22) · [rulesets.test.ts](../tests/unit/rulesets.test.ts#L36) · [rulesets.test.ts](../tests/unit/rulesets.test.ts#L44) |
| E476 | Prouvée | [rulesets.test.ts](../tests/unit/rulesets.test.ts#L93) · [rulesets.test.ts](../tests/unit/rulesets.test.ts#L279) |
| E479 | Prouvée | [rulesets.test.ts](../tests/unit/rulesets.test.ts#L76) · [rulesets.test.ts](../tests/unit/rulesets.test.ts#L260) · [rulesets.test.ts](../tests/unit/rulesets.test.ts#L270) |
| E487 | Prouvée | [jobs.test.ts](../tests/unit/jobs.test.ts#L8) · [jobs.test.ts](../tests/unit/jobs.test.ts#L16) · [jobs.test.ts](../tests/unit/jobs.test.ts#L30) |
| E491 | Prouvée | [inventory.test.ts](../tests/unit/inventory.test.ts#L7) · [inventory.test.ts](../tests/unit/inventory.test.ts#L31) |
| E495 | Prouvée | [quests.test.ts](../tests/unit/quests.test.ts#L43) · [slice.test.ts](../tests/unit/slice.test.ts#L141) |
| E498 | Prouvée | [grid-exploration.test.ts](../tests/unit/grid-exploration.test.ts#L11) · [grid-exploration.test.ts](../tests/unit/grid-exploration.test.ts#L52) Cartes, collisions et déclencheurs vérifiés localement. Verdict CI en attente. |
| E502 | Prouvée | [world.test.ts](../tests/unit/world.test.ts#L31) · [world.test.ts](../tests/unit/world.test.ts#L48) Transitions et checkpoints vérifiés localement. Verdict CI en attente. |
| E511 | Prouvée | [storage.test.ts](../tests/unit/storage.test.ts#L42) |
| E514 | Prouvée | [rulesets.test.ts](../tests/unit/rulesets.test.ts#L150) |
| E517 | Prouvée | [evolution.test.ts](../tests/unit/evolution.test.ts#L27) · [slice.test.ts](../tests/unit/slice.test.ts#L64) |
| E521 | Prouvée | [golden.test.ts](../tests/unit/golden.test.ts#L43) · [rulesets.test.ts](../tests/unit/rulesets.test.ts#L212) |
| E522 | Prouvée | [rulesets.test.ts](../tests/unit/rulesets.test.ts#L212) |
| E543 | Ouverte | Le scénario [hors ligne](../tests/e2e/hors-ligne.spec.ts) recharge la PWA sans réseau. La preuve titrée et l’exécution de cette passe restent en attente. |
| E548 | Ouverte | Les puces documentées et testées sont référencées ici. La clôture de chaque tâche demande aussi un verdict CI et dépasse la première flamme. |
| E549 | Ouverte | L’ordre des premières livraisons diffère de l’ordre linéaire de la spec. L’historique existant fait foi. |
| E848 | Prouvée | [Pipeline Linux](../.woodpecker/checks.yml), [Playwright](../.woodpecker/e2e.yml) et [découpe et export CLI](../tools/assets/decouper.py). |
| E851 | Prouvée | [Périmètre de la Factory](adr/0005-factory-hors-du-jeu.md#conséquences). Le taux d’autonomie demeure une cible externe. |
| E854 | Ouverte | Les permissions de l’orchestrateur et le traitement des prompts relèvent de la Factory externe. |
| E857 | Ouverte | La boucle de correction et les sorties partielles lors d’un échec relèvent de la Factory externe. |
| E871 | Ouverte | Les parcours BFS et le scénario complet existent pour le MVP. Il manque l’exécution E2E sur cette passe. Les plans des autres régions servent de références. |
| E876 | Ouverte | Alpha, cadres, atlas, sauvegarde et équilibrage sont automatisés. L’accessibilité en navigateur et la mesure du chargement restent à vérifier. |
| E882 | Ouverte | La sortie optionnelle GARDER du script de découpe remplace un répertoire. Ce script est réservé au lot d’assets. |
| E884 | Ouverte | Les schémas, PNG et atlas sont vérifiés. La lecture de toutes les animations par Phaser relève de [l’essai navigateur existant](../tests/e2e/atlas.spec.ts), à exécuter sur ces commits. |
| E885 | Ouverte | Le rapport archivé de la Factory et ses captures relèvent du projet externe. Le parcours du jeu reste à exécuter en CI. |
| E886 | Ouverte | La boucle de correction et les sorties partielles lors d’un échec relèvent de la Factory externe. |
| E887 | Ouverte | Le build local est headless et les runners sont configurés. L’exécution complète sur le runner Linux de la Factory reste hors du dépôt. |
| E916 | Ouverte | Le pipeline combine ImageMagick, Pillow et rembg. La régénération avec les planches et sa preuve CI relèvent du lot d’assets. |
| E917 | Ouverte | Le script appelle Aseprite en batch et livre le JSON d’atlas. La régénération CI à partir des planches relève du lot d’assets. |
| E918 | Prouvée | [atlas-generation.test.ts](../tests/unit/atlas-generation.test.ts#L94) |
| E921 | Prouvée | [simulation.test.ts](../tests/unit/simulation.test.ts#L25) |
| E922 | Ouverte | Le [parcours Playwright](../tests/e2e/parcours.spec.ts) prévoit des captures. Leur production reste à vérifier en CI sur ces commits. |
| E923 | Ouverte | L’analyse visuelle, les captures fixes de la Factory et le rapport d’anomalies relèvent du projet externe. |
| E925 | Ouverte | Le build produit le service worker et le manifeste PWA. Il reste à prouver l’archivage des artefacts en CI. |
| E927 | Prouvée | [licenses.test.ts](../tests/unit/licenses.test.ts#L30) · [sbom.test.ts](../tests/unit/sbom.test.ts#L47) · [web-assets.test.ts](../tests/unit/web-assets.test.ts#L29) · [web-assets.test.ts](../tests/unit/web-assets.test.ts#L31) Provenance, licences et SBOM vérifiés localement et raccordés au pipeline. |
| E930 | Ouverte | Le build local est headless et les runners sont configurés. L’exécution complète sur le runner Linux de la Factory reste hors du dépôt. |
| E932 | Prouvée | [web-assets.test.ts](../tests/unit/web-assets.test.ts#L32) · [web-assets.test.ts](../tests/unit/web-assets.test.ts#L33) · [web-assets.test.ts](../tests/unit/web-assets.test.ts#L35) |
| E933 | Ouverte | Les schémas, PNG et atlas sont vérifiés. La lecture de toutes les animations par Phaser relève de [l’essai navigateur existant](../tests/e2e/atlas.spec.ts), à exécuter sur ces commits. |
| E934 | Prouvée | [content.test.ts](../tests/unit/content.test.ts#L9) · [content.test.ts](../tests/unit/content.test.ts#L17) · [content.test.ts](../tests/unit/content.test.ts#L21) · [source-content.test.ts](../tests/unit/source-content.test.ts#L20) |
| E935 | Prouvée | [golden.test.ts](../tests/unit/golden.test.ts#L43) |
| E936 | Prouvée | [commande-locale.ts](../tests/integration/commande-locale.ts#L64) |
| E937 | Prouvée | [qualification-creature.test.ts](../tests/unit/qualification-creature.test.ts#L13) |
| E938 | Prouvée | [qualification-creature.test.ts](../tests/unit/qualification-creature.test.ts#L31) Scénario de qualification sur une branche factice déclarée au niveau 10. |
| E939 | Ouverte | L’analyse visuelle, les captures fixes de la Factory et le rapport d’anomalies relèvent du projet externe. |
| E941 | Prouvée | [web-assets.test.ts](../tests/unit/web-assets.test.ts#L31) |
| E969 | Prouvée | [Règles de contribution et livraison](../CONTRIBUTING.md) et [politique CI](adr/0001-ci-woodpecker.md). |
| E972 | Prouvée | [Scans de secrets](../.woodpecker/checks.yml), [licence des assets](../LICENSE-ASSETS.md) et [provenance](../assets/provenance.json). Les contrôles sont configurés pour la publication. |
| E974 | Prouvée | [Pipeline Linux](../.woodpecker/checks.yml), [Playwright](../.woodpecker/e2e.yml) et [découpe et export CLI](../tools/assets/decouper.py). |
| E975 | Prouvée | [Règles de contribution et livraison](../CONTRIBUTING.md) et [politique CI](adr/0001-ci-woodpecker.md). |
| E976 | Prouvée | [architecture.test.ts](../tests/unit/architecture.test.ts#L123) |
| E980 | Ouverte | Les critères figurent dans le guide de contribution. Il reste à vérifier chaque critère sur l’ensemble des fiches antérieures. |
| E985 | Prouvée | [Règles de réutilisation](../CONTRIBUTING.md#avant-de-commencer) et [adaptateur et composition du moteur](reuse-decisions/frontieres-du-moteur.md). |
| E986 | Prouvée | [Rendu](reuse-decisions/rendu-et-interface.md) et [comparatif Phaser, Tiled et recherche sur grille](reuse-decisions/cartes-et-parcours.md). |
| E987 | Prouvée | [Machines à états et JSON Schema](reuse-decisions/progression-et-quetes.md), [RNG](reuse-decisions/rng.md) et [persistance](reuse-decisions/persistance.md). |
| E989 | Prouvée | [Tests et couverture](reuse-decisions/outillage-qualite.md) et [licences](reuse-decisions/sbom-et-licences.md). |
| E993 | Prouvée | [Nom du projet et du dossier de clonage](../README.md#démarrer) et [manifeste npm](../package.json). Le remote Git local désigne david/pestouille-rpg sur Forgejo. |
| E994 | Prouvée | [Inventaire des composants](reuse-decisions/inventaire.md). Le RPG et le jeu d’action ont des dépôts distincts. |
| E997 | Prouvée | [architecture.test.ts](../tests/unit/architecture.test.ts#L110) |
| E998 | Prouvée | [architecture.test.ts](../tests/unit/architecture.test.ts#L110) |
| E1000 | Prouvée | [Contrat de demande de production](../contracts/factory_request.schema.json). |
| E1001 | Prouvée | [Unitaires](../tests/unit/), [intégration](../tests/integration/commande-locale.ts), [E2E](../tests/e2e/) et [fixtures](../tests/fixtures/). |
| E1002 | Prouvée | [Architecture](architecture.md), [ADR](adr/), [réutilisation](reuse-decisions/), [règles](game-rules/) et [provenance](content-provenance/). |
| E1003 | Prouvée | [SBOM CycloneDX versionné](../sbom/pestouille-rpg.cdx.json). |
| E1006 | Prouvée | [Workspaces TypeScript lisibles](../packages/) et [commandes de vérification](../package.json). |
| E1007 | Prouvée | [Combat et IA](game-rules/combat.md), [progression et recrutement](game-rules/progression.md), [cartes](game-rules/cartes-et-parcours.md), [RNG, rejeu et variation des rencontres](game-rules/rejeu.md). Exemples et liens vers les tests. |
| E1011 | Prouvée | [Limites du SBOM](../SECURITY.md#ce-que-fait-la-ci). |
| E1013 | Prouvée | [Scans de secrets](../.woodpecker/checks.yml), [licence des assets](../LICENSE-ASSETS.md) et [provenance](../assets/provenance.json). Les contrôles sont configurés pour la publication. |
| E1019 | Ouverte | Les commits et tests locaux sont autorisés. Les droits et la publication automatisée relèvent de la barrière du mainteneur. |
| E1022 | Ouverte | Les contrôles CI sont configurés. La revue adverse et ses mutations sur ces commits restent à exécuter. |
| E1025 | Prouvée | [Vérification de publication et limites d’accès](../CONTRIBUTING.md#contrôles-de-livraison). |
| E1027 | Prouvée | [Vérification de publication et limites d’accès](../CONTRIBUTING.md#contrôles-de-livraison). |
| E1034 | Prouvée | [Étapes licences, vulnérabilités et secrets](../.woodpecker/checks.yml) et [exceptions datées](../security/audit-exceptions.json). |
| E1036 | Prouvée | [Combat et IA](game-rules/combat.md), [progression et recrutement](game-rules/progression.md), [cartes](game-rules/cartes-et-parcours.md), [RNG, rejeu et variation des rencontres](game-rules/rejeu.md). Exemples et liens vers les tests. |
| E1048 | Prouvée | [Règles de contribution et livraison](../CONTRIBUTING.md) et [politique CI](adr/0001-ci-woodpecker.md). |
| E1049 | Prouvée | [Critères de contribution](../CONTRIBUTING.md), [tests](../tests/), [contrats](../contracts/) et [docs](.). |
| E1051 | Ouverte | Le verdict exige l’exécution Woodpecker de ces commits. La livraison est locale. |

### Vérifications locales

Les fichiers ci-dessous ont été lancés individuellement avec `npx vitest run tests/unit/<fichier>.test.ts`.
Le relevé de couverture ajoute l’instrumentation V8 à chacun des 18 lancements ciblés et fusionne les rapports.

| Sélection | Fichiers testés (sans le suffixe `.test.ts`) | Résultat |
| --- | --- | --- |
| Relevé initial rejoué | ai, boss, combat-api, combat, critical-branches, evolution, jobs, mvp-world, progression, quests, recruit, rng, rulesets, save, scenarios-p0, skill-access, source-content, world-collection | 18 fichiers, 227 tests |
| Architecture, intégration, règles et contenu | acceptance, architecture, commande-locale, content, factory-request, golden, grid-exploration, inventory, played-content, qualification-creature, simulation, slice, sorties-conditionnelles, source-maps, world | 15 fichiers, 113 tests |
| Rendu et stockage | atlas-generation, manette, options-web, rejeu-web, sprites-branchement, storage, store-web, web-assets | 8 fichiers, 66 tests |
| Documentation et contrôles qualité | audit, brand-guard, ci-pipeline, docs, licenses, sbom, security | 7 fichiers, 37 tests |

Les 443 tests ciblés passent sur les 48 fichiers. Le contrôle d’acceptation retrouve les 25 scénarios P0.
`npx tsc --noEmit`, `npm run lint` et `npm run build` passent. Sans affichage, le build produit le service
worker et précache 57 entrées. Le témoin d’architecture échoue avec un appel à `Date.now()` et une dépendance
inverse de core vers quests. Après retrait du témoin, les quatre contrôles d’architecture passent.

L’[ordre exact des étapes Woodpecker](architecture.md#chaîne-de-qualité) est celui des fichiers de pipeline.

## Lot 12 — Quatre directions de Pestouille

| Exigences | Preuve |
|---|---|
| E269, E281 | `tests/unit/assets-chaine.test.ts` vérifie les tags déclarés, les quatre directions et le miroir ouest. |
| E290 | Le même fichier résout chaque animation dans les atlas chargés. `tests/unit/grid-exploration.test.ts` vérifie le choix de la direction après un pas cardinal. `tests/e2e/pestouille-directions.spec.ts` couvre la marche et le retour au repos dans les quatre directions, avec miroir à l’ouest. |
| E957 | `tests/unit/assets-chaine.test.ts` mesure le sprite dans le WebP livré à l’échelle de la planche 02 et vérifie son pivot. |
| E958, E959, E960, E961 | Les quatre tests du même fichier vérifient individuellement les nombres de cadres et les cadences dans les quatre directions. |
| E963 | Le test du validateur dans le même fichier injecte des erreurs d’alpha, de cadre et de pivot et vérifie leur détection. |
