# Lot 2 de la v2 — village des Lucioles

Le village utilise les planches du 21 novembre et les tuiles livrées de la planche 02. Il contient sept façades et accès, huit éléments de mobilier et douze habitants animés. Les repères Tiled gardent leurs coordonnées. Les portes et les collisions utilisent le même relief pour le toucher, le clavier, le glissement et la manette.

## Fichiers

| Fichier | Changement |
| --- | --- |
| `assets/provenance.json` | Provenance des 66 cadres v2, avec le SHA-256 des vingt planches originales. |
| `assets/liste-assets.json` | Empreintes et tailles des 100 fichiers v2 livrés et de référence. |
| `assets-budget.json` | Plafonds par atlas et plafond WebP de 2 585 866 octets, dont 860 362 pour les atlas v2. |
| `docs/content-provenance/illustrations.md` | Origine des illustrations et inventaires associés. |
| `tests/assets/empreintes-planches.json` | Relevés RVB de 24 points par cadre depuis les planches originales. |
| `docs/reuse-decisions/village-planches.md` | Comparaison du fond statique et du rendu avec la couche de tuiles Phaser. |
| `content/tiled/village.json` | Sol pavé, allées, herbe et 236 murs intérieurs sous les dessins. Les repères conservent leurs coordonnées et leurs types de sol pour l’éditeur. |
| `content/world/mvp-decor.json` | Emprise fixe de l’herboriste commune au village et aux variantes historiques de l’éditeur. |
| `packages/content/src/game-data.ts` | Le village jouable prend son relief dans Tiled. Les variantes éditées continuent de charger leur propre relief. |
| `packages/content/src/tiled-map.ts` | Lecture partagée du relief de collision Tiled. |
| `packages/renderer-phaser/src/sprites.ts` | Le registre par nom de manifeste charge aussi les vingt atlas v2. Les repères villageois de la première version cèdent la place aux habitants v2. |
| `packages/renderer-phaser/src/village.ts` | Positions du mobilier, des façades et des habitants, projection 24 unités par case, calcul des boîtes de cadre et cinq portes. |
| `packages/renderer-phaser/src/layout.ts` | Projection de grille partagée par le village et les cartes à fond. |
| `packages/renderer-phaser/src/echelle-pestouille.ts` | Plafond d’échelle configurable pour garder les cadres natifs au village. |
| `packages/renderer-phaser/src/view.ts` | Tuiles au plus proche voisin, herbe répétée au-delà des bords, caméra et profondeur par la base. Les habitants gardent leur animation entre les pas. Boîtes projetées et calque de contrôle. |
| `apps/web/main.ts` | Priorité au mur sur un toucher de silhouette au village, adaptation CSS du crochet de test et lecture de `?collisions=1`. |
| `apps/web/pilotage.ts` | Une sauvegarde antérieure qui reprendrait dans un mur du village revient au repère courant s’il est libre, sinon au départ. |
| `tests/unit/village-collisions.test.ts` | Comparaison du calque aux alpha WebP du centre et des quatre quarts, y compris après translation de caméra. Vérification des portes et habitants, du trajet court, de l’allée et de la reprise. |
| `tests/ci/dist.test.ts` | Plafonds du build recalculés avec les atlas livrés. |
| `docs/adr/0009-budgets-des-planches.md` | Poids mesurés et plafonds du build. |

Corrections des deux inventaires e2e

- `tests/e2e/p16-elements-attendus.json` attend maintenant le cadre A du garde zèbre v2 à la place du garde v1 retiré de la lisière.
- `tests/e2e/rejeux-assets.json` demande ce même cadre au rejeu de la lisière.

## Grille du village

Les coordonnées partent du coin nord-ouest. Les ancrages de décor sont les points bas des cadres, en unités de case. Les coordonnées des portes désignent des cases entières.

