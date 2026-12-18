# Phalène lunaire

## Candidats

| Candidat | Licence | Usage |
|---|---|---|
| Lapin ailé et chauve-souris des planches de David | CC-BY-SA-4.0 | Échelle et couleurs. Aucune découpe ne représente une phalène. |
| Chaîne de redessin et d’atlas du dépôt | MIT, librsvg externe sous LGPL-2.1-or-later | Tracé éditable, export Aseprite et WebP sans perte. |
| Générateur du village | MIT, Pillow sous licence HPND | Réduction pour la carte et ancrage au pied. |

## Choix

À la demande de David du 18 décembre 2026, Codex dessine une pose originale
en SVG sous la licence des illustrations. La chaîne de découpe exporte un
atlas indépendant pour garder les positions et les empreintes des planches
intactes. Le village reprend cette même pose avec des retouches à 20 px.

## Tests de qualification

- `tests/unit/assets-planches.test.ts` vérifie les couleurs, la taille et la distinction avec le lapin.
- `tests/unit/web-assets.test.ts` vérifie les deux branchements et le budget.
