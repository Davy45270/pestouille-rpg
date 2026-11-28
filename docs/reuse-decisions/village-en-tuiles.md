# Village en tuiles

- Phaser Tilemaps (MIT), déjà chargé pour les autres cartes. Le calque sol Tiled et la caméra existante fournissent le rendu et la projection.
- Sprites Phaser par case (MIT), déjà utilisés dans le temple. Cette option double le placement décrit dans Tiled et ajoute un objet de scène par case.

Le village utilise Tilemaps pour le sol et des sprites Phaser à leur taille native pour les objets triés par leur pied et les personnages.

- Pillow (HPND), déjà utilisé pour l’étude et compatible avec Python isolé, fournit le redimensionnement Lanczos, la réduction de palette et l’écriture PNG.
- ImageMagick (licence Apache compatible), déjà utilisé par la chaîne des planches, sait réaliser les mêmes opérations. Pillow permet de réutiliser le calcul de palette et de composer les transitions en mémoire dans le même script.

Les quatre zones de palette sont extraites des planches lors de la préparation et conservées en échantillons pour que la CI puisse reproduire les textures. Les sprites repartent des atlas de référence versionnés. La provenance des échantillons contient le nom de chaque planche, sa boîte et son empreinte. Le calque Tiled « objets » contient les emprises, le calque « décors » contient les images à leur position d’affichage. L’outil dérive les collisions et le terrain depuis les emprises et les tuiles impraticables.
