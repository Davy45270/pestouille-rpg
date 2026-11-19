# Cartes et parcours

| Candidat | Licence | Décision |
| --- | --- | --- |
| Schéma de carte d’origine, graphe et transitions du moteur | MIT dans le dépôt | Réutilisés pour valider les plans et arbitrer les transitions du slice. |
| Phaser, déjà présent côté rendu | MIT | Réservé au rendu. Le moteur calcule les collisions et l’atteignabilité sans navigateur. |

La recherche sur la grille utilise une file FIFO et un ensemble de cases déjà vues. Elle partage le format de la carte avec le moteur. Le rejeu utilise le déplacement public et vérifie la destination après chaque recherche.
