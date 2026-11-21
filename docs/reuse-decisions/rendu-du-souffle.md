# Rendu du souffle

| Candidat | Licence | Application |
| --- | --- | --- |
| Sprites d’atlas et tween du souffle dans l’adaptateur Phaser | MIT pour le code, `LicenseRef-David-Prive-Tous-Droits-Reserves` pour les planches | Réutilise le projectile, le ciblage et les projections de la caméra. Un second sprite porte la traînée découpée dans la planche. |
| Émetteur de particules de Phaser alimenté par un cadre d’atlas | MIT pour Phaser, même licence pour les planches | Conviendrait à une dispersion. Le jet continu et orienté de la planche demanderait une simulation et des réglages supplémentaires. |

Le tween existant pilote les deux sprites. La pose réutilise la sélection directionnelle des atlas.
