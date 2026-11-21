# Rapport du lot 34 — Finitions d’écran et retrait de l’atlas bois

## Témoin rouge

Le commit `5272b0d` contient uniquement les trois tests. Sur le build de `82ea338`, la commande `npx playwright test tests/e2e/defauts-joueur.spec.ts -g "D6|D7|D8"` donne `6 failed`, trois au clavier et trois au tactile. Les deux projets reproduisent les mêmes écarts. Les mesures sont en pixels CSS.

| Cas | Sortie rouge |
| --- | --- |
| D6 · Recrutement | À 390 × 844, l’écart titre–portrait vaut 33,03 pour un maximum de 24. Le plus grand écart entre les bords des boutons et ceux des sprites vaut 25,03 / 25,27 (Oui / Non) à 390 × 844, 12,92 / 13,14 à 360 × 640 et 3,95 / 4,25 à 1280 × 800, pour un maximum de 2 avec ces fonds colorés et ces bordures de 2 px. |
| D7 · Quête terminée | À 390 × 844, `Expected: <= 56`, `Received: 74.875` pour la hauteur de « Fermer ». La largeur vaut 74,53 pour un contenu de 54,53. |
| D8 · Journal | Aux trois formats, la liste des lignes rognées contient « Victoire ! » avec `visible: 10.8125` et `hauteur: 20.796875`. |

Une première exécution avait démarré pendant la génération du service worker. La sortie retenue ci-dessus provient de la relance sur le build achevé.

## Correctifs et mesures après correction

La relance de D6, D7 et D8 donne `6 passed`, trois au clavier et trois au tactile.

| Cas | Correctif | Mesures |
| --- | --- | --- |
| D6 · Recrutement | Le panneau épouse son contenu. Le portrait s’aligne en haut de sa rangée. Les boutons ont un fond transparent, aucune bordure et un contour sombre au focus clavier. | 10 px entre le titre et le portrait aux trois formats. Hauteurs Oui / Non de 45,73 / 45,27 à 390 × 844, 41,92 / 41,48 à 360 × 640 et 58,08 / 57,47 à 1280 × 800. Les noms accessibles restent « Oui » et « Non ». |
| D7 · Quête terminée | La modale centre l’ensemble de ses rangées. Le bouton reste centré et prend sa hauteur intrinsèque. | « Fermer » mesure 74,53 × 44 px aux trois formats, soit 20 px de plus que la largeur du libellé. |
| D8 · Journal | En exploration, le journal affiche le dernier message et adapte sa hauteur au texte, y compris quand celui-ci revient à la ligne. | Le rejeu affiche « Nox passe au niveau 5 ! » avec 20,80 px visibles sur 20,80 aux trois formats. |

Le test de contraste de `habillage.test.ts` vérifie désormais, pour chaque lettre des réponses, le contraste entre un pixel du trait et un pixel voisin de son contour dans le WebP livré, composés sur le parchemin. Il conserve le seuil de 4,5:1 dans les deux modes et toutes les autres vérifications de contraste.

Les captures avant et après à 390 × 844 et à 1280 × 800 ont servi à contrôler les trois finitions. Les mesures ci-dessus ont aussi été relevées à 360 × 640. La requête Graphify avec un budget de 4 000 a signalé l’absence du graphe local. Les correctifs réutilisent le panneau DOM, la grille de modale et les sprites existants.

## Retrait de l’atlas

Fichiers supprimés

- `assets/source/m02-bois.decoupe.json`
- `assets/export/m02-bois.json`
- `assets/export/m02-bois.manifest.json`
- `assets/export/m02-bois.png`
- `assets/manifests/m02-bois.json`
- `public/assets/m02-bois.json`
- `public/assets/m02-bois.webp`

Fichiers modifiés

- `assets-budget.json` retire le plafond individuel du WebP de 20 546 octets.
- `assets/liste-assets.json` retire les cinq entrées de l’atlas.
- `assets/provenance.json` retire l’entrée de `sprite-cadre-bois`.
- `tests/assets/empreintes-planches.json` retire l’empreinte du cadre et conserve celle de la planche.

La comparaison Git des fichiers image relève uniquement les deux suppressions listées ci-dessus. Sortie de `git grep m02-bois` après retrait et avant ajout du présent rapport.

```text
docs/rapport-lot-18.md:| m02-bois.webp | 0 | 20 546 | +20 546 |
docs/rapport-lot-21.md:| `m02-bois.webp` | 20546 | 20546 | +0 |
docs/rapport-lot-22.md:| `atlas-generation.test.ts` | 3 | Les éléments de `e04-recrutement`, `m01-dialogue` et `m02-bois` figuraient dans les tables. La valeur de `detoure` était omise et le test obtenait la même valeur indéfinie que pour un cadre absent. Les trois tables déclarent désormais `detoure: false`, en accord avec la provenance. Cela couvre les boutons Oui et Non, le portrait d’Aubépin et le cadre bois. |
docs/rapport-lot-23.md:| `m02-bois` | `sprite-cadre-bois` |
docs/rapport-lot-33.md:| `tests/e2e/habillage-mesures.spec.ts` | Le sprite enfant des commandes est visible et son `backgroundImage` pointe sur `m02-bois.webp`. | `#actions.panneau-bois` est visible et sa bordure supérieure calculée vaut `4px solid rgb(154, 89, 37)`. |
```

## Relances ciblées

| Vérification | Résultat |
| --- | --- |
| `tests/e2e/defauts-joueur.spec.ts` | 16 réussites, huit par projet. |
| `tests/e2e/rejeux-assets.spec.ts` | 110 réussites, réparties en douze lots d’exécution. |
| `tests/e2e/assets-employes.spec.ts` | 8 réussites. |
| `tests/e2e/atlas.spec.ts` | 2 réussites. |
| `tests/unit/assets-chaine.test.ts` | 29 réussites. |
| `tests/unit/web-assets.test.ts` | 20 réussites. |
| `tests/unit/habillage.test.ts` | 15 réussites. |
| `tests/unit/dialogue-interface.test.ts` | 23 réussites. |

La commande Playwright groupée a été interrompue par la limite de durée du terminal. Les résultats ci-dessus proviennent des relances par fichier, projet ou lot, avec la configuration du dépôt et un port de prévisualisation dédié à chaque commande.

`npm run lint` passe sur les deux commits. `npm run build` se termine avec le code 0 et signale la taille du bundle JavaScript. L’atlas est absent des fichiers du build et du précache.
