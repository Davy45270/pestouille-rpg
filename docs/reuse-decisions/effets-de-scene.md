# Effets de scène et cadres adaptatifs

## Candidats

| Candidat | Licence | Évaluation |
| --- | --- | --- |
| Animations, caméra et tweens Phaser | MIT | Les personnages, leurs pieds et les projectiles ont déjà les coordonnées de la scène. |
| Panneaux DOM et découpe CSS des atlas du dépôt | MIT pour le code, illustrations de David sous CC-BY-SA-4.0 | Les contrôles gardent leur focus et les angles du cadre peuvent conserver leur taille. |

## Choix

Phaser anime les pas des habitants dans leur case et le fondu de caméra. Les poses supplémentaires passent par les atlas de référence puis le PNG réduit du village. Le WebP historique conserve uniquement la face. Les ombres de contact suivent les pieds comme dans les scènes de la première maquette. Les nombres et icônes de combat suivent les cibles après le vol du projectile.

Les fenêtres réutilisent les angles et filets de la case d’inventaire d’Elements_03 et du parchemin de Maquette_01. Le texte et la commande de progression restent accessibles dans le DOM.

## Tests de qualification

- `tests/unit/habillage.test.ts` vérifie le fondu, les ombres de contact et le cumul des impacts par cible.
- `tests/unit/souffle.test.ts` vérifie le trajet du projectile et le retrait des effets.
- `tests/unit/dialogue-interface.test.ts` vérifie les cadres des fenêtres et la progression des répliques.
