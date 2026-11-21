# Rapport du lot 27

Le point de départ est `ca7042f` sur `main`. Le relevé à `1f66d86` compte 22 échecs dans le périmètre. Six autres concernent les captures de référence de `preuves-rendu.spec.ts`, hors lot.

## Causes et corrections

Les lignes de la colonne « Origine » renvoient à `1f66d86`.

| Échec du relevé | Projets | Origine | Correction |
| --- | --- | --- | --- |
| Contraste du texte au village, au temple, en combat et sur la carte | Clavier | `apps/web/style.css:126`, `:161–183`. Le cadre clair de la fiche est peint au-dessus du fond et affleure dans la boîte de mesure des noms et niveaux. | Le cadre reste visible à opacité réduite sur le fond sombre de la fiche, sans changement de taille du texte. |
| Contraste du texte en forêt et au temple | Tactile | `apps/web/style.css:161–183`. Selon la hauteur et la position des fiches, le cadre clair passe sous le haut du nom. | Le même fond assombri fonctionne sur la grille compacte. |
| Contraste de « Temple des Racines » dans l’inventaire et sur la victoire | Clavier et tactile | `apps/web/style.css:417`. Le voile noir à 65 % assombrit le bandeau doré et son texte sombre. | Le voile passe à 40 %. Les boutons d’arrière-plan restent hors du parcours de focus pendant la modale. |
| Cible « Types d’objets » dans l’inventaire | Clavier et tactile | `apps/web/ui.ts:49` et `:636`. Le résumé HTML natif tient sur une seule ligne et ne reçoit pas les dimensions minimales appliquées aux boutons. | Les résumés de fiche ont une cible minimale de 44 × 44 px. Le marqueur et le comportement natifs sont conservés. |
| Cible du journal en forêt | Clavier et tactile | `index.html:34` et `apps/web/style.css:259`. Le message est dans un journal défilable au clavier (`tabindex="0"`), plafonné à 2,1 em, soit 34 px. | Le journal garde son accès au clavier et mesure au moins 44 px de haut. Le filet doré est peint à l’extérieur du défilement, sur fond sombre jusqu’au bord intérieur. |
| Parcours du village au Roncier et vérification du butin avant le temple | Clavier et tactile | `apps/web/main.ts:93` et `:135–150`. Le moteur clôt le combat, puis l’interface attend l’impact du souffle pour publier la victoire et remplacer les commandes. Le chemin vers la clairière peut être tenté pendant que le DOM signale encore un combat. Le relevé clavier du grand parcours expire plus tard, sur le retour du temple. | Le journal, le mode, les commandes et la victoire sont rendus dès la résolution du tour. Le projectile reste animé. Une nouvelle action de jeu peut remplacer l’animation, conformément à `docs/game-rules/rythme-joueur.md:47–48`. |
| Quêtes, collecte et métier, ouverture du choix de Mirabelle | Clavier et tactile | `apps/web/ui.ts:532–566`. Le dialogue affiche la première réplique de la branche précédente, avec le locuteur du nouvel événement comme repli, puis se ferme au lieu de passer aux répliques de la nouvelle scène. Le témoin attendait Mirabelle immédiatement. | Le panneau attribue les répliques de la branche aux interlocuteurs écrits, puis revient au dialogue courant. Le test avance les trois répliques de la branche du doyen avant de vérifier Mirabelle. La branche est prévue par `docs/game-rules/plan-de-contenu.md:219` et écrite à `content/dialogues/first_flame.json:800–804`. Le choix de Mirabelle est décrit à `docs/game-rules/plan-de-contenu.md:435`. |
| Recrutement de Lila, Borin et Nox dans les preuves de tranche | Clavier | `tests/e2e/preuves-tranche.spec.ts:45–59`. Le prédicat en échec est l’attente d’un déplacement pendant la préparation commune, avant les assertions de recrutement. Le rapport d’origine ne donne pas la destination attendue pour ce prédicat. | Le rejeu peut enchaîner les sorties avec le mode et les commandes publiés dès la fin du tour. Les assertions de recrutement restent identiques. |
| Moussin apaisé au premier essai dans les preuves de tranche | Tactile | `tests/e2e/preuves-tranche.spec.ts:128–134` et `apps/web/main.ts:135–149`. La victoire et le recrutement sont publiés après le vol du souffle et peuvent être relevés sous le déplacement suivant. | Le journal et la réserve sont mis à jour ensemble dans le tour de combat qui clôt la rencontre. Les assertions du premier essai restent identiques. |

Graphify a retourné 192 nœuds pour la requête « Pestouille RPG : gridRoute Panel habillage dialogues accessibilité parcours Phaser ». Le lot réutilise la mesure des pixels de `tests/e2e/accessibilite.spec.ts:104`, le parcours de `tests/e2e/parcours.spec.ts:15` et les événements de scène retenus dans `docs/reuse-decisions/dialogues.md`. Les sprites existants restent issus de la chaîne de découpe.

