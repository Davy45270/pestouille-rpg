# Validation à l’import de cartes

## Candidats

| Candidat | Licence | Portée |
| --- | --- | --- |
| Réutiliser `carteEditable` et `appliquerCarte` | MIT, dépôt | Décodage Tiled, conformité au relief de base et accessibilité des lieux et sorties |
| Compléter la vérification des cases fixes dans l’éditeur | MIT, dépôt | Dimensions et cases fixes, avec une seconde implémentation des règles de jouabilité |

## Choix

L’import réutilise le décodage Tiled et le contrôle de « Jouer » et « Exporter ».
La limite de 256 Kio s’applique à la taille du fichier avant sa lecture.

## Tests de qualification

- `tests/unit/carte-import.test.ts` vérifie la limite de taille, le refus de dimensions incorrectes
  et l’acceptation d’un fichier valide avec une retouche sur une case libre.

« Exporter » télécharge la carte `.tmj` et son jeu de tuiles `tuiles.png`. Placez
les deux fichiers dans le même dossier pour ouvrir la carte dans Tiled. Pour
réimporter la carte dans le jeu, sélectionnez le fichier `.tmj` avec « Importer ».
