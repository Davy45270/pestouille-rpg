# Pestouille RPG — habillage des trois formats et vérifications unitaires

Les huit échecs du relevé de référence passent dans les tests ciblés. Les cartes du groupe restent dans la scène, au-dessus des commandes. Les quatre héros du village s’alignent sur une rangée. En combat, les deux camps sont séparés et les six actions principales tiennent dans une grille de trois colonnes sur deux lignes, à l’intérieur du cadre bois.

Le dialogue couvre le bas de la scène, avec le portrait à gauche, le nom dans son bandeau et le parchemin à droite. La flèche ▼ remplace la réplique courante par la suivante. Quand le nom figure déjà dans le bandeau, il est retiré du début de la réplique pour laisser la place au texte. Les portraits d’Églantine et d’Aubépin chargent les images livrées. Les portraits issus d’atlas à plusieurs images utilisent une découpe CSS.

## Causes et correctifs des huit échecs

| Fichier | Échecs | Cause et correctif |
|---|---:|---|
| `atlas-generation.test.ts` | 3 | Les éléments de `e04-recrutement`, `m01-dialogue` et `m02-bois` figuraient dans les tables. La valeur de `detoure` était omise et le test obtenait la même valeur indéfinie que pour un cadre absent. Les trois tables déclarent désormais `detoure: false`, en accord avec la provenance. Cela couvre les boutons Oui et Non, le portrait d’Aubépin et le cadre bois. |
| `lot13-preuves.test.ts` | 1 | Le test appelait `git ls-files`. Il parcourt désormais l’arborescence en ignorant les répertoires locaux et les sorties de build. Les contrôles de chemin, d’empreinte et d’import sont conservés. Les huit tests de ce fichier passent également dans une archive sans `.git`. |
| `options-web.test.ts` | 1 | Objets et Équipement partageaient le même pictogramme. Équipement réutilise l’épée découpée d’un atlas existant. |
| `preuves-outillage.test.ts` | 1 | Le catalogue omettait `data-equiper` et le menu Équipement. `parcours.spec.ts` active le talisman d’écorce et vérifie le gain de trois points de défense. Le catalogue couvre aussi Camp et Diagnostic d’après `lot14.spec.ts`, ainsi que la flèche d’après le nouveau spec. |
| `sprites-branchement.test.ts` | 2 | La preuve cherchait Aubépin sous le libellé accentué en minuscules. Le registre utilise l’identifiant `aubepin`. La preuve et sa contre-épreuve utilisent la clé du contenu. La figure de terrain `pnj-sage` reste à la place du village et le dialogue utilise `aubepin-portrait`. |

Les deux échecs supplémentaires de `docs.test.ts` venaient de la fiche du diagnostic local. Elle présente désormais ses candidats, son choix et sa qualification. L’inventaire renvoie vers la fiche.

## Boîtes calculées

Dimensions en pixels CSS pour une taille de texte de base de 16 px. Les valeurs de la scène sont des minima garantis par la grille. Les tailles de combat utilisent ces hauteurs minimales et des réserves de 64 px en haut et de 152 px en bas sur téléphone, puis de 64 et 108 px sur bureau. Le rendu calcule ses réserves à partir des jauges, des fiches et de la bourse.

| Écran ou règle | 390 × 844 | 360 × 740 | 1280 × 800 |
|---|---:|---:|---:|
| Village, combat et dialogue · largeur de scène | 382 | 352 | 1 264 |
| Village, combat et dialogue · hauteur minimale de scène | 506,4 | 444 | 480 |
| Village et combat · scène vers le panneau de commandes | 4 | 4 | 4 |
| Village et combat · bas des fiches vers le panneau de commandes | 8 | 8 | 12 |
| Village · écart entre cadres des héros avec un fond de 960 × 540 à la hauteur minimale | 8,7 | 7,6 | 12,2 |
| Combat · côté des cases des héros et des ennemis ordinaires | 87,5 / 183 | 80 / 132 | 150 / 300 |
| Combat · séparation entre les camps | ≥ 8 verticalement | ≥ 8 verticalement | ≥ 8 horizontalement |
| Combat · grille d’actions principales | 3 × 2 | 3 × 2 | 3 × 2 |
| Dialogue · largeur du panneau en proportion de l’écran | 382 / 97,9 % | 352 / 97,8 % | 1 264 / 98,8 % |
| Dialogue · largeur de la boîte du portrait | 140,6 | 129,2 | 475,8 |
| Dialogue · largeur de la boîte du parchemin | 225,4 | 206,8 | 772,2 |
| Dialogue · largeur disponible pour le texte | 217,4 | 198,8 | 744,2 |

