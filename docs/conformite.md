# Conformité du moteur — lot 1a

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
