# Rapport du lot 32 — Rendu Phaser et tests unitaires

## Causes et corrections

Les cinq fichiers en échec sur tank01 ont reproduit les six échecs en local à `2dd8a46`.

| Échec | Cause | Correction |
| --- | --- | --- |
| `lot13-preuves.test.ts` et `assets-chaine.test.ts` | Le lot 31 désactivait `pixelArt` dans le repli Canvas pour éviter le décalage des contours dû à l’arrondi de Phaser. | `pixelArt: true` rétablit le contrat de rendu au plus proche voisin. La caméra principale du repli Canvas désactive explicitement son arrondi et conserve la projection fractionnaire. |
| `preuves-a-coder.test.ts` | Le rendu comparait le nom de la guide et l’identifiant de la griffe à des valeurs inscrites dans la scène Phaser. | L’apparition compare le locuteur courant à celui du dialogue de départ, comme pour le portrait dans l’interface. Le rendu et le rejeu lisent tous deux la griffe dans la présentation de la scène. Le schéma et la validation du contenu contrôlent cette référence. |
| `docs.test.ts`, deux échecs | La fiche des rejeux omettait les rubriques attendues et le lien depuis l’inventaire. | La fiche compare les deux candidats, indique leurs licences, décrit le choix et cite ses tests de qualification. L’inventaire y renvoie. |
| `dialogue-interface.test.ts` | Une chaîne passée à `append()` lors de la construction de l’inventaire entrait dans les enfants éléments du témoin. | Le témoin inclut les chaînes dans `textContent` et expose uniquement les éléments dans `children`, comme le DOM. Toutes les assertions de la modale sont conservées. |

`cadres-animation.test.ts` appelle aussi `GameView.visibleFrames()` avec trois sprites témoins en cours d’animation. Le sprite masqué et celui situé hors caméra produisent chacun une liste vide. Le sprite visible dans la caméra produit les deux cadres de son animation.

## Vérifications

| Vérification ciblée | Sortie |
| --- | --- |
| `tests/unit/lot13-preuves.test.ts` | 8 réussites. |
| `tests/unit/assets-chaine.test.ts` | 29 réussites. |
| `tests/unit/preuves-a-coder.test.ts` | 3 réussites et 1 échec attendu déclaré par le test existant. |
| `tests/unit/docs.test.ts` | 10 réussites. |
| `tests/unit/dialogue-interface.test.ts` | 22 réussites. |
| `tests/unit/cadres-animation.test.ts` | 7 réussites. Le retrait temporaire de chacun des deux filtres de visibilité fait échouer le cas correspondant. |
| `tests/unit/rejeu-web.test.ts` | 25 réussites. |
| `tests/unit/brand-guard.test.ts` | 2 réussites. |
| `tests/e2e/rejeux-assets.spec.ts` | 54 réussites au clavier et 54 au tactile, dont le contrôle d’union pour chaque format. |
| `tests/e2e/parcours.spec.ts` | 3 réussites au clavier et 3 au tactile. Le parcours principal dure 92,913 s au clavier et 80,581 s au tactile, sous la limite de 180 s. |
| `npm run lint` | Code 0. |
| `npm run build`, `npm run typecheck` et `npm run validate:content` | Code 0 pour chaque commande. |

La relance Playwright utilise le Chromium déjà installé dans le cache utilisateur. La première tentative cherchait le navigateur dans le répertoire local du dépôt et échouait au lancement. Une exécution de `assets-chaine.test.ts` en parallèle avec le navigateur et les vérifications statiques a atteint les 30 s du test de damier. Le fichier a été relancé seul avec le délai existant.

Playwright rapporte 114 réussites en 9 min pour les deux specs. Les captures du menu, de l’apparition de la guide, de la vue de face au temple et de l’attaque à la griffe ont été comparées aux captures des rejeux du lot 31. ImageMagick relève zéro pixel différent sur ces quatre écrans en 1280×800 et en 390×844.

Le contrôle Git des chemins `assets/`, `public/assets/`, `assets-budget.json` et des captures de référence ne relève aucun changement. Les captures de vérification ont été produites dans un répertoire temporaire. Les exécutions locales ont porté uniquement sur les fichiers nommés.
