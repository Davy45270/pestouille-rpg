# Décision de réutilisation : rendu, interface, sauvegarde et hors-ligne

## Besoin

Afficher le village, la forêt, le temple, les combats et les énigmes dans un navigateur (bureau et téléphone),
jouable au clavier et au doigt, hors ligne après un premier chargement, avec une sauvegarde locale.

## Candidats

| Candidat | Licence | Constat |
|---|---|---|
| Phaser 4.2.1 | MIT | déjà employé et épinglé dans Opencade ; atlas, animations, mise à l'échelle, rendu pixel |
| PixiJS | MIT | rendu seul : scènes, entrées et chargement à écrire |
| Canvas 2D à la main | — | aucune dépendance, mais atlas, animations et redimensionnement à réécrire |
| vite-plugin-pwa 2.0.0 (Workbox) | MIT | déjà employé dans echecs-kid et Opencade pour le précache hors ligne |
| IndexedDB natif | — | aucune dépendance ; `idb-keyval` (Apache-2.0) n'apporte que 30 lignes d'enrobage |

## Choix

Phaser pour la scène (même version qu'Opencade), boutons HTML natifs pour les commandes (clavier, tactile et
lecteur d'écran sans code dédié), vite-plugin-pwa pour le hors-ligne, IndexedDB natif enrobé dans `apps/web/store.ts`.
La sauvegarde elle-même (enveloppe versionnée et scellée) est dans le moteur (`packages/engine/src/save.ts`) et
testée en unitaire.

## Tests de qualification

- `tests/unit/web-assets.test.ts` : chaque texture employée est chargée, la vue ne dessine que des sprites.
- `tests/unit/atlas-generation.test.ts` : pixels des atlas livrés (alpha, cadres, durées, provenance).
- `tests/unit/options-web.test.ts`, `tests/unit/store-web.test.ts` : options et sauvegarde côté navigateur.
- `tests/e2e/parcours.spec.ts`, `tests/e2e/hors-ligne.spec.ts`, `tests/e2e/accessibilite.spec.ts` : parcours,
  hors-ligne et accessibilité dans un vrai navigateur.

## Habillage et cadrage

| Candidat | Licence | Constat |
|---|---|---|
| Caméra et redimensionnement Phaser, panneaux HTML/CSS avec les atlas livrés | MIT pour Phaser, `LicenseRef-David-Prive-Tous-Droits-Reserves` pour les découpes | Le fond et les sprites partagent la même projection. Les commandes conservent leurs libellés et le focus natif. |
| Interface peinte dans Phaser | MIT pour Phaser, `LicenseRef-David-Prive-Tous-Droits-Reserves` pour les découpes | Le focus, les cibles tactiles et les libellés nécessiteraient une interface HTML parallèle. |

La caméra Phaser suit le sprite du héros dans les limites du fond projeté. Le combat recadre ses deux camps
selon le format de la fenêtre. L'interface HTML réemploie les sprites découpés des atlas via `spriteImage`.

## Initiation et équipement

| Candidat | Licence | Constat |
|---|---|---|
| Boutons, liste et boîte de dialogue HTML native | Standard du navigateur | Réemploie le focus et les commandes de la manette. |
| Scène modale et widgets Phaser | MIT | Nécessite des commandes DOM en parallèle pour l’accessibilité. |

Choix du HTML natif. La boîte modale isole le bouton de l’introduction. Les gestes du tutoriel et l’équipement utilisent la sauvegarde et les fiches existantes.

## Distribution de Phaser dans le build

| Candidat | Licence | Constat |
|---|---|---|
| ESM standard du paquet Phaser | MIT | Vite minifie ce fichier, qui contient encore le code de la distribution générale. |
| ESM minifié fourni par le même paquet | MIT | L’essai économise 2 237 octets de scripts. |
| Distribution minifiée sans moteur Matter | MIT | Le paquet épinglé fournit une distribution Arcade avec la scène, la caméra, les entrées et les textures qu’utilise le jeu. |

Le build utilise la distribution Arcade minifiée et conserve la correction CSP du runtime Webpack. Le serveur de développement utilise l’ESM standard pour faciliter le débogage.

## Contexte graphique émulé

Phaser WebGL (MIT) reste le choix sur les pilotes accélérés. Le Canvas de Phaser (MIT) évite de saturer la file des commandes avec un contexte WebGL émulé et emploie les mêmes sprites et animations. Sur le Canvas, l’échantillonnage reste au plus proche et Phaser laisse les coordonnées de destination fractionnaires. L’arrondi additionnel du Canvas décalait les contours des sprites et des fonds par rapport à WebGL.
