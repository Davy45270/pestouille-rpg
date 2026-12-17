# Commerce et évolution du groupe

## Candidats

| Candidat | Licence | Portée |
| --- | --- | --- |
| Réutiliser les transactions de l’inventaire et des créatures | MIT, dépôt | Validations de prix, de piles et de branches déjà testées |
| Composer les mutations avec le seul réducteur de partie | MIT, dépôt | Dupliquerait les contrôles d’éligibilité et de consommation |

## Choix

Les actions de partie vérifient la proximité du dispensaire ou du camp et appellent les transactions existantes. Seul un succès modifie la partie et déclenche la sauvegarde habituelle.

## Tests de qualification

- `tests/unit/services.test.ts` couvre les actions, leurs refus et la reprise.
- `tests/unit/inventory.test.ts` couvre les transactions atomiques.
