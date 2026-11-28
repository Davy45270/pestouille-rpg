# HUD compact en exploration

| Candidat | Licence | Décision |
| --- | --- | --- |
| Superposition HTML existante, avec les portraits, les jauges et les gardes tactiles du jeu | MIT pour le code, ressources régies par LICENSE-ASSETS.md | Retenue. Les commandes et les jauges conservent leurs rôles et leurs valeurs dans le DOM. |
| Calque dans la scène du moteur de rendu Phaser déjà installé | MIT | Écarté. Il faudrait doubler les commandes, les jauges et le journal dans le DOM pour les rendre accessibles. |

À taille de texte normale, sur téléphone sans encoche, le groupe compact commence à 54 px.
Les cartes font 26 px et la bourse de 22 px commence 2 px sous les cartes. Les détails du groupe
restent accessibles au toucher et au clavier. Les noms et les valeurs apparaissent sous la bourse,
sans déplacer les portraits ni la bourse.

Le journal s'ouvre à la demande ou à l'ajout d'une ligne. Chaque ouverture ou nouvelle ligne
relance les quatre secondes d'affichage. Le repli masque la boîte sans retirer le journal vivant
du DOM accessible. Le combat garde son journal permanent.
