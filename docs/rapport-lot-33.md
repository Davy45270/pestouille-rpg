# Rapport du lot 33 — Défauts vus par le joueur

Le commit `367f9fe` contient le spec seul. Le témoin a utilisé le build de production de `a3aa7b6`, avec Chromium et le cache navigateur local. Les mesures en pixels sont en CSS, sauf les aires de sprites, exprimées dans les coordonnées de la caméra Phaser.

## Témoin et corrections

| Défaut | Sortie du témoin à 390 × 844 | Correctif |
| --- | --- | --- |
| D1 · Exploration | `toEqual` attend un cadre parmi les trois fonds autorisés. `foret` (`forest.camp`) renvoie `fond-campement`. En marche vers le nord, l’intersection de deux boîtes vaut 206,08 px² lors d’un relevé clavier, pour 0 attendu. | Le campement affiche `fond-foret` pendant l’exploration. Le rendu borne la largeur des cadres animés en forêt à leur case de formation. La mesure englobe aussi les autres sprites d’exploration, dont les repères et les petits décors. |
| D2 · Combat du Roncier | `toEqual` attend les six libellés. La page expose Attaque, Compétence, Objet (3) et Défense. Apaiser et Fuite sont absentes. Au témoin, Défense est entière à ce format. | Le panneau affiche six emplacements face au boss. Fuite et les autres actions indisponibles restent désactivées selon les règles du combat. Le panneau et les icônes mobiles prennent moins de hauteur. |
| D3 · Recrutement | `toEqual([])` reçoit deux libellés HTML superposés aux sprites, de 82,06 × 34 et 82,08 × 34 px. `elementFromPoint` au centre ne renvoie ni le sprite ni le bouton. | Chaque bouton contient le sprite et porte son nom exact via `aria-label`. Le sprite remplit la largeur du bouton et conserve au moins 40 px de haut. |
| D4 · Panneaux et gains | `toHaveCount(0)` reçoit un `cadre-bois` visible sur chacun des quatre écrans. La largeur relative du contenu vaut 58,56 % pour l’inventaire, 46,94 % pour la victoire et 84,00 % pour le recrutement, sous les 90 % attendus. `toEqual([])` reçoit `["0 cristaux"]`. | Les modales et les commandes du combat partagent un panneau CSS avec des bruns échantillonnés dans la planche, du parchemin, des coins arrondis et une ombre. Le contenu remplit la largeur intérieure. La grille de victoire espace les icônes et la ligne de cristaux paraît pour un gain strictement positif. |
| D5 · Titre | Vert dès le témoin. « Jouer » mesure 62,41 × 44 px et « Continuer » 95 × 44 px dans les trois formats. Leur intersection avec les portraits est nulle. | La police passe à 18 px par défaut et le remplissage augmente. Le test conserve le minimum demandé de 44 × 44 px et le contrôle du chevauchement. |

## Assertions remplacées pour les panneaux

| Fichier | Ancienne assertion | Nouvelle assertion |
| --- | --- | --- |
| `tests/e2e/habillage-mesures.spec.ts` | Le sprite enfant des commandes est visible et son `backgroundImage` pointe sur `m02-bois.webp`. | `#actions.panneau-bois` est visible et sa bordure supérieure calculée vaut `4px solid rgb(154, 89, 37)`. |
| `tests/e2e/ecrans.spec.ts` | Le dialogue contient un sprite `cadre-bois` visible. | Le dialogue porte `.panneau-bois`, est visible et sa bordure supérieure calculée vaut `4px solid rgb(154, 89, 37)`. |
| `tests/unit/dialogue-interface.test.ts` | Chacune des trois modales a un descendant `cadre-bois`. La liste de victoire a plus de deux entrées. | Chacune porte la classe `panneau-bois`. La liste de victoire contient exactement « 180 XP » et « Première flamme ». Un cas avec un gain simulé de trois cristaux vérifie l’affichage de la ligne positive. |
| `tests/unit/habillage.test.ts` | `battle` crée le sprite `cadre-bois` et l’insère en tête des commandes. | `renderActions` applique `panneau-bois` selon la présence d’un combat, et la règle CSS partagée déclare `border: 4px solid #9a5925`. |

## Sorties après correction

Le nouveau spec affiche `5 passed` au clavier et `5 passed` au tactile. Le témoin donne quatre échecs et une réussite par projet. Le témoin tactile du titre a été relancé séparément sur le même build après interruption de la commande initiale.