La grille précédente réservait une hauteur fixe à la scène et distribuait l’espace restant aux commandes. Les commandes courtes pouvaient donc en être éloignées. La scène prend maintenant la hauteur qui reste après les commandes et le journal. Les fiches s’alignent sur son bord inférieur et la bourse se place au-dessus d’elles.

L’ancienne fiche de dialogue partageait des lignes de grille avec le HUD, ce qui créait une colonne implicite. Elle est maintenant ancrée sur toute la largeur au bas de la scène. Le parchemin et le portrait ont des colonnes explicites. En combat, la formation réserve des zones disjointes. Les tailles maximales vérifiées dans ces zones remplacent le critère de doublement, incompatible avec quatre héros sur une rangée à 360 px.

Le rapprochement avec les planches reprend les découpes et les choix de [l’habillage précédent](rapport-lot-18.md), du [panneau et des atlas existants](reuse-decisions/habillage-adaptatif.md) et du [contrôle des ressources](../tests/unit/web-assets.test.ts). La recherche Graphify sur Pestouille RPG, le téléphone, le portrait, les atlas, Phaser et Playwright a retourné 384 nœuds.

## Vérifications exécutées

- **115 tests réussis sur 115** dans les dix fichiers ciblés `atlas-generation`, `lot13-preuves`, `options-web`, `preuves-outillage`, `sprites-branchement`, `habillage`, `brand-guard`, `docs`, `dialogue-interface` et `web-assets`.
- **8 tests réussis sur 8** pour `lot13-preuves` dans une archive temporaire sans `.git`.
- `npm run lint` et `npm run build` réussis. Le build valide aussi le typage et le contenu. Vite signale un paquet JavaScript minifié de 2 158 kB, au-dessus du seuil d’avertissement de 2 000 kB.
- `playwright test --list` découvre le nouveau spec. La vérification du rendu, du chargement des portraits et du nombre de mots par ligne reste à effectuer sur l’hôte navigateur. Les captures de référence n’ont pas été régénérées.

## Specs à rejouer sur l’autre hôte

1. [Habillage mesuré](../tests/e2e/habillage-mesures.spec.ts) en premier, seul, après `npm run build`. Les neuf cas actifs mesurent les trois écrans aux trois formats. Le spec joint les boîtes CSS, les rectangles Phaser projetés dans le canevas, les dimensions des pistes de la grille et le nombre de mots par ligne.
2. [Parcours](../tests/e2e/parcours.spec.ts) et [preuves des interactions](../tests/e2e/preuves-interactions.spec.ts) pour l’équipement, les choix et les commandes.
3. [Écrans](../tests/e2e/ecrans.spec.ts), [preuves de rendu](../tests/e2e/preuves-rendu.spec.ts), [personnages et jauges](../tests/e2e/personnages-et-jauges.spec.ts), [choix de dialogue](../tests/e2e/choix-dialogue.spec.ts) et [accessibilité](../tests/e2e/accessibilite.spec.ts) pour les régressions de présentation et de navigation.

## Commits locaux sur main

- `1d9abfc` Complète la fiche de réutilisation du diagnostic local.
- `4259d2c` Corrige les preuves unitaires et adapte les scènes aux trois formats.
- Le commit « Consigne les mesures et les vérifications de l’habillage » ajoute ce rapport.
