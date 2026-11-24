# Rendu du village tiré des planches

| Candidat | Licence | Évaluation |
| --- | --- | --- |
| Fond statique et sprites de la scène actuelle | MIT pour le code, licence privée de David Sevin pour les images | Les sprites et la caméra sont réutilisables. Le fond statique ne suit pas les cases de collision et demande un agrandissement. |
| Couche de tuiles et sprites Phaser, objets Tiled pour les repères | MIT pour Phaser et le code de lecture, licence privée de David Sevin pour les images | Le sol, les repères et les collisions partagent la même grille. Chaque sprite garde son cadre et sa profondeur. |

Le village utilise la seconde solution et reprend le déplacement du moteur et le suivi de caméra existants. Les façades sont placées dans les coordonnées de la grille. Le calque de collision reste éditable et un test recoupe ses cases avec l’alpha livré.
