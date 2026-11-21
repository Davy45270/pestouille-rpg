# Cartes et parcours

## Besoin

Valider les plans d'origine (32×24, bords fermés, spawn libre, marqueurs atteignables) et calculer collisions,
sorties et atteignabilité dans le moteur, sans navigateur.

## Candidats

| Candidat | Licence | Décision |
| --- | --- | --- |
| Schéma de carte d’origine, graphe et transitions du moteur | MIT dans le dépôt | Réutilisés pour valider les plans et arbitrer les transitions du slice. |
| Chargeur Tilemap de Phaser, déjà présent côté rendu | MIT | Lit le JSON Tiled exporté. La scène garde les fonds des planches. Le moteur calcule les collisions et l’atteignabilité sans navigateur. [API Tilemap](https://docs.phaser.io/api-documentation/class/tilemaps-tilemap) |
| Tiled et export JSON | GPL pour l’éditeur autonome | Les couches et propriétés conviennent à un outil de création de cartes. Les plans du MVP sont déjà versionnés dans le format JSON source et utilisent une couche de décor déclarative. [Format JSON et export CLI](https://doc.mapeditor.org/en/stable/reference/json-map-format/) |
| PathFinding.js | MIT | Fournit plusieurs algorithmes de recherche sur grille. Le chemin de campagne doit aussi tenir compte des objectifs, des transitions entre cartes et des portes à drapeaux. La bibliothèque demanderait cet adaptateur. [Sources et licence](https://github.com/qiao/PathFinding.js) |

## Choix

Le schéma d'origine et le moteur du dépôt. La recherche sur la grille utilise une file FIFO et un ensemble de cases
déjà vues. Elle partage le format de la carte avec le moteur. Le rejeu utilise le déplacement public et vérifie la
destination après chaque recherche.

## Risques

- Les plans livrés n'ont presque pas de murs intérieurs : la recherche est peu exercée par le contenu réel.
- Une sortie conditionnelle n'est sûre que si la campagne passe par le même filtre que la carte.

## Tests de qualification

- `tests/unit/source-maps.test.ts` : contrôle de chaque plan, murs, coffres, validateur.
- `tests/unit/sorties-conditionnelles.test.ts` : sorties présentes fermées sans leur drapeau.
- `tests/unit/mvp-world.test.ts` : lieux du graphe sur les plans et liaisons entre régions.

## Cartes de la tranche jouable

Le JSON Tiled embarqué fournit la grille de collision et les objets du rendu Phaser. L'outillage compare
la grille au plan et aux emprises d'origine, vérifie les références avec Ajv et rejoue la progression
du moteur. Les tuiles sont des coupes 16 × 16 de la planche de David. Le rendu utilise les fonds déjà
composés pour préserver leur cadrage et leurs détails. ImageMagick, déjà utilisé dans la chaîne d'assets
(licence ImageMagick), assemble les coupes et rend les aperçus hors navigateur. Tiled reste utilisable
pour inspecter ou modifier les cartes au format JSON. Aucun paquet ajouté.