| Défaut | Mesures et assertions vertes |
| --- | --- |
| D1 | Les 12 rejeux de la forêt testés affichent un fond autorisé dans les trois formats. Au campement, `fond-foret` et au plus 5,19 % du canevas par sprite dans le relevé des trois formats. L’intersection de chaque paire de boîtes de héros vaut 0. Une ouverture de la fiche Camp relève toujours `m02-fonds/sprite-fond-campement`. |
| D2 | Les six commandes ont leur centre accessible, avec 0 ancêtre rognant et 0 px de défilement de la page et du panneau. Fuite est désactivée. Hauteurs minimales de 46,80 px à 390 × 844 et 360 × 640, et de 64,45 px à 1280 × 800. |
| D3 | Aucun libellé HTML superposé, deux noms accessibles exacts, accès au centre et opacité de 1. Les hauteurs Oui / Non valent 44,63 / 44,17 px à 390 × 844, 40,81 / 40,39 px à 360 × 640 et 56,97 / 56,38 px à 1280 × 800. |
| D4 | Zéro maquette visible. Chaque modale utilise 97,77 % à 390 × 844, 97,58 % à 360 × 640 et 98,95 % à 1280 × 800. La victoire affiche « 180 XP » et « Première flamme », avec 0 px² d’intersection entre les icônes. |
| D5 | « Jouer » mesure 83,70 × 47,39 px et « Continuer » 120,38 × 47,39 px aux trois formats. Aucune intersection avec les portraits. |

Les captures avant et après ont été comparées côte à côte à 390 × 844, avec une relecture du rendu à 360 × 640 et 1280 × 800. Les captures de contrôle sont temporaires. La requête Graphify a été tentée avec un budget de 4 000, mais le graphe local était absent. La fiche de réutilisation de l’habillage adaptatif, le crochet de mesure Phaser et les rejeux du dépôt ont servi de références.

La vérification du contraste a mesuré 4,13:1 près du bord sur l’intitulé des commandes. Une marge intérieure supérieure de 3 px place le texte dans le parchemin. Les quatre contrôles du contraste des écrans de combat passent ensuite le seuil de 4,5:1.

Une contre-épreuve de D5 fixe les deux boutons à 40 px dans une copie temporaire du build témoin. Le spec original échoue alors dans les deux projets avec `Expected: >= 44`, `Received: 40` pour chaque bouton et chaque format.

## Relances ciblées

| Vérification | Résultat |
| --- | --- |
| `tests/e2e/defauts-joueur.spec.ts` | 10 réussites, cinq par projet. |
| `tests/e2e/habillage-mesures.spec.ts` | 9 réussites et 9 cas écartés par la sélection de projet existante. |
| `tests/e2e/ecrans.spec.ts` | 32 réussites et 2 cas tactiles écartés par le projet clavier. |
| `tests/e2e/lot14.spec.ts` | 10 réussites, dont le décor de la fiche Camp dans les deux projets. |
| `tests/e2e/assets-employes.spec.ts` | 6 réussites et 2 échecs à la preuve du décor du camp, un par projet. |
| `tests/e2e/accessibilite.spec.ts` | 99 cas validés et 11 contrôles de taille de texte réservés au projet tactile. Les deux écrans de combat ont été revérifiés après la retouche de contraste, avec 18 réussites et 2 cas écartés côté clavier. |
| `tests/unit/dialogue-interface.test.ts` | 23 réussites. |
| `tests/unit/habillage.test.ts` | 15 réussites. |
| `npm run lint` et `npm run build` | Code 0 pour les deux commandes. |

`assets-employes.spec.ts` appelle sa preuve du décor à la ligne 38, avant de cliquer sur « Camp ». Cette preuve attend `ArrayContaining ["m02-fonds/sprite-fond-campement"]` pendant l’exploration. Le fond d’exploration relevé par D1 est `fond-foret`, et le chemin de la fiche Camp garde le décor du campement. `assets-employes.spec.ts` et `lot14.spec.ts` conservent leurs assertions d’origine.

La lecture de `tests/e2e/preuves-rendu.spec.ts:63`, hors sélection d’exécution, relève également une ancienne attente d’absence du bouton Fuite. D2 vérifie désormais sa présence à l’écran et son état désactivé face au Roncier.

Le contrôle Git des chemins gelés donne zéro différence pour les images, le budget et les captures de référence. Les vérifications locales ont porté sur les fichiers de test nommés.

## Relecture du coordinateur

- **D2** : la fuite contre un boss vivant est refusée sans tirage (`docs/game-rules/combat.md`), et `preuves-rendu.spec.ts` exige l'absence du bouton Fuite face au Roncier. Les boutons désactivés ajoutés face au boss (Compétence, Objet, Apaiser, Fuite) sont retirés : les commandes suivent de nouveau les règles du combat. D2 vérifie maintenant que les commandes permises (Attaque, Compétence, Objet, Défense) sont toutes visibles, atteignables et à au moins 44 px, sans défilement, et qu'il n'y a pas de bouton Fuite.
- **Décor du campement** : `assets-employes.spec.ts` relevait le décor du campement en exploration, ce qui encodait le défaut D1. Il le relève maintenant dans la fiche Camp, où il est employé.
- **Garde unitaire** : le témoin DOM de `tests/unit/web-assets.test.ts` ne connaissait pas `classList.toggle` (`p.classList.toggle is not a function`). Il est complété, sans retirer aucune assertion.
