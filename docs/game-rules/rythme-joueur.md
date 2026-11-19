# Rythme d'un joueur humain

La durée d'une partie est une **estimation par bot au rythme humain**. On ne chronomètre pas un joueur. Le bot des tests
joue le parcours complet : la quête principale et les quatorze quêtes secondaires, le même parcours que
[played-content](../../tests/unit/played-content.test.ts). Le vrai moteur rejoue chaque action. Chaque action reçoit
le temps qu'un joueur humain y passerait, selon le modèle ci-dessous. La somme donne la durée de la partie.

Le test [rythme-joueur](../../tests/unit/rythme-joueur.test.ts) lit les constantes dans le tableau de cette page. Cette page
est donc la seule source du modèle : changer une valeur ici change la mesure. Le test vérifie que la durée totale tombe
entre 60 et 90 minutes, la cible de la spécification pour la première aventure jouable. Il écrit aussi le détail de
chaque poste dans un JSON (`RYTHME_SORTIE`, par défaut `test-results/rythme-joueur.json`).

## Constantes

| Constante | Valeur | Unité | Source ou justification |
|---|---|---|---|
| `lecture_mots_par_minute` | 214 | mots/min | Lecture silencieuse d'un adulte en **français** : 214 mots/min, moyenne de 6 études et 215 participants. Source : M. Brysbaert, *How many words do we read per minute? A review and meta-analysis of reading rate*, Journal of Memory and Language 109 (2019) 104047, tableau 5, doi:10.1016/j.jml.2019.104047. La même méta-analyse donne 238 mots/min pour l'anglais non romanesque. |
| `preparation_mentale_s` | 1.35 | s | Opérateur M du *Keystroke-Level Model* : le temps de se décider avant une commande. Source : S. K. Card, T. P. Moran et A. Newell, *The keystroke-level model for user performance time with interactive systems*, Communications of the ACM 23(7), 1980, p. 396–410. |
| `pointer_s` | 1.1 | s | Opérateur P du même modèle : amener le pointeur sur un bouton. |
| `clic_s` | 0.2 | s | Deux opérateurs B du même modèle, enfoncer puis relâcher le bouton (2 × 0,1 s). |
| `pas_ms` | 105 | ms | Durée d'un pas sur la grille : `STEP_MS` dans `packages/renderer-phaser/src/layout.ts`. L'interface attend `STEP_MS` entre deux pas d'un trajet (`follow` dans `apps/web/main.ts`). Le test vérifie que cette valeur est celle du code. |

## Ce que chaque action coûte

Une **décision** vaut `preparation_mentale_s + pointer_s + clic_s`, soit 2,65 s. Un **clic** sans décision vaut
`pointer_s + clic_s`, soit 1,3 s. On place une préparation mentale devant chaque commande, et aucune devant le choix d'un
argument. C'est la règle 0 du *Keystroke-Level Model*.

- **Lecture.** Le test compte les mots de chaque ligne réellement affichée au journal. Ce sont les lignes du moteur
  (lieux, dialogues, coffres, quêtes, niveaux) et la narration des événements de combat (`apps/web/narrate.ts`). Le
  temps de lecture vaut `mots / lecture_mots_par_minute`.
- **Combat.** Le test compte chaque commande d'un tour, une par héros vivant. Une commande coûte une décision. On ajoute
  un clic pour le sous-menu d'une compétence ou d'un objet, et un clic pour la cible quand la commande en a une.
- **Trajets.** L'ordre « Aller vers » coûte une décision. La marche suit `gridRoute`, comme dans l'interface, et coûte
  `(pas − 1) × pas_ms`.
- **Menus.** La réclamation d'une quête ouvre le menu Quêtes (une décision) et le referme (un clic). Ces deux temps se
  comptent une fois par suite de réclamations, puis chaque « Réclamer » coûte un clic. Les autres boutons coûtent une
  décision chacun : ramasser, choisir un métier ou une réplique, pousser un bloc, allumer une lanterne.

## Limites

- Le *Keystroke-Level Model* décrit un utilisateur entraîné qui sait déjà quoi faire. Il ne compte ni l'hésitation, ni
  l'exploration libre, ni les menus ouverts par curiosité. Le bot suit aussi le chemin le plus court et ne se perd pas.
  L'estimation est donc plutôt basse pour un premier joueur.
- On prend la vitesse de lecture d'un adulte. Un enfant de CE2 lit plus lentement : environ 138 mots/min en anglais selon
  Taylor (1965), repris au tableau 4 de Brysbaert (2019). Le poste lecture serait alors plus long.
- Les animations de combat ne bloquent pas la saisie, et le journal affiche ses lignes d'un coup (option `messages` à 0
  par défaut). Le modèle ne compte donc aucune attente d'animation.
