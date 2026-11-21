# Encodage WebP des fonds

## Candidats

| Candidat | Licence | Constat |
|---|---|---|
| cwebp, fidélité uniforme pour tout l’atlas | BSD-3-Clause | La chaîne le prend déjà en charge. Le premier réglage conforme de la maquette 01 ajoute 122 296 octets et dépasse à lui seul la marge du budget images. |
| cwebp et Pillow, niveaux distincts pour les cadres puis assemblage en VP8L sans perte | cwebp BSD-3-Clause, Pillow HPND | Les outils sont déjà utilisés par la chaîne locale. Les coordonnées des atlas existants permettent de conserver leur géométrie et la compatibilité du chargeur. |

## Choix

L’encodage uniforme convient à la maquette 02. La maquette 01 utilise les niveaux de fidélité minimaux par cadre avant l’assemblage sans perte. Voir les [mesures du lot 25](../rapport-lot-25.md).

## Tests de qualification

- `tests/unit/web-assets.test.ts` vérifie les budgets et les empreintes.
- `tests/unit/atlas-generation.test.ts` vérifie les cadres des atlas livrés.