| Décor | Ancrage (x, y) | Porte |
| --- | --- | --- |
| Maison de Nox | (8.5, 8.95) | (10, 8) |
| Dispensaire | (13.7, 10.95) | (13, 10) |
| Forge | (22.49, 8.95) | (22, 8) |
| Auberge | (24.5, 18.35) | (22, 16) |
| Armurier | (10.8, 22.6) | |
| Herboriste | (5.8, 16.5) | |
| Puits | (16.5, 2.95) | (16, 2) |
| Fontaine | (16.7, 10.9) | |
| Banc | (13.4, 14.8) | |
| Lanterne | (15.4, 15.8) | |
| Bannière bleue | (10.8, 13.5) | |
| Étal | (14.5, 18.5) | |
| Caisses | (16.6, 18.5) | |
| Pot de fleurs | (17.5, 14.6) | |
| Panneau indicateur | (28.5, 14.9) | |

La place et la source de sauvegarde se trouvent en (15, 12), le départ en (16, 12), la source du guide en (19, 10) et la sortie de la forêt en (30, 12). Le trajet vers (19, 13) passe par (17, 12), (18, 12) et (19, 12). Toute l’allée est libre entre le départ et la lisière. Le premier obstacle en ligne droite vers le nord est en (16, 10).

| Habitant | Case | Habitant | Case |
| --- | --- | --- | --- |
| Corbeau saltimbanque | (19, 9) | Paysan renard | (9, 9) |
| Cochon moine soigneur | (9, 10) | Médecin zèbre | (9, 11) |
| Girafe barde | (21, 16) | Zèbre cuisinier | (21, 17) |
| Garde zèbre | (30, 12) | Paysanne renarde | (6, 17) |
| Paysan zèbre | (14, 22) | Enfant renard | (11, 15) |
| Garde renard | (22, 9) | Villageoise lémurienne | (18, 15) |

Le puits couvre la case de l’entrée existante `enter_dungeon`. La case est franchissable. Le donjon du village reste hors du graphe de la tranche jouable.

## Échelle

Chaque case occupe 24 × 24 unités monde. Quatre tuiles de 16 px d’origine couvrent une case, à 12 px chacune. La plus grande façade mesure 160 unités pour 320 px d’atlas. Le mobilier mesure au plus 69 unités pour 128 px d’atlas. Les habitants mesurent 54 unités pour 96 px d’atlas et bouclent leurs quatre cadres à 4 i/s. Le réglage de mouvement réduit fixe le cadre A.

La caméra utilise l’inverse du plus grand rapport entre les dimensions CSS du canevas et les dimensions de la caméra. Le produit de ces deux facteurs est au plus 1 sur chaque axe. Les sprites sont plafonnés à une unité monde par px d’atlas. Le facteur final reste donc au plus 1 px CSS par px d’atlas. Le canevas se redimensionne au format de la fenêtre, avec un facteur nominal de 1.

Pestouille dispose d’un emplacement de 54 unités, soit 54 px CSS au facteur nominal. Les six façades font de 136 à 160 unités, soit de 2,52 à 2,96 fois cet emplacement. Les images natives de repos directionnelles mesurent 64 px en hauteur, dont 45 lignes d’alpha au seuil de 128. Ce dernier chiffre correspond à la silhouette opaque, indépendamment de la hauteur du cadre.

## Vérifications et limites

- TypeScript, Oxlint, ESLint, build, validation du contenu et contrôle des assets sont verts. Le build pèse 4 929 215 octets, dont 2 650 904 d’images et 2 159 894 de scripts.
- Un relevé direct de l’alpha des WebP avec le décodeur existant concorde avec les 15 décors et leurs cinq portes. Les 424 cases libres sont connexes. Les cinq cartes générées historiques et les deux journaux de rejeu ont été contrôlés via le moteur sous Node. Le tap vers (19, 13), les cinq jalons autour de la place, le blocage au nord et la reprise sur un ancien mur ont aussi été vérifiés au niveau logique.
- Le rendu effectif, les six tailles d’écran, la superposition de contrôle, les gestes tactiles et la manette restent à vérifier en navigateur. Vitest et Playwright n’ont pas été lancés. Les captures de `preuves-rendu.spec.ts` attendent la régénération prévue.
- Les deux inventaires de rejeu comportaient l’ancienne identité du garde. Les assertions de l’oracle du village sont conservées. Son seuil de hauteur porte sur la boîte du héros et laisse la hauteur de la silhouette opaque hors mesure.
