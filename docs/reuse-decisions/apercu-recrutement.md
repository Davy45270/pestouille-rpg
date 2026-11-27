# Aperçu du recrutement

| Candidat | Licence | Portée |
| --- | --- | --- |
| Partager les contrôles de `resolveRecruit` | MIT, dépôt | Donne l’admissibilité, la garantie du tutoriel et la chance du tirage |
| Appeler `resolveRecruit` sur un instantané | MIT, dépôt | Simule un résultat dépendant de la graine et construit un état de combat inutile à la jauge |
| Vérifier l’admissibilité dans l’interface | MIT, dépôt | Duplique les règles et leur ordre de priorité |

La jauge partage les contrôles du moteur ainsi que les règles construites pour le round.
L’aperçu lit le combat courant sans effectuer de tirage. Une cible KO est signalée à
l’interface et le moteur conserve son événement d’annulation sans motif.
