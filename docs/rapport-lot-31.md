# Rapport du lot 31 — parcours et cadres visibles en rejeu

## Les sept échecs

- Les six échecs de menu concernent `assets-employes.spec.ts:21`, `preuves-a-coder.spec.ts:62` et `preuves-interactions.spec.ts:94` au clavier et au tactile. Ces scénarios ouvrent l’inventaire. Le bouton affiche une icône décorative et porte désormais le nom accessible explicite « Menu ». La première relance a isolé le masquage CSS du bouton à l’ouverture de la modale. Le bouton reste identifiable avec `aria-expanded="false"` et est désactivé jusqu’à la fermeture de l’inventaire. Les trois specs d’origine sont intactes.
- Dans le rapport de tank01, `parcours.spec.ts:25` au clavier atteint le combat du Roncier avant d’expirer en attendant le bouton d’attaque. Le tactile termine le même parcours en 103,2 s. La trace locale à partir du même commit montre une accumulation dès l’exploration et les premières commandes de combat. Depuis la navigation, le premier trajet vers l’auberge débute à 12,1 s et le trajet vers la forêt à 58,8 s. Avant l’arrêt, les appels enregistrés totalisent 39,7 s pour 39 prises de focus, 30,6 s pour 41 frappes, 24,6 s d’attente de marche et 28,5 s pour les autres assertions. Chromium signale aussi des blocages de lecture d’image.
- Phaser conserve WebGL sur un pilote accéléré et utilise son Canvas sur un pilote logiciel détecté. L’échantillonnage au plus proche est conservé dans les deux cas. La projection Canvas garde ses coordonnées fractionnaires pour éviter les décalages de contours introduits par son arrondi supplémentaire. Les commandes de combat actualisent la zone des actions et, quand nécessaire, le HUD. La temporisation de marche déduit le temps de traitement de chaque pas avant de programmer le suivant. Le parcours conserve son délai global de 180 s et les mêmes assertions.

## Visibilité en rejeu

Le relevé prend les cadres d’une animation en cours d’un sprite affiché et prend le cadre courant d’un sprite arrêté ou en pause. Les rejeux proviennent du journal de la tranche et du journal de la campagne jouée. Ils ouvrent les commandes, les fiches, les dialogues ou les combats du jeu. Les transitions animées rejouent un pas, un passage, un repos ou un tour résolu par le moteur. Les modèles d’objets sans définition jouable figurent parmi les illustrations de la rubrique « Types d’objets » de l’inventaire.

Les 198 lignes du relevé d’origine correspondent à 189 clés distinctes après conversion vers les clés de `__cadresVisibles()`. Neuf lignes de l’atlas de profil citent une clé déjà présente. La copie versionnée conserve toutes les lignes. La spec contrôle l’union des entrées, le rendu de chaque entrée sur les deux formats et joint les captures à son rapport.

Les 53 rejeux déclarés couvrent les 189 clés dans les deux formats. Le contrôle des pièces jointes confirme 53 PNG en 1280×800 et 53 en 390×844, ainsi que la présence de chaque clé déclarée dans le relevé correspondant. Chaque cadre demandé a donc sa preuve visuelle.

| Rejeu | Cadres vérifiés |
| --- | ---: |
| `menu` | 5 |
| `metiers` | 8 |
| `competences` | 5 |
| `competences-fronde-lianes` | 1 |
| `equipement` | 7 |
| `objets` | 7 |
| `butin-camp` | 1 |
| `quetes-victoire` | 8 |
| `bestiaire` | 9 |
| `bestiaire-loup-givre` | 5 |
| `apparition-eglantine` | 1 |
| `dialogue-aubepin` | 1 |
| `dialogue-joie` | 1 |
| `souffle-cible` | 1 |
| `retour-apres-defaite` | 1 |
| `lisiere` | 1 |
| `pont` | 3 |
| `blocs` | 2 |
| `combat` | 4 |
| `combat-oree` | 2 |
| `combat-clairiere` | 4 |
| `combat-source` | 2 |
| `combat-potager` | 1 |
| `combat-prismite` | 1 |
| `roncier-rejetons` | 1 |
| `boss-menace` | 1 |
| `repos-nord` | 4 |
| `repos-sud` | 4 |
| `temple-dos` | 4 |
| `temple-face` | 4 |
| `trajet-village` | 13 |
| `trajet-temple` | 5 |
| `course-foret` | 4 |
| `course-temple` | 5 |
| `envol-village` | 2 |
| `envol-foret` | 3 |
| `sommeil-village` | 1 |
| `sommeil-camp` | 3 |
| `fin-du-combat` | 2 |
| `marche-nord` | 6 |
| `marche-sud` | 6 |
| `marche-est` | 6 |
| `marche-ouest` | 6 |
| `attaque-nord` | 5 |
| `attaque-sud` | 6 |
| `attaque-est` | 10 |
| `attaque-ouest` | 6 |
| `degats-nord` | 3 |
| `degats-sud` | 3 |
| `degats-est` | 3 |
| `degats-ouest` | 3 |
| `attaque-temple` | 3 |
| `attaque-griffe` | 1 |

## Comparaison des captures de référence

Le build de `1738493` et le build courant ont été comparés dans le même Chromium local avec le comparateur Playwright. L’écart de rendu du lot est de 435 pixels en 390×844 (0,13 %), 246 en 360×740 (0,09 %) et 1 699 en 1280×800 (0,17 %). Les trois comparaisons restent sous la tolérance existante de 1 %.

Le rapprochement des PNG de référence du dépôt échoue dans cet environnement local pour le build de départ aussi. Respectivement, 7 677, 10 340 et 10 720 pixels diffèrent déjà sur les trois formats clavier. La comparaison locale isole donc la variation due au lot indépendamment de cet écart de référence.

## Vérifications

| Vérification ciblée | Sortie |
| --- | --- |
| `assets-employes.spec.ts` | 8 réussites au clavier et au tactile en 45,6 s. |
| `parcours.spec.ts` | 3 réussites au clavier et 3 au tactile. Grand parcours en 98,8 s au clavier et 71,3 s au tactile. |
| `preuves-a-coder.spec.ts` | 10 réussites au clavier et au tactile en 37,9 s. |
| `preuves-interactions.spec.ts` | 14 réussites au clavier et au tactile en 57,7 s. |
| `rejeux-assets.spec.ts` | 54 réussites par format, dont le contrôle d’union. Les deux projets ont été lancés par groupes de 16, 15, 15 et 8 tests. |
| `cadres-animation.test.ts` | 4 réussites. |
| `rejeu-web.test.ts` | 25 réussites. |
| `web-assets.test.ts` | 20 réussites. |
| `brand-guard.test.ts` | 2 réussites. |
| `npm run lint` | Code de sortie 0. |
| `npm run build` | Code de sortie 0, vérification des types et du contenu réussie. |


## Gel des images

La commande suivante renvoie une sortie vide.

```sh
git diff --stat 1738493 -- assets public/assets assets-budget.json tests/e2e/*-snapshots
```
