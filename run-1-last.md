# Pestouille RPG — lot du pilotage au doigt

Travail sur `lot1-au-doigt` à partir de `fd6742f`, avec commits locaux. Aucun push.

## Fichiers

- `apps/web/gestes.ts` calcule la direction dominante, applique le seuil de 24 px et mémorise le franchissement du seuil jusqu’au lever.
- `apps/web/scene-gestes.ts` branche les événements de pointeur sur la scène, capture le doigt et gère le lever ainsi que l’annulation.
- `apps/web/pilotage.ts` choisit entre action contextuelle, trajet vers un lieu, sortie et case libre. Les cases libres passent par le solveur avec les repères et les sorties exclus du trajet.
- `apps/web/main.ts` exécute le premier pas dans le gestionnaire du toucher, cadence les suivants, remplace un trajet en cours sur une nouvelle visée et branche la poussée ainsi que le ciblage en combat. Il expose les coordonnées client et les trajets de consultation. Il demande le plein écran au premier lever tactile après le début de la partie.
- `apps/web/ui.ts` conserve les commandes contextuelles, déplace « Nouvelle partie » dans le menu et garde sa confirmation. Le groupe et le tutoriel se replient. Les cibles de combat à l’écran et au clavier utilisent la même sélection.
- `apps/web/style.css` place l’habillage par-dessus le canevas, gère les marges de sécurité et le défilement intérieur des fiches. Le journal reste à deux lignes visibles.
- `index.html` rassemble les commandes et le journal dans l’habillage inférieur et active la zone sûre sur les appareils à encoche.
- `packages/renderer-phaser/src/layout.ts` inverse la projection pour retrouver la grille et réserve les emplacements des combattants selon l’orientation.
- `packages/renderer-phaser/src/view.ts` projette les cases, teste les boîtes des sprites, dessine le repère de visée et agrandit la rangée de village. Il distingue le téléporteur des autres illustrations lorsqu’une sortie partage la case d’un lieu.
- `pwa-manifest.ts` privilégie le mode plein écran avec le mode autonome en repli.
- `docs/reuse-decisions/pilotage-tactile.md` consigne la réutilisation des Pointer Events, de Phaser et des solveurs.
- `tests/unit/gestes.test.ts` et `tests/unit/pilotage.test.ts` vérifient le seuil, les directions, les cases refusées et les trajets. Le second contient un parcours en largeur indépendant et un test de franchissement de porte.

## Mise en page

- **Portrait**. Les commandes de combat occupent trois colonnes sur deux rangées dans la zone du pouce. Les ennemis sont au-dessus de la rangée des héros. Le dialogue s’ancre en bas et les portraits restent à gauche du texte.
- **Paysage**. Les commandes occupent deux colonnes sur trois rangées à droite. Les combattants restent dans la partie gauche et le titre réduit la hauteur des portraits pour garder « Jouer » visible.
- **Bureau**. La disposition de combat suit le paysage avec une largeur plafonnée pour les commandes. Le groupe et le journal conservent une largeur compacte. Les dialogues, menus, fiches et modales s’adaptent à la hauteur disponible. Les flèches, les boutons natifs et la manette restent utilisables.

Une porte qui représente aussi un lieu se visite en touchant le centre de sa case. Un toucher du téléporteur dessiné ou un nouveau toucher une fois sur la case franchit la sortie si elle est ouverte. Le tutoriel se replie au premier déplacement et peut être rouvert.

## Vérification

- TypeScript et les deux linters ont été vérifiés avant chaque commit. Le build de production est vérifié sur la version finale.
- Les tests unitaires et d’acceptation restent à exécuter sur l’environnement de l’orchestrateur. Les dimensions et recouvrements aux sept formats, le délai mesuré dans les événements tactiles, le parcours complet et le comportement du plein écran natif restent à vérifier sur navigateur.
- Deux tests statiques existants décrivent l’ancienne interface. `tests/unit/habillage.test.ts` exige des rangées de page et des commandes de 44 px en combat alors que le canevas remplit désormais le viewport et que ces commandes font au moins 48 px. `tests/unit/preuves-socle.test.ts` exige un manifeste en mode autonome alors que ce lot demande le plein écran. Les tests existants ont été laissés tels quels.