Le rejeu local a aussi détecté le portrait au-dessus du premier libellé de PV dans les fiches mobiles du village et de la carte (`apps/web/style.css:483–502` à l’origine), puis le rail de PV sous le haut de la boîte du libellé de PM en combat (`:510–514`). Le portrait reste dans la rangée du nom et un espace de 2 px sépare les deux jauges de combat. Le filet du journal est passé à l’extérieur après une mesure de 1,63:1 sur « Victoire ! » en forêt.

## Contraste avant et après

Les mesures locales comparent le build de départ et le build corrigé dans le même Chromium. Elles utilisent le calcul de `accessibilite.spec.ts:104–127`, avec le plus faible ratio entre les 5e et 95e centiles du fond peint sous le texte. Les ratios transmis à `1f66d86` sont indiqués séparément. Les métriques des polices système et la composition locale donnent des valeurs différentes au départ.

| Texte et écran | Relevé à `1f66d86` | Mesure locale avant | Mesure locale après |
| --- | ---: | ---: | ---: |
| Pestouille · Niv. 5, village et carte, clavier | 1,30:1 | 3,56:1 | 10,42:1 |
| Noms de Lila, Borin et Nox, village, temple, carte et combat, clavier | 1,21 à 1,24:1 | 3,56:1 | 10,42:1 |
| Niveaux mesurés séparément, village, temple et carte, clavier | 1,31 à 1,52:1 | 13,00:1 | 13,00:1 |
| Lila · Niv. 5, forêt, tactile | 4,07:1 | 3,56:1 | 13,00:1 |
| Borin · Niv. 5, temple, tactile | 4,13:1 | 3,75:1 | 10,59:1 |
| Nox · Niv. 5, temple, tactile | 4,07:1 | 3,65:1 | 10,53:1 |
| Temple des Racines, inventaire et victoire, clavier et tactile | 2,03:1 | 2,03:1 | 4,73:1 |
| Victoire !, journal en forêt, clavier et tactile |  | 1,63:1 | 13,16:1 |
| Libellés de PV sous les portraits, village et carte, tactile |  | 1,63 à 1,81:1 | 13,00:1 |
| Libellés de PM, combat, tactile |  | 2,70:1 | 13,00:1 |

La cible « Types d’objets » passe de 21 à 44 px de haut. Le journal passe de 34 à 44 px de haut. Le journal accepte le défilement au clavier et les annonces conservent leur sémantique de journal.

## Tests nommés et sorties

Les tests utilisent le build de production servi par Vite sur un port local dédié, avec la CSP du jeu et Chromium en mode sans audio. Les mesures des pixels ont tourné avec le réglage graphique par défaut de Chromium. Pour les fichiers complets, la configuration locale temporaire demande le repli Canvas de Phaser, via `--disable-webgl`. Le WebGL logiciel avec trace était lent sur le poste à un cœur. La configuration versionnée, les seuils et les contrôles d’accessibilité du dépôt sont ceux de départ.

| Commande ciblée | Sortie |
| --- | --- |
| `playwright test tests/e2e/accessibilite.spec.ts` | 99 réussis, 11 vérifications de taille de texte réservées par le spec au projet tactile. Les contrastes et cibles en échec dans le relevé passent. |
| `playwright test tests/e2e/parcours.spec.ts` | 6 réussis. Les trois scénarios passent en clavier et tactile. |
| `playwright test tests/e2e/preuves-tranche.spec.ts` | 10 réussis. Les cinq scénarios passent dans les deux projets, dont le recrutement des trois compagnons et le premier apaisement du Moussin. |
| `playwright test tests/e2e/habillage-mesures.spec.ts` | 9 réussis, 9 combinaisons format/projet filtrées par le spec. Village, combat et dialogue respectent les seuils aux trois formats. |
| `playwright test tests/e2e/expressions-et-souffle.spec.ts` | 8 réussis. Portrait expressif, projectile figé et animé, et pose de repos. |
| `npx vitest run tests/unit/dialogue-interface.test.ts` | 22 réussis. |
| `npm run build -- --outDir /tmp/pestouille-27-livraison-dist` | Code 0, contenu valide, précache de 70 entrées et avertissement Vite sur la taille du bundle. |
| `npx vitest run tests/unit/brand-guard.test.ts` | 2 réussis. |
| `npm run lint` | Code 0. |

Le rejeu groupé des cinq fichiers sur le build final se termine sur `132 passed (12.5m)` et `20 skipped`, selon les filtres déjà présents dans les specs. Les six assertions de capture de référence sont hors de cette validation.

Le rejeu complémentaire de « les commandes de quête, de collecte et de métier » et « le butin de la forêt améliore l’équipement avant l’entrée au temple » avec le réglage graphique par défaut donne `2 passed, 2 failed (7.2m)`. Les deux projets valident les commandes de quête. Le scénario du butin atteint la limite globale de 180 s dans les deux projets. Sur clavier, la dernière attente porte sur la commande Attaque contre Soufflin. Sur tactile, elle porte sur le tour de Lila alors que le groupe affronte Moussin et Gouttine après l’orée. Avec le repli Canvas, le scénario du butin arrive au temple en 39,7 s sur clavier et 41,9 s sur tactile.
