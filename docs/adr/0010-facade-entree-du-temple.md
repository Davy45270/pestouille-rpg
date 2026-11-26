# 0010 — La façade est l’entrée du temple, l’intérieur est un plan en carreaux

- Date : 2026-11-26
- Statut : acceptée. Décision David 26/11 (bouton) : « Façade = entrée ».

## Contexte

Lors de la relecture côte à côte du 26/11 (P12), les écrans temple, leviers et ouverture-coffre ont été jugés non conformes à la
règle C0 : on ne marche jamais sur un bâtiment. Le plan du temple (`content/maps/foret_murmures/dungeon.json`, 32×24) est vu
de dessus. Il était pourtant dessiné sur `fond-temple`, une façade vue de face (porte-arbre, colonnes, escalier).
Dans ce rendu, le groupe se tenait sur les chapiteaux et sur la porte, et le coffre et les leviers flottaient. Superposée au
tableau, la grille de collision ne correspond à rien : sur les 6 repères du temple, aucun ne tombe sur le sol peint.

## Décision

1. **La façade est l’écran d’entrée** : c’est le lieu `temple.parvis`, sur la carte `foret_murmures_parvis` (30×14). Cette
   grille suit le tableau. Seuls le palier devant la porte-arbre et l’escalier sont praticables. La porte (sortie
   `porte_arbre`) mène au hall, et le bas de l’escalier ramène à la forêt. Le graphe devient
   `forest.temple_gate → temple.parvis → temple.hall`. Le hall garde sa porte « groupe au complet ».
2. **L’intérieur garde son plan** (hall, blocs, leviers, clé, antichambre, Roncier ; énigmes inchangées). Il est rendu
   **vu de dessus, en carreaux des planches** (`e03-objets`) : une dalle pour chaque case praticable, un bloc de pierre
   assombri pour chaque case bloquée. Aucun dessin nouveau. Leviers, coffre et blocs sont posés sur des cases de sol.
3. **Mesure** : `packages/renderer-phaser/src/sol.ts` porte le masque de sol de chaque fond peint (rectangles en pixels du
   cadre). Il compte les cases praticables hors du sol dessiné. La page le publie dans `body[data-cases-hors-sol]`, qui doit
   valoir 0. P18 lit cet attribut sur les écrans `sol: true` du manifeste qualité et passe au rouge s’il est absent ou
   supérieur à 0. `tests/unit/sol-peint.test.ts` vérifie toutes les cartes. Sa contre-épreuve confirme que l’ancien rendu
   (plan vu de dessus sur la façade) posait plus de 100 cases sur des murs.

## Conséquences

- Une quatrième carte s’ajoute aux trois cartes d’origine. Les tests qui figeaient « trois cartes », « 18 lieux » et la
  liaison directe porte du temple → hall suivent cette décision.
- Les journaux de rejeu passent par le parvis (`move` vers `temple.parvis`).
- Le test A2 (fond à facteur entier) porte sur le parvis, seul écran du temple à fond peint. Les carreaux de l’intérieur
  sont des objets, pas un fond.
