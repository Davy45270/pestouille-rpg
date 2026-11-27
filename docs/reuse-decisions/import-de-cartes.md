# Validation à l’import de cartes

| Candidat | Licence | Portée |
| --- | --- | --- |
| Réutiliser `carteEditable` et `appliquerCarte` | MIT, dépôt | Décodage Tiled, conformité au relief de base et accessibilité des lieux et sorties |
| Compléter la vérification des cases fixes dans l’éditeur | MIT, dépôt | Dimensions et cases fixes, avec une seconde implémentation des règles de jouabilité |

L’import réutilise le décodage Tiled et le contrôle de « Jouer » et « Exporter ».
La limite de 256 Kio s’applique à la taille du fichier avant sa lecture.
