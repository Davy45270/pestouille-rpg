# Diagnostic local

## Candidats

| Candidat | Licence | Choix |
| --- | --- | --- |
| API Web Performance, événements d'erreur, Blob et hash de l'état du moteur | Standards Web et MIT pour le moteur | Retenus pour les mesures en mémoire et le téléchargement explicite. |
| SDK de télémétrie avec collecte distante | Variable selon le SDK | Écarté. Le diagnostic demandé tient dans trois champs et se consulte hors ligne. |

## Choix

Le diagnostic s’appuie sur les API natives et l’empreinte de l’état fournie par le moteur.
Les événements sont comptés. Les messages, les piles, les URL et les états de partie sont exclus du fichier.

## Tests de qualification

- `tests/e2e/lot14.spec.ts` vérifie le diagnostic et l’export JSON de ses trois champs.
