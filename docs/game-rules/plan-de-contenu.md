# Plan de contenu de la première aventure

Ce plan dit quoi écrire pour que la première aventure dure **entre 60 et 70 minutes** au rythme d'un joueur humain. On
reste dans les trois zones du MVP : le village des Lucioles, la forêt des Murmures et le sanctuaire des racines. Le plan
garde les quinze quêtes, les douze ennemis, les six espèces recrutables et le Roncier. Il n'ajoute aucune zone.

La durée se mesure comme dans [rythme-joueur](rythme-joueur.md) : le bot joue tout le parcours, et chaque action reçoit le
temps que le modèle lui donne. L'oracle de durée vit dans
[rythme-joueur.test.ts](../../tests/unit/rythme-joueur.test.ts), avec une fourchette de 60 à 90 min. Ce plan vise 64 min,
ce qui laisse une marge de 4 min sous le plancher. Les gardes contre le remplissage vivent dans
[preuves-contenu-riche.test.ts](../../tests/unit/preuves-contenu-riche.test.ts).

## 1. Point de départ

Mesure faite sur la branche de départ, graine `graine-1` : **12,5 min** (747,3 s). Le détail par poste :

| Poste | Minutes | Compteurs |
|---|---:|---|
| Lecture | 4,3 | 195 lignes, 914 mots, dont 472 de narration de combat |
| Combat | 3,7 | 17 tours, 43 commandes, 42 sous-menus, 43 cibles |
| Trajets | 2,0 | 46 trajets |
| Marche | 0,8 | 484 cases |
| Menus | 1,6 | 25 actions, 13 ouvertures du menu Quêtes |

Trois constats guident le plan :

- **Les quêtes secondaires n'ont aucun contenu à elles.** Les quatorze se valident sur des événements de la quête
  principale : un lieu atteint, un combat déjà gagné, une énigme déjà résolue. Le joueur les réclame sans rien faire de
  plus.
- **Le texte est presque absent.** Les compagnons tiennent en une ligne chacun, et les micro-quêtes de la spec n'existent
  pas.
- **Les trajets pèsent déjà 22,5 % du temps.** Avant chaque combat, le bot retourne se reposer au dispensaire du
  village, même depuis la forêt.

## 2. Règles du plan

- **Chaque ajout s'ancre dans la spec.** Chaque section cite le passage de la spec ou de la planche qui le justifie.
  Les sources sont les documents de `specs/pestouille-rpg-sources/rpg-v1.3/` et les planches de David.
- **Le ton est celui d'un livre pour enfants.** Phrases courtes, humour gentil, jamais de violence décrite. Les
  ennemis sont « calmés » ou « mis hors de combat », jamais tués. Une ligne compte environ 18 mots, et jamais plus de 30.
- **Aucun nom ni aucune référence commerciale.** Les noms des personnages nouveaux sont des noms de plantes ou de
  gourmandises, sans écho à une série existante.
- **La profondeur vient du contenu.** Pas de trajet rallongé, pas de combat contre une copie d'un groupe déjà vu, pas
  de réplique creuse. Chaque échange a une intention, écrite dans la colonne du même nom.
- **Les choix de dialogue ne changent pas la suite.** Chaque branche a sa propre réplique, mais les deux mènent au même
  état. Le rejeu reste déterministe, et le bot prend la première branche. Le budget ne compte donc qu'une branche.
- **Chaque dialogue a sa version anglaise**, avec le même nombre de lignes. La spec l'exige : « dialogue avec
  identifiants et variantes de localisation » (04_narration, Règles de narration). Le budget ne compte que le français,
  la langue jouée par le bot.

## 3. La distribution

La spec nomme six personnages : « Pestouille (dragon), Lila (mage), Borin (gardien), Nox (éclaireur), princesse
Églantine (PNJ), Seigneur des Brumes (antagoniste). Écriture et visuels originaux. » (04_narration, Personnages).

Le plan ajoute **quatre habitants du village**. Ils ont chacun un lieu de la cartographie de la spec : « Village :
place, maison, dispensaire, forge, auberge, sortie forêt. » Ils ont aussi chacun une figure sur la planche Éléments 03,
au panneau « PNJ (exemples) ». On découpe ces figures, on ne les dessine pas.

| Identifiant | Nom | Lieu | Rôle | Figure de la planche |
|---|---|---|---|---|
| `aubepin` | Aubépin | `village.place` | Le doyen. Il fait le tutoriel et donne sa bénédiction. | Le vieux sage à barbe blanche, aussi présent dans le panneau de dialogue de la maquette 01. |
| `brioche` | Brioche | `village.inn` | L'aubergiste, chez qui Lila s'entraîne. | Le cuisinier à toque. |
| `sauge` | Sauge | `village.clinic` | L'herboriste du dispensaire. | La femme au tablier. |
| `mirabelle` | Mirabelle | `village.place` | La petite guetteuse qui compte les lucioles. | La fillette rousse. |

Le panneau de dialogue affiche le nom **et la fonction** de chaque habitant : « Aubépin, le doyen », « Brioche,
l'aubergiste », « Sauge, l'herboriste », « Mirabelle, la guetteuse ». Dans le style de la planche, la femme au tablier
et la fillette se ressemblent ; le texte les distingue.

Églantine ne vient pas au village : elle est « retenue loin du village », selon l'appel actuel. Elle parle donc par les
lucioles, puis par la flamme, et sa figure ne paraît dans aucun lieu. Le Seigneur des Brumes ne prononce qu'une réplique, au réveil du Roncier. Les arbres de la
forêt et les gravures du temple parlent en **narration**, sans nom de personnage.

## 4. Le contrat de données

Codex écrira les données et le moteur à partir de ce contrat. Les oracles le lisent tel quel.

1. **La distribution** vit dans `content/dialogues/personnages.json` :
   `{ "aubepin": { "nom": "Aubépin", "lieu": "village.place", "role": "doyen du village" }, … }`. Ce fichier ne porte que
   les habitants nouveaux. Les héros viennent de la scène. Églantine et le Seigneur des Brumes viennent de la spec.
2. **Une réplique** est une ligne du dictionnaire `content/dialogues/first_flame.json` qui commence par « Nom : ». Ce nom
   doit appartenir à la distribution. Une ligne sans ce préfixe est de la narration. Les versions `fr` et `en` d'une
   même entrée ont le même nombre de lignes.
3. **Les événements de quête** s'ajoutent aux nœuds de `content/scenes/first_flame.json`, dans un tableau
   `questEvents` :

   ```json
   "forest.entry": { "name": "Orée", "event": { … },
     "questEvents": [
       { "id": "oree_traces", "questId": "quest_oree", "dialogueId": "oree_traces", "event": { "kind": "talk", "speaker": "Nox", "lines": [] } },
       { "id": "oree_sentier", "questId": "quest_oree", "event": { "kind": "battle", "encounter": "oree_sentier" } },
       { "id": "oree_apres", "questId": "quest_oree", "dialogueId": "oree_apres", "event": { "kind": "talk", "speaker": "Nox", "lines": [] } }
     ] }
   ```

   Quand le joueur entre sur le nœud et que la quête est active, le moteur joue le premier événement pas encore joué.
   Un événement joué est conservé dans l'état et la sauvegarde, comme `cleared`, et ne se rejoue jamais. Les choix
   (`choices`) se rangent par identifiant d'événement, et non plus par nœud : aujourd'hui, `dialogueChoices` n'admet
   qu'un choix par nœud. Un `dialogueId` se résout comme ceux des nœuds.
4. **Les rencontres nouvelles** sont des fichiers `content/encounters/<id>.json`, au schéma des trois existants, avec
   `regionId` égal à `foret_murmures`. Elles n'ont pas de renforts : le groupe est celui du fichier.
5. **L'énigme `fresque`** reprend la mécanique des interrupteurs, avec trois lanternes et sa propre disposition. Elle
   s'écrit `{ "kind": "puzzle", "puzzle": "switches", "layout": "fresque", … }`. Aucune mécanique nouvelle.
   - Elle est **obligatoire** : elle se trouve sur le chemin de la clé. La salle de la clé demande `blocks_solved`,
     `switches_solved` et `fresque_solved` (E388 : « trois énigmes, clé »).
   - Son état de départ demande **deux ou trois appuis**, jamais un seul. Toutes éteintes, l'appui du milieu suffisait.
     La difficulté vise le CE2 : ce n'est pas un casse-tête.
   - La fresque montre un **indice visuel** : le motif des lanternes à obtenir.
6. **Les objectifs nouveaux** s'ajoutent aux quêtes de `content/v1.0/quests/` et à `content/world/mvp-locations.json`,
   avec leur `questId` : `talk` vise un identifiant de la distribution, `defeat` une rencontre, `solve` une énigme.
7. **Le bot** (`tests/unit/slice-bot.ts`) joue les événements de quête et prend la première branche de chaque choix.
   Il se repose au **point de reprise le plus proche** (campement pour la forêt, antichambre pour le temple), et seulement
   si un héros est sous la moitié de ses PV. Aujourd'hui il revient au dispensaire avant chaque combat : c'est un trajet
   rallongé, et le plan le retire.
8. **L'équilibrage** reste à Codex, par le simulateur existant. Chaque rencontre nouvelle doit durer de deux à quatre
   tours sans défaite du bot, et le Roncier six à huit tours, pour que les trois phases se voient. Aujourd'hui, le
   Roncier tombe en quatre tours.

## 5. Le budget de temps

Le calcul suit le tableau du modèle, sans constante nouvelle. Il ne prend que trois taux, mesurés sur le parcours
actuel :

| Taux | Valeur | Mesure |
|---|---:|---|
| `mots_par_commande` | 11 | 472 mots de narration de combat pour 43 commandes |
| `cases_par_trajet` | 10.5 | 484 cases pour 46 trajets |
| `clics_par_commande` | 2 | un sous-menu et une cible par commande : 42 et 43 pour 43 commandes |

Les formules, en secondes. La *décision* vaut 2,65 s et le *clic* 1,3 s, comme dans le modèle.

- **Lecture** : (mots + commandes × `mots_par_commande`) ÷ `lecture_mots_par_minute` × 60.
- **Combat** : commandes × (décision + `clics_par_commande` × clic).
- **Menus** : décisions × décision + réclamations × clic + ouvertures × (décision + clic).
- **Trajets et marche** : trajets × (décision + (`cases_par_trajet` − 1) × `pas_ms` ÷ 1000).

La colonne *Mots* compte les mots lus sur le chemin du bot, donc une seule branche par choix. La ligne *Système* compte
les lignes que le moteur écrit déjà : noms de lieux, repos, réclamations, niveaux et objets. Les minutes sont arrondies
au centième. Le test `[plan]` de `preuves-contenu-riche` recalcule chaque ligne et le total depuis ce tableau et les
constantes du modèle.

| Ligne | Mots | Commandes | Trajets | Décisions | Réclamations | Ouvertures | Lecture | Combat | Menus | Trajets et marche | Total |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Système : noms de lieux, repos, réclamations, niveaux, objets | 650 | 0 | 0 | 0 | 0 | 0 | 3,04 | 0,00 | 0,00 | 0,00 | 3,04 |
| Principale 1 : prologue et tutoriel du village | 460 | 0 | 1 | 1 | 0 | 0 | 2,15 | 0,00 | 0,04 | 0,06 | 2,25 |
| Principale 2 : micro-quête de Lila (auberge) | 300 | 0 | 2 | 2 | 0 | 0 | 1,40 | 0,00 | 0,09 | 0,12 | 1,61 |
| Principale 3 : micro-quête de Borin (forge) | 300 | 0 | 2 | 1 | 0 | 0 | 1,40 | 0,00 | 0,04 | 0,12 | 1,57 |
| Principale 4 : micro-quête de Nox (maison) | 300 | 0 | 2 | 1 | 0 | 0 | 1,40 | 0,00 | 0,04 | 0,12 | 1,57 |
| Principale 5 : forêt, les trois rencontres | 450 | 36 | 16 | 0 | 0 | 0 | 3,95 | 3,15 | 0,00 | 0,97 | 8,08 |
| Principale 6 : sanctuaire, blocs, interrupteurs, clé | 420 | 0 | 8 | 7 | 0 | 0 | 1,96 | 0,00 | 0,31 | 0,49 | 2,76 |
| Principale 7 : le Roncier | 460 | 28 | 2 | 0 | 0 | 0 | 3,59 | 2,45 | 0,00 | 0,12 | 6,16 |
| Principale 8 : retour au village et première flamme | 300 | 0 | 9 | 0 | 0 | 0 | 1,40 | 0,00 | 0,00 | 0,55 | 1,95 |
| `quest_vigie` La vigie des Lucioles | 260 | 0 | 0 | 1 | 1 | 1 | 1,21 | 0,00 | 0,13 | 0,00 | 1,35 |
| `quest_reunion` Rassembler les compagnons | 280 | 0 | 1 | 1 | 1 | 1 | 1,31 | 0,00 | 0,13 | 0,06 | 1,50 |
| `quest_provisions` Le panier du dispensaire | 260 | 0 | 4 | 2 | 1 | 1 | 1,21 | 0,00 | 0,18 | 0,24 | 1,63 |
| `quest_oree` Le chemin de l'orée | 200 | 10 | 2 | 0 | 1 | 1 | 1,45 | 0,88 | 0,09 | 0,12 | 2,53 |
| `quest_camp` Un feu au campement | 380 | 10 | 2 | 1 | 1 | 1 | 2,29 | 0,88 | 0,13 | 0,12 | 3,42 |
| `quest_clairiere` Les chuchotements de la clairière | 340 | 10 | 3 | 1 | 1 | 1 | 2,10 | 0,88 | 0,13 | 0,18 | 3,29 |
| `quest_moussin` Les pas du Moussin | 220 | 10 | 4 | 1 | 1 | 1 | 1,54 | 0,88 | 0,13 | 0,24 | 2,79 |
| `quest_potager` Les herbes du camp | 200 | 10 | 3 | 1 | 1 | 1 | 1,45 | 0,88 | 0,13 | 0,18 | 2,64 |
| `quest_source` Les remous de la source | 240 | 12 | 4 | 1 | 1 | 1 | 1,74 | 1,05 | 0,13 | 0,24 | 3,16 |
| `quest_sanctuaire` Le seuil du sanctuaire | 340 | 0 | 2 | 5 | 1 | 1 | 1,59 | 0,00 | 0,31 | 0,12 | 2,02 |
| `quest_blocs` La dalle sous les racines | 200 | 12 | 3 | 0 | 1 | 1 | 1,55 | 1,05 | 0,09 | 0,18 | 2,87 |
| `quest_lanternes` La ronde des lanternes | 200 | 10 | 3 | 0 | 1 | 1 | 1,45 | 0,88 | 0,09 | 0,18 | 2,59 |
| `quest_relais` La réserve du sanctuaire | 220 | 10 | 3 | 2 | 1 | 1 | 1,54 | 0,88 | 0,18 | 0,18 | 2,78 |
| `quest_retour` Des nouvelles pour Églantine | 450 | 0 | 4 | 1 | 1 | 1 | 2,10 | 0,00 | 0,13 | 0,24 | 2,48 |
| **Total** | 7430 | 158 | 80 | 29 | 14 | 14 | 42,84 | 13,82 | 2,51 | 4,86 | 64,04 |

**Total visé : 64,0 min**, réparti ainsi :

| Poste | Minutes | Part |
|---|---:|---:|
| Lecture des dialogues et du système | 34,7 | 54 % |
| Combat, saisie et narration | 21,9 | 34 % |
| Menus | 2,5 | 4 % |
| Trajets et marche | 4,9 | 8 % |

Les postes du modèle, dans l'ordre du JSON de mesure : lecture 42,8 min (narration de combat comprise), combat 13,8,
menus 2,5, trajets 3,5 et marche 1,3.

**À écrire.** 413 lignes de dialogue en français, soit 7 380 mots, toutes branches comprises. Le bot en lit 380 lignes
et 6 780 mots. Il faut autant de lignes en anglais. Ces dialogues remplacent aussi les lignes actuelles : les 7 du dictionnaire et 6
lignes d'événements de la scène, soit environ 130 mots, déjà comptés au point de départ.

**Rencontres.** Il y a 9 rencontres nouvelles. Avec les 3 de la forêt et le Roncier, on arrive à 13 combats. Le
parcours compte 158 commandes, contre 43 aujourd'hui.

**Marge.** Le total peut perdre 4 min avant le plancher de 60, et en gagner 6 avant le plafond du plan, qui est de
70 min. Si l'équilibrage raccourcit les combats, le poste combat baisse. On compense alors par des combats mieux
calibrés, jamais par des trajets.

## 6. La quête principale : la première flamme

Les étapes de la quête restent celles de la tranche : `meet_lila`, `meet_borin`, `meet_nox`, `recruit_mossling`,
`solve_blocks`, `solve_switches`, `find_root_key`, `defeat_roncier` et `claim_first_flame`. Le plan les habille.

### Principale 1 — Prologue et tutoriel du village

**Étapes.**

1. Arriver sur la place ; les lucioles portent l'appel d'Églantine.
2. Aubépin, le doyen, enseigne à marcher, parler, ouvrir la carte, l'inventaire et le journal des quêtes.
3. Premier choix de dialogue : par où commencer.
4. Départ vers les compagnons.

**Ancrage dans la spec.**

- vertical_slice, Parcours 1 : « Village : tutoriel mouvement, dialogue, carte, inventaire et quête principale. »
- Planche Éléments 03, panneau « Princesse Églantine » : « Pestouille ! Les Sept Flammes sont la clé pour libérer notre royaume. Je compte sur toi et tes amis ! »
- Maquette 01 : le panneau de dialogue du village montre un vieux sage à barbe blanche ; planche Éléments 03, panneau « PNJ (exemples) ».

**Minutes visées : 2,25** — lecture 2,15, combat 0,00, menus 0,04, trajets et marche 0,06.

| Dialogue | Lieu | Personnages | Lignes | Mots | Intention |
|---|---|---|---:|---:|---|
| `appel_eglantine` | `village.place` | Églantine (par les lucioles), Pestouille | 8 | 150 | Poser l'enjeu : le Seigneur des Brumes a dispersé les Sept Flammes, Églantine est retenue loin du village, la première flamme dort au sanctuaire de la forêt. Reprend la réplique de la planche. |
| `doyen_tutoriel` | `village.place` | Aubépin, Pestouille | 9 | 150 | Tutoriel dans l'histoire, une consigne par ligne : marcher, parler, ouvrir la carte, ouvrir l'inventaire, lire le journal des quêtes. |
| `doyen_choix` | `village.place` | Aubépin, Pestouille | 3 × 2 | 55 × 2 | Premier choix de dialogue : commencer par l'auberge ou par la forge. Les deux branches mènent aux trois compagnons ; seule la réplique change. |
| `prologue_depart` | `village.place` | Pestouille, Aubépin | 6 | 105 | Donner un caractère à Pestouille : sa flamme est encore petite, mais elle réchauffe. Il promet de ne laisser personne derrière. |

### Principale 2 — Micro-quête de Lila (auberge)

**Étapes.**

1. Entrer à l'auberge ; Brioche accueille.
2. Lila rate un sort ; Pestouille l'encourage.
3. Choix de la voie de Lila : mage ou guérisseur (action `choose_starting_job` existante).
4. Lila rejoint le groupe (étape `meet_lila`).

**Ancrage dans la spec.**

- vertical_slice, Parcours 2 : « Recruter Lila (soins), Borin (défense) et Nox (éclaireur) via trois dialogues et micro-quêtes. »
- vertical_slice, Composition de groupe : « Métiers de départ : gardien, mage, guérisseur, éclaireur. »

**Minutes visées : 1,61** — lecture 1,40, combat 0,00, menus 0,09, trajets et marche 0,12.

| Dialogue | Lieu | Personnages | Lignes | Mots | Intention |
|---|---|---|---:|---:|---|
| `auberge_brioche` | `village.inn` | Brioche, Pestouille | 5 | 85 | Présenter l'auberge et son patron ; Lila s'entraîne dans l'arrière-salle depuis que les brumes sont arrivées. |
| `lila_rencontre` | `village.inn` | Lila, Pestouille | 6 | 110 | Lila rate un sort qui finit en bulles. Elle doute d'elle ; Pestouille lui dit que les soins comptent autant que le feu. |
| `lila_voie` | `village.inn` | Lila | 3 × 2 | 55 × 2 | Habiller le choix du métier de départ (mage ou guérisseur, action existante) : chaque branche dit ce que Lila veut protéger. |
| `lila_essai` | `village.inn` | Lila, Brioche, Pestouille | 6 | 137 | Lila exerce son sort de soin sur la main de Brioche, qui lui apprend à demander où ça fait mal. |
| `alliage_lila` | `village.inn` | Lila, Brioche | 3 | 50 | Lila rejoint le groupe ; Brioche lui glisse un petit pain pour la route. Remplace la ligne actuelle. |

### Principale 3 — Micro-quête de Borin (forge)

**Étapes.**

1. Entrer à la forge froide.
2. Choix : souffler doucement ou très fort pour rallumer le feu.
3. Le bouclier est réparé.
4. Borin rejoint le groupe (étape `meet_borin`).

**Ancrage dans la spec.**

- vertical_slice, Parcours 2 (cité plus haut) : « … Borin (défense) … via trois dialogues et micro-quêtes. »
- 04_narration, Personnages : « Pestouille (dragon) » ; planche 01, ligne d'animation « Souffle de feu ».

**Minutes visées : 1,57** — lecture 1,40, combat 0,00, menus 0,04, trajets et marche 0,12.

| Dialogue | Lieu | Personnages | Lignes | Mots | Intention |
|---|---|---|---:|---:|---|
| `forge_froide` | `village.forge` | Borin, Pestouille | 6 | 110 | La forge est froide depuis l'arrivée des brumes ; Borin ne peut pas redresser son bouclier cabossé. |
| `borin_souffle` | `village.forge` | Pestouille, Borin | 3 × 2 | 55 × 2 | Micro-quête : Pestouille rallume la forge. Souffler doucement donne une belle flamme ; souffler très fort couvre Borin de suie, et tout le monde rit. |
| `borin_bouclier` | `village.forge` | Borin | 5 | 85 | Le bouclier est réparé ; Borin promet de se tenir devant ses amis. Présente son rôle de défense. |
| `borin_essai` | `village.forge` | Borin, Pestouille | 6 | 144 | Borin montre comment abriter un compagnon derrière son bouclier et comment lui signaler qu'il peut ressortir. |
| `alliage_borin` | `village.forge` | Borin | 3 | 50 | Borin rejoint le groupe. Remplace la ligne actuelle. |

### Principale 4 — Micro-quête de Nox (maison)

**Étapes.**

1. Entrer chez Nox ; la carte des sentiers a disparu.
2. Choix : où chercher.
3. Nox montre la carte des lieux de la forêt.
4. Nox rejoint le groupe (étape `meet_nox`) ; le groupe est au complet.

**Ancrage dans la spec.**

- vertical_slice, Parcours 2 : « … Nox (éclaireur) via trois dialogues et micro-quêtes. »
- vertical_slice, Cartographie : « Forêt : entrée, clairière, source, camp, temple. »

**Minutes visées : 1,57** — lecture 1,40, combat 0,00, menus 0,04, trajets et marche 0,12.

| Dialogue | Lieu | Personnages | Lignes | Mots | Intention |
|---|---|---|---:|---:|---|
| `nox_carte` | `village.home` | Nox, Pestouille | 6 | 110 | Nox ne retrouve plus sa carte des sentiers dans sa maison en désordre ; sans elle, pas question de partir. |
| `nox_indice` | `village.home` | Pestouille, Nox | 3 × 2 | 55 × 2 | Micro-quête : chercher la carte. Sous le lit ou dans le chapeau : les deux branches la retrouvent, l'une avec une chaussette en prime. |
| `nox_sentiers` | `village.home` | Nox | 5 | 85 | Nox montre la carte : l'orée, la clairière, la source, le campement et la porte du temple. Tutoriel de la carte du monde. |
| `nox_reperes` | `village.home` | Nox, Pestouille | 6 | 141 | Nox montre comment retrouver sa position avec deux repères quand la brume cache la suite du chemin. |
| `alliage_nox` | `village.home` | Nox | 3 | 50 | Nox rejoint le groupe, qui est au complet. Remplace la ligne actuelle. |

### Principale 5 — La forêt et ses trois rencontres

**Étapes.**

1. Entrer dans la forêt des Murmures (objectif `reach_forest`).
2. Orée : première rencontre et apaisement garanti du Moussin (étape `recruit_mossling`).
3. Premier niveau et première compétence de métier.
4. Clairière : deuxième rencontre.
5. Source : troisième rencontre ; le chemin du temple apparaît.

**Ancrage dans la spec.**

- vertical_slice, Parcours 3 : « Forêt : trois rencontres, premier niveau, première compétence métier et recrutement d'un Mossling garanti par tutoriel. »
- 01_specifications, Créatures : « Rencontre → affaiblissement ou interaction pacifique → tentative d'apprivoisement → ajout au bestiaire et à la réserve. »

**Minutes visées : 8,08** — lecture 3,95, combat 3,15, menus 0,00, trajets et marche 0,97.

| Dialogue | Lieu | Personnages | Lignes | Mots | Intention |
|---|---|---|---:|---:|---|
| `foret_murmures` | `forest.entry` | narration (les arbres) | 5 | 80 | Entrer dans la forêt des Murmures : les arbres chuchotent, les brumes rampent entre les racines. |
| `oree_moussin` | `forest.entry` | Nox, Lila | 5 | 85 | Tutoriel d'apaisement : un Moussin hésite. Lila explique qu'il faut l'affaiblir doucement, puis l'apaiser. Remplace la ligne actuelle. |
| `premier_niveau` | `forest.entry` | Lila, Borin | 4 | 70 | Après le premier combat : premier niveau et première compétence de métier, expliqués par ceux qui les gagnent. |
| `clairiere_entree` | `forest.glade` | Nox, Pestouille | 4 | 70 | Une Gouttine et un Soufflin jouent trop brutalement dans la clairière ; il faut les calmer. |
| `source_entree` | `forest.spring` | Lila, Borin | 4 | 70 | La source est trouble ; un Moussin et une Gouttine la gardent sans savoir pourquoi. |
| `source_apres` | `forest.spring` | Nox, Pestouille | 4 | 75 | L'eau s'éclaircit et montre le chemin du campement et de la porte du temple. |

| Rencontre | Lieu | Statut | Groupe (créature niveau) |
|---|---|---|---|
| `forest_intro` | `forest.entry` | existante | Moussin 3, Flammèche 3, renforts Garde-bosquet 3, Noctillon 3 |
| `forest_glade` | `forest.glade` | existante | Gouttine 3, Soufflin 4, renforts Cristalin 3, Dracibraise 3 |
| `forest_spring` | `forest.spring` | existante | Moussin 4, Gouttine 4, renforts Aile d'orage 3, Phalène lunaire 3 |

### Principale 6 — Le sanctuaire des racines

**Étapes.**

1. Porte du temple : elle ne s'ouvre qu'à quatre.
2. Grand hall : lire puis résoudre la fresque avant de passer dans la salle des blocs.
3. Salle des blocs (étape `solve_blocks`).
4. Salle des interrupteurs (étape `solve_switches`).
5. Salle de la clé (étape `find_root_key`).
6. Antichambre : point de reprise.

**Ancrage dans la spec.**

- vertical_slice, Parcours 4 : « Temple : pousser un bloc, activer deux interrupteurs, récupérer une clé et déverrouiller l'antichambre. »
- tests.md, T11 : « temple avant groupe complet => porte verrouillée. »
- Planche Éléments 03, panneau « Temple des Racines » : la porte à l'arbre lumineux.

**Minutes visées : 2,76** — lecture 1,96, combat 0,00, menus 0,31, trajets et marche 0,49.

| Dialogue | Lieu | Personnages | Lignes | Mots | Intention |
|---|---|---|---:|---:|---|
| `porte_sanctuaire` | `forest.temple_gate` | narration, Pestouille, Nox | 5 | 85 | La porte de racines ne s'ouvre qu'à quatre amis réunis ; elle reconnaît le groupe. Remplace la ligne actuelle. |
| `hall_racines` | `temple.hall` | narration, Lila | 4 | 70 | Le grand hall : des racines géantes et l'arbre lumineux gravé sur la porte du fond. |
| `sanctuaire_gravure` | `temple.hall` | Lila, Borin, Pestouille | 6 | 141 | Le groupe comprend pourquoi les bâtisseurs ont gravé leur histoire au-dessus d'un passage gardé par les racines. |
| `fresque_recit` | `temple.hall` | narration, Lila | 8 | 160 | La fresque du hall raconte l'histoire du sanctuaire des racines ; trois lanternes gravées sont éteintes. |
| `fresque_resolue` | `temple.hall` | narration, Nox | 6 | 129 | Première énigme résolue : la fresque s'illumine et révèle le chemin des salles. |
| `blocs_consigne` | `temple.blocks` | Borin, narration | 5 | 80 | Consigne de l'énigme des blocs (remplace la ligne actuelle) et réplique de réussite : Borin pousse, le passage s'ouvre. |
| `interrupteurs_consigne` | `temple.switches` | Lila, narration | 5 | 85 | Consigne des quatre lanternes qui basculent leurs voisines, puis réplique de réussite. |
| `cle_racine` | `temple.key` | Nox, narration | 3 | 50 | Le coffre de la clé de racine : Nox l'ouvre, la clé est tiède comme une graine au soleil. |
| `antichambre_lumiere` | `temple.antechamber` | narration | 3 | 50 | La source de lumière soigne et sauvegarde ; derrière la porte, quelque chose de gros respire. |

### Principale 7 — Le Roncier

**Étapes.**

1. Antichambre : le groupe prépare le combat.
2. Arène : réveil du Roncier.
3. Phases A, B et C, chacune annoncée.
4. Victoire (étape `defeat_roncier`), le Roncier redevient buisson.
5. La première flamme parle (étape `claim_first_flame`).

**Ancrage dans la spec.**

- vertical_slice, Roncier : « Phase A au-dessus de 65% : frappe de ronces ; phase B 31–65% : invocation d'un rejeton et résistance physique ; phase C 0–30% : attaque de zone télégraphiée et vulnérabilité au feu. »
- 04_narration, Personnages : « Seigneur des Brumes (antagoniste) ».

**Minutes visées : 6,16** — lecture 3,59, combat 2,45, menus 0,00, trajets et marche 0,12.

| Dialogue | Lieu | Personnages | Lignes | Mots | Intention |
|---|---|---|---:|---:|---|
| `roncier_gardien` | `temple.antechamber` | Nox, Lila, Borin, Pestouille | 6 | 136 | Avant le combat, les héros découvrent dans la pierre le rôle du gardien et décident de libérer ses racines. |
| `roncier_strategie` | `temple.antechamber` | Nox, Lila, Borin, Pestouille | 4 | 80 | Préparer le combat : se défendre quand le Roncier prend son souffle, garder le feu pour la fin. |
| `roncier_reveil` | `temple.boss` | narration, Seigneur des Brumes, Pestouille | 7 | 133 | Le Roncier se dresse ; la voix des brumes ricane une seule fois ; Pestouille répond. Remplace la ligne actuelle. |
| `roncier_phases` | `temple.boss` | narration | 4 | 70 | Deux lignes au passage en phase B (rejeton, écorce dure aux coups), deux en phase C (attaque de zone annoncée, faiblesse au feu). |
| `roncier_apaise` | `temple.boss` | narration, Lila | 5 | 90 | Vaincu, le Roncier rétrécit en petit buisson fleuri ; les ronces lâchent la flamme. |
| `premiere_flamme` | `temple.boss` | Églantine (dans la flamme), Pestouille | 6 | 110 | La première flamme parle avec la voix d'Églantine : merci, et il en reste six. |
| `flamme_abri` | `temple.boss` | Pestouille, Lila, Nox, Borin | 6 | 140 | Après la voix d'Églantine, les amis préparent le retour en protégeant la flamme dans leurs mains à tour de rôle. |

| Rencontre | Lieu | Statut | Groupe (créature niveau) |
|---|---|---|---|
| `roncier` | `temple.boss` | existante | Roncier 8, renforts Follet des rivières 3, Prismite 3, rejetons invoqués |

### Principale 8 — Retour au village

**Étapes.**

1. Retraverser la forêt apaisée.
2. Rapporter la flamme sur la place.
3. Épilogue et sauvegarde.

**Ancrage dans la spec.**

- vertical_slice, Parcours 5 : « Boss Roncier : trois phases ; victoire, première flamme, retour au village et sauvegarde. »
- 04_narration, Trame : « Sept flammes à restaurer. »

**Minutes visées : 1,95** — lecture 1,40, combat 0,00, menus 0,00, trajets et marche 0,55.

| Dialogue | Lieu | Personnages | Lignes | Mots | Intention |
|---|---|---|---:|---:|---|
| `retour_foret` | `forest.entry` | narration (les arbres) | 4 | 70 | Sur le chemin du retour, les arbres ne chuchotent plus de peur : ils remercient. |
| `retour_eglantine` | `village.place` | Églantine (par les lucioles), Pestouille | 6 | 110 | Rapporter la flamme sur la place ; Églantine parle par les lucioles. Remplace la ligne actuelle. |
| `flamme_lanterne` | `village.place` | Aubépin, Pestouille, Borin, Lila | 6 | 139 | Au retour, le village installe la première flamme à l'abri du vent dans la lanterne de la marche. |
| `epilogue_flammes` | `village.place` | narration | 4 | 70 | Épilogue : la première flamme brûle sur la place ; il en reste six à rallumer. Sauvegarde. |
| `doyen_benediction` | `village.place` | Aubépin | 3 | 50 | Le doyen félicite le groupe et l'envoie se reposer. |

## 7. Les quatorze quêtes secondaires

Chaque quête secondaire garde son identifiant, son titre et ses prérequis. Elle gagne **au moins un dialogue à elle**,
et presque toujours une rencontre ou une énigme à elle. Les objectifs existants restent en place. Les objectifs
nouveaux pointent sur ce contenu propre.

### `quest_vigie` — La vigie des Lucioles

**Étapes.**

1. Parler à Églantine (objectif existant).
2. Parler à Mirabelle, la petite guetteuse (objectif nouveau `talk mirabelle`).
3. Choix : promesse ou garde du village.

**Ancrage dans la spec.**

- Titre de la quête : « La vigie des Lucioles » ; 04_narration, Trame : « Prologue Village des Lucioles ».
- Planche Éléments 03, panneau « PNJ (exemples) » : une fillette rousse au tablier.

**Minutes visées : 1,35** — lecture 1,21, combat 0,00, menus 0,13, trajets et marche 0,00.

| Dialogue | Lieu | Personnages | Lignes | Mots | Intention |
|---|---|---|---:|---:|---|
| `vigie_mirabelle` | `village.place` | Mirabelle, Pestouille | 7 | 120 | Mirabelle compte les lucioles chaque soir ; il y en a moins depuis les brumes. Elle a vu une lueur au-dessus de la forêt. |
| `vigie_choix` | `village.place` | Pestouille, Mirabelle | 3 × 2 | 55 × 2 | Choix : promettre de revenir, ou lui confier la garde du village. Chaque branche donne une réplique différente de Mirabelle. |
| `vigie_signal` | `village.place` | Mirabelle | 5 | 85 | Le signal convenu : quand les lucioles reviendront, c'est que la flamme est rallumée. |

### `quest_reunion` — Rassembler les compagnons

**Étapes.**

1. Parler à Lila, Borin et Nox (objectifs existants).
2. Le conseil de la place, une fois les trois réunis (événement de quête nouveau).
3. Choix de la devise du groupe.

**Ancrage dans la spec.**

- 01_specifications, Groupe : « 4 actifs maximum dont Pestouille obligatoire ».
- vertical_slice, Composition de groupe : « Quatre emplacements actifs. Pestouille obligatoire. »

**Minutes visées : 1,50** — lecture 1,31, combat 0,00, menus 0,13, trajets et marche 0,06.

| Dialogue | Lieu | Personnages | Lignes | Mots | Intention |
|---|---|---|---:|---:|---|
| `reunion_conseil` | `village.place` | Pestouille, Lila, Borin, Nox, Aubépin | 10 | 170 | Le conseil de la place : chacun dit ce qu'il sait faire ; on comprend pourquoi il faut être quatre. |
| `reunion_devise` | `village.place` | Aubépin, Pestouille | 3 × 2 | 55 × 2 | Choix de la devise du groupe, parmi deux ; Aubépin la répète avec fierté. |
| `reunion_depart` | `village.place` | Borin, Nox | 3 | 55 | Départ vers la porte de la forêt ; Borin et Nox se chamaillent gentiment. |

### `quest_provisions` — Le panier du dispensaire

**Étapes.**

1. Parler à Sauge (objectif nouveau `talk sauge`).
2. Ramasser l'herbe soignante (objectif existant).
3. Choix du porteur du panier.

**Ancrage dans la spec.**

- vertical_slice, Cartographie : « Village : place, maison, dispensaire, forge, auberge, sortie forêt. »
- vertical_slice, Parcours 1 : « … carte, inventaire et quête principale. »

**Minutes visées : 1,63** — lecture 1,21, combat 0,00, menus 0,18, trajets et marche 0,24.

| Dialogue | Lieu | Personnages | Lignes | Mots | Intention |
|---|---|---|---:|---:|---|
| `sauge_panier` | `village.clinic` | Sauge, Pestouille | 8 | 140 | Sauge prépare un panier d'herbes soignantes et explique à quoi elles servent : tutoriel de l'objet en combat. |
| `sauge_porteur` | `village.clinic` | Sauge, Pestouille | 3 × 2 | 55 × 2 | Choix : porter le panier soi-même, ou le confier à Borin. Sauge répond différemment. |
| `sauge_conseil` | `village.clinic` | Sauge | 4 | 65 | Conseil de prudence : se reposer au dispensaire, au campement et à l'antichambre. |

### `quest_oree` — Le chemin de l'orée

**Étapes.**

1. Entrer dans la forêt (objectif existant).
2. Lire les traces avec Nox.
3. Vaincre `oree_sentier` (objectif nouveau).

**Ancrage dans la spec.**

- 04_narration, Personnages : « Nox (éclaireur) ».
- 01_specifications, Exploration : « interactions contextuelles, obstacles selon capacités, coffres persistants, ennemis visibles ».

**Minutes visées : 2,53** — lecture 1,45, combat 0,88, menus 0,09, trajets et marche 0,12.

| Dialogue | Lieu | Personnages | Lignes | Mots | Intention |
|---|---|---|---:|---:|---|
| `oree_traces` | `forest.entry` | Nox, Pestouille | 6 | 110 | Nox apprend à lire les traces ; un Garde-bosquet ensommeillé barre le sentier et un Soufflin le taquine. |
| `oree_apres` | `forest.entry` | Nox, Borin | 5 | 90 | Le sentier est libre ; Nox pose une marque sur sa carte pour les prochains voyageurs. |

| Rencontre | Lieu | Statut | Groupe (créature niveau) |
|---|---|---|---|
| `oree_sentier` | `forest.entry` | nouvelle | Garde-bosquet 4, Soufflin 4 |

### `quest_camp` — Un feu au campement

**Étapes.**

1. Atteindre le campement (objectif existant).
2. Allumer le feu (choix).
3. Vaincre `camp_braises` (objectif nouveau).
4. Écouter la légende du Roncier.

**Ancrage dans la spec.**

- Maquette 02, vignette du campement : les quatre héros autour d'un feu, sous les étoiles.
- 01_specifications, Groupe : « réserve de compagnons et créatures au camp ».

**Minutes visées : 3,42** — lecture 2,29, combat 0,88, menus 0,13, trajets et marche 0,12.

| Dialogue | Lieu | Personnages | Lignes | Mots | Intention |
|---|---|---|---:|---:|---|
| `camp_feu` | `forest.camp` | Pestouille, Lila | 4 | 70 | Allumer le feu de camp avec le souffle de Pestouille. |
| `camp_flambee` | `forest.camp` | Pestouille | 2 × 2 | 35 × 2 | Choix : une petite flamme ou une grande flambée. Dans les deux cas, la lueur attire deux créatures de feu ; seule la réplique change. |
| `camp_legende` | `forest.camp` | Nox, Lila, Borin | 10 | 205 | Autour du feu, Nox raconte la légende du Roncier : l'arbre gardien du sanctuaire, étouffé de ronces quand les brumes sont venues. |
| `camp_nuit` | `forest.camp` | Pestouille, Borin | 4 | 70 | Nuit au camp : la réserve de créatures se repose ; Pestouille veille. |

| Rencontre | Lieu | Statut | Groupe (créature niveau) |
|---|---|---|---|
| `camp_braises` | `forest.camp` | nouvelle | Dracibraise 5, Flammèche 4 |

### `quest_clairiere` — Les chuchotements de la clairière

**Étapes.**

1. Vaincre `forest_glade` (objectif existant, rencontre de la quête principale).
2. Écouter les murmures des arbres (choix).
3. Vaincre `clairiere_phalenes` (objectif nouveau).

**Ancrage dans la spec.**

- 04_narration, Trame : « chapitre 1 Forêt des Murmures … Sept flammes à restaurer. »
- 01_specifications, Pitch : « Pestouille, gentil dragon, rassemble les Sept Flammes et des alliés pour sauver la princesse Églantine du Seigneur des Brumes. »

**Minutes visées : 3,29** — lecture 2,10, combat 0,88, menus 0,13, trajets et marche 0,18.

| Dialogue | Lieu | Personnages | Lignes | Mots | Intention |
|---|---|---|---:|---:|---|
| `clairiere_murmures` | `forest.glade` | narration (les arbres) | 8 | 160 | Les arbres de la clairière murmurent la légende des Sept Flammes : une flamme par région, dispersées par le Seigneur des Brumes. |
| `clairiere_ecoute` | `forest.glade` | Pestouille | 2 × 2 | 40 × 2 | Choix : écouter jusqu'au bout ou répondre aux arbres. Les murmures troublent une Phalène lunaire et un Noctillon. |
| `clairiere_apres` | `forest.glade` | Lila, Nox | 7 | 140 | Lila apaise les papillons de nuit avec sa lumière ; les arbres indiquent où dort la première flamme. |

| Rencontre | Lieu | Statut | Groupe (créature niveau) |
|---|---|---|---|
| `clairiere_phalenes` | `forest.glade` | nouvelle | Phalène lunaire 5, Noctillon 5 |

### `quest_moussin` — Les pas du Moussin

**Étapes.**

1. Apaiser le Moussin (objectif existant).
2. Suivre ses pas jusqu'à la source.
3. Vaincre `moussin_givre` (objectif nouveau).
4. Choix : groupe ou réserve.

**Ancrage dans la spec.**

- 01_specifications, Créatures : « … ajout au bestiaire et à la réserve. »
- 01_specifications, Groupe : « réserve de compagnons et créatures au camp ; échange hors combat ».

**Minutes visées : 2,79** — lecture 1,54, combat 0,88, menus 0,13, trajets et marche 0,24.

| Dialogue | Lieu | Personnages | Lignes | Mots | Intention |
|---|---|---|---:|---:|---|
| `moussin_pas` | `forest.spring` | narration, Nox | 6 | 100 | Le Moussin apaisé conduit le groupe à son lit de mousse près de la source, gelé par deux créatures de glace. |
| `moussin_lit` | `forest.spring` | Lila, narration | 4 | 70 | La mousse dégèle ; le Moussin s'y roule de bonheur. |
| `moussin_reserve` | `forest.spring` | Pestouille, Nox | 3 × 2 | 50 × 2 | Choix : garder le Moussin dans le groupe ou le confier à la réserve du campement. |

| Rencontre | Lieu | Statut | Groupe (créature niveau) |
|---|---|---|---|
| `moussin_givre` | `forest.spring` | nouvelle | Cristalin 5, Prismite 5 |

### `quest_potager` — Les herbes du camp

**Étapes.**

1. Vaincre `potager_gouttes` (objectif nouveau).
2. Ramasser l'herbe soignante (objectif existant).

**Ancrage dans la spec.**

- Titre de la quête : « Les herbes du camp ».
- 01_specifications, Boucle de jeu : « … combattre → obtenir XP, or, butin et affinité … ».

**Minutes visées : 2,64** — lecture 1,45, combat 0,88, menus 0,13, trajets et marche 0,18.

| Dialogue | Lieu | Personnages | Lignes | Mots | Intention |
|---|---|---|---:|---:|---|
| `potager_inonde` | `forest.camp` | Lila, Borin | 5 | 85 | Le carré d'herbes du campement est inondé par une Gouttine et un Follet des rivières qui jouent à la cascade. |
| `potager_recolte` | `forest.camp` | Lila | 4 | 70 | Récolter l'herbe soignante une fois l'eau partie. |
| `potager_recette` | `forest.camp` | Lila, Pestouille | 3 | 45 | Lila se rappelle la recette de Sauge et la partage. |

| Rencontre | Lieu | Statut | Groupe (créature niveau) |
|---|---|---|---|
| `potager_gouttes` | `forest.camp` | nouvelle | Gouttine 5, Follet des rivières 5 |

### `quest_source` — Les remous de la source

**Étapes.**

1. Vaincre `forest_spring` (objectif existant, rencontre de la quête principale).
2. Vaincre `source_rafales` (objectif nouveau).
3. Voir le reflet d'Églantine.

**Ancrage dans la spec.**

- Titre de la quête : « Les remous de la source ».
- 04_narration, Personnages : « princesse Églantine (PNJ) ».

**Minutes visées : 3,16** — lecture 1,74, combat 1,05, menus 0,13, trajets et marche 0,24.

| Dialogue | Lieu | Personnages | Lignes | Mots | Intention |
|---|---|---|---:|---:|---|
| `source_remous` | `forest.spring` | narration, Nox | 6 | 100 | Une petite tempête tourne au-dessus de la source : trois créatures d'air et d'eau. |
| `source_calme` | `forest.spring` | Borin, Lila | 5 | 90 | Le vent tombe, l'eau redevient lisse comme un miroir. |
| `source_reflet` | `forest.spring` | narration, Pestouille | 3 | 50 | Dans le reflet, une lueur rose : Églantine attend, loin, et sourit. |

| Rencontre | Lieu | Statut | Groupe (créature niveau) |
|---|---|---|---|
| `source_rafales` | `forest.spring` | nouvelle | Aile d'orage 6, Soufflin 5, Follet des rivières 5 |

### `quest_sanctuaire` — Le seuil du sanctuaire

**Étapes.**

1. Entrer dans le grand hall (objectif existant).
2. Résoudre la fresque de la quête principale (compte aussi pour l'objectif `solve fresque`).
3. Déchiffrer l'écriture au bas du mur.

**Ancrage dans la spec.**

- backlog de la tranche, VS11 : « Temple | trois énigmes, clé ».
- 04_narration, Répartition : « MVP : village, forêt, sanctuaire racines … ».

**Minutes visées : 2,02** — lecture 1,59, combat 0,00, menus 0,31, trajets et marche 0,12.

| Dialogue | Lieu | Personnages | Lignes | Mots | Intention |
|---|---|---|---:|---:|---|
| `hall_ecriture` | `temple.hall` | Borin, Pestouille | 4 | 75 | Borin déchiffre une écriture de racines : « Quatre cœurs ouvrent, un seul feu réveille. » |

### `quest_blocs` — La dalle sous les racines

**Étapes.**

1. Résoudre les blocs (objectif existant).
2. Vaincre `blocs_racines` (objectif nouveau).

**Ancrage dans la spec.**

- vertical_slice, Parcours 4 : « pousser un bloc »
- Titre de la quête : « La dalle sous les racines ».

**Minutes visées : 2,87** — lecture 1,55, combat 1,05, menus 0,09, trajets et marche 0,18.

| Dialogue | Lieu | Personnages | Lignes | Mots | Intention |
|---|---|---|---:|---:|---|
| `dalle_reveil` | `temple.blocks` | narration, Borin | 5 | 90 | Sous la dalle poussée, des racines s'éveillent et trois gardiens grognons sortent. |
| `dalle_apres` | `temple.blocks` | Nox, Lila | 6 | 110 | Les gardiens se rendorment ; un passage de racines s'ouvre vers les lanternes. |

| Rencontre | Lieu | Statut | Groupe (créature niveau) |
|---|---|---|---|
| `blocs_racines` | `temple.blocks` | nouvelle | Garde-bosquet 6, Moussin 6, Phalène lunaire 6 |

### `quest_lanternes` — La ronde des lanternes

**Étapes.**

1. Résoudre les interrupteurs (objectif existant).
2. Vaincre `lanternes_ombres` (objectif nouveau).

**Ancrage dans la spec.**

- vertical_slice, Parcours 4 : « activer deux interrupteurs »
- Titre de la quête : « La ronde des lanternes ».

**Minutes visées : 2,59** — lecture 1,45, combat 0,88, menus 0,09, trajets et marche 0,18.

| Dialogue | Lieu | Personnages | Lignes | Mots | Intention |
|---|---|---|---:|---:|---|
| `lanternes_coin_sombre` | `temple.switches` | narration, Lila | 5 | 90 | Les lanternes allumées chassent les ombres ; deux créatures se cachent dans le dernier coin sombre. |
| `lanternes_ronde` | `temple.switches` | narration, Pestouille | 6 | 110 | Les lanternes tournent en ronde et montrent la salle de la clé. |

| Rencontre | Lieu | Statut | Groupe (créature niveau) |
|---|---|---|---|
| `lanternes_ombres` | `temple.switches` | nouvelle | Noctillon 6, Cristalin 6 |

### `quest_relais` — La réserve du sanctuaire

**Étapes.**

1. Vaincre `relais_gardiens` (objectif nouveau).
2. Ramasser deux herbes (objectif existant).

**Ancrage dans la spec.**

- vertical_slice, Cartographie : « Checkpoints : place, camp, antichambre. »
- Titre de la quête : « La réserve du sanctuaire ».

**Minutes visées : 2,78** — lecture 1,54, combat 0,88, menus 0,18, trajets et marche 0,18.

| Dialogue | Lieu | Personnages | Lignes | Mots | Intention |
|---|---|---|---:|---:|---|
| `relais_querelle` | `temple.antechamber` | narration, Borin | 6 | 105 | Une Dracibraise et une Prismite se disputent la réserve d'herbes : le chaud contre le froid. |
| `relais_reserve` | `temple.antechamber` | Lila, Nox | 6 | 115 | La réserve est sauve : deux herbes pour le combat qui vient. |

| Rencontre | Lieu | Statut | Groupe (créature niveau) |
|---|---|---|---|
| `relais_gardiens` | `temple.antechamber` | nouvelle | Dracibraise 6, Prismite 6 |

### `quest_retour` — Des nouvelles pour Églantine

**Étapes.**

1. Parler à Églantine (objectif existant).
2. La fête : Mirabelle, Brioche, Sauge, Aubépin (événements de quête).
3. Choix du vœu.

**Ancrage dans la spec.**

- vertical_slice, Parcours 5 : « … victoire, première flamme, retour au village et sauvegarde. »
- 04_narration, Trame : « Sept flammes à restaurer. »

**Minutes visées : 2,48** — lecture 2,10, combat 0,00, menus 0,13, trajets et marche 0,24.

| Dialogue | Lieu | Personnages | Lignes | Mots | Intention |
|---|---|---|---:|---:|---|
| `fete_lucioles` | `village.place` | Mirabelle, Pestouille | 5 | 90 | Les lucioles reviennent : Mirabelle tient sa promesse et les compte à voix haute. |
| `fete_brioche` | `village.inn` | Brioche, Borin | 5 | 90 | Brioche a cuit un gâteau en forme de flamme ; Borin en reprend deux fois. |
| `fete_sauge` | `village.clinic` | Sauge, Lila | 4 | 70 | Sauge remercie Lila et lui offre un sachet de graines pour la suite. |
| `fete_doyen` | `village.place` | Aubépin, Nox | 6 | 110 | Le doyen parle des six flammes qui restent, sans ouvrir de nouvelle région. |
| `fete_voeu` | `village.place` | Pestouille, Églantine (par les lucioles) | 5 × 2 | 90 × 2 | Choix : le vœu de Pestouille à la flamme. Églantine répond à chaque vœu. |

## 8. Les rencontres

| Rencontre | Lieu | Quête | Groupe (créature niveau) |
|---|---|---|---|
| `forest_intro` | `forest.entry` | principale | Moussin 3, Flammèche 3, renforts Garde-bosquet 3, Noctillon 3 |
| `forest_glade` | `forest.glade` | principale | Gouttine 3, Soufflin 4, renforts Cristalin 3, Dracibraise 3 |
| `forest_spring` | `forest.spring` | principale | Moussin 4, Gouttine 4, renforts Aile d'orage 3, Phalène lunaire 3 |
| `oree_sentier` | `forest.entry` | `quest_oree` | Garde-bosquet 4, Soufflin 4 |
| `camp_braises` | `forest.camp` | `quest_camp` | Dracibraise 5, Flammèche 4 |
| `clairiere_phalenes` | `forest.glade` | `quest_clairiere` | Phalène lunaire 5, Noctillon 5 |
| `moussin_givre` | `forest.spring` | `quest_moussin` | Cristalin 5, Prismite 5 |
| `potager_gouttes` | `forest.camp` | `quest_potager` | Gouttine 5, Follet des rivières 5 |
| `source_rafales` | `forest.spring` | `quest_source` | Aile d'orage 6, Soufflin 5, Follet des rivières 5 |
| `blocs_racines` | `temple.blocks` | `quest_blocs` | Garde-bosquet 6, Moussin 6, Phalène lunaire 6 |
| `lanternes_ombres` | `temple.switches` | `quest_lanternes` | Noctillon 6, Cristalin 6 |
| `relais_gardiens` | `temple.antechamber` | `quest_relais` | Dracibraise 6, Prismite 6 |
| `roncier` | `temple.boss` | principale | Roncier 8, renforts Follet des rivières 3, Prismite 3, rejetons invoqués |

Les 13 groupes sont tous différents : aucun n'a le même multiensemble d'ennemis qu'un autre. Les douze ennemis du MVP
apparaissent chacun dans deux ou trois groupes. Les six espèces recrutables apparaissent dans les rencontres nouvelles :
Cristalin, Gouttine, Flammèche, Soufflin, Moussin et Noctillon. Le joueur peut ainsi les apaiser hors de la quête
principale, comme le veut la spec : « Rencontre → affaiblissement ou interaction pacifique → tentative
d'apprivoisement » (01_specifications, Créatures).

**Complément de lecture des nouvelles scènes.** Les sept dialogues ajoutés aux tables du parcours principal
représentent 978 mots, soit 4,57 min au rythme du § 5. Le budget de référence de 64,04 min atteint 68,61 min avec
ces répliques. Le transfert de la fresque de la quête secondaire vers la quête principale ne compte qu'une fois.

## 9. Les oracles et leurs seuils

Tous ces oracles sont dans `tests/unit/preuves-contenu-riche.test.ts`. Le modèle de rythme et le parcours du bot sont
partagés avec `rythme-joueur` par `tests/unit/rythme-modele.ts`.

| Oracle | État aujourd'hui | Seuil et justification |
|---|---|---|
| Trajets et marche ≤ 20 % du total | à coder (22,5 %) | Marcher n'apporte aucun contenu. Le plan vise 8 %. On laisse 12 points de marge, car le village est en étoile : la place dessert chaque maison, et un aller-retour par compagnon est légitime. Au-delà de 20 %, un cinquième de la partie se passe à marcher, ce qui est du remplissage. |
| Combat (saisie et narration) ≤ 40 % du total | à coder (47,7 %) | La boucle de la spec met le combat au milieu d'autres étapes : « Explorer → dialoguer → accepter une quête → combattre → … ». Le plan vise 34 %. À 40 %, le combat dépasse déjà la lecture du jeu entier, sauf si l'on gonfle les combats, ce que le garde interdit. |
| Au plus 25 % de rencontres qui répètent un groupe déjà vu | vert (0 sur 4) | Même multiensemble d'ennemis qu'une rencontre précédente. Une reprise après défaite (même lieu, même groupe, sans autre combat entre les deux) compte pour une seule rencontre. Le plan vise 0 sur 13. Un quart autorise trois revanches voulues sur treize combats, mais pas une série de copies. |
| Aucune ligne de dialogue dupliquée mot pour mot | vert | Une réplique répétée est du remplissage par définition. Le garde lit toutes les lignes françaises du dictionnaire et les lignes des événements de la scène. Les messages du moteur (repos, niveau, quête accomplie) n'en font pas partie. |
| Chaque quête secondaire a un dialogue propre, ou une rencontre ou une énigme propre, et le bot le joue | à coder (0 sur 14) | « Propre » veut dire qu'aucun autre événement de la scène ne le référence. Le garde vérifie aussi que le parcours du bot affiche la première ligne du dialogue, ou combat le groupe de la rencontre. |
| Cohérence : personnages, ennemis, lieux référencés existent | vert | Chaque `dialogueId` existe en `fr` et en `en`. Chaque « Nom : » appartient à la distribution. Chaque rencontre et chaque objectif visent un ennemi, un objet, une énigme, un personnage ou un lieu qui existe. |
| Aucun ennemi hors des douze du MVP | vert | La liste est celle de `content/v1.0/creatures`, la copie de la spec. Le Roncier est le seul boss. Le garde lit le contenu et les ennemis rencontrés par le bot. |
| Aucune zone hors des trois du MVP | vert | Les nœuds, régions, cartes et lieux des objectifs restent dans le village, la forêt et le sanctuaire : « MVP : village, forêt, sanctuaire racines » (04_narration). |
| `[plan]` Le budget de ce plan se recalcule depuis le modèle et tombe entre 60 et 70 min | vert | Il rend le plan reproductible : changer une constante du modèle, ou une ligne du tableau, change le total vérifié. |

Chaque garde verte a sa **contre-épreuve** : le même contrôle, appliqué à une copie altérée en mémoire, doit trouver
l'erreur. Chaque oracle « à coder » a sa **contre-épreuve inverse** : le contrôle, appliqué à un exemple conforme
construit en mémoire, passe. On sait ainsi qu'il peut virer au vert.

## 10. Le contrat du moteur, dans le même lot

- **`boss_phase` porte `actorId`**, égal à l'identifiant du boss. Aujourd'hui l'événement ne porte que `targetId`.
  Pourtant, la narration (`apps/web/narrate.ts`) lit d'abord `actorId`. La spec veut des « Événements sérialisables et
  ordonnés » (02_architecture, Flux). Un événement doit nommer qui agit. Oracle : `[E123 à coder]`.
- **Le recrutement émet `recruited`.** La spec ne nomme aucun événement : `DomainEvent` a un `type` libre (`contracts/types.ts`).
  Elle nomme en revanche deux gestes, l'action `recruit` du contrat et l'action « Apaiser » de la tranche. Le plan
  aligne le contrat ainsi : tout succès qui fait entrer une créature dans la réserve émet `recruited`
  (`actorId`, `targetId`), quelle que soit la commande. La commande `soothe` émet en plus `soothed` juste avant.
  `recruit` n'émet jamais `soothed`. La narration dira « X est apaisé. » pour `soothed` et « X rejoint la réserve. »
  pour `recruited`. Oracle : `[E178 à coder]`.

À mettre à jour en même temps, car ils figent l'événement actuel :
- `tests/unit/boss.test.ts` (égalité stricte sur `boss_phase`) ;
- `tests/unit/rulesets.test.ts` (`soothed` attendu après `recruit`) ;
- `tests/unit/recruit.test.ts` ;
- `tests/unit/narrate-web.test.ts` ;
- `tests/unit/combat-api.test.ts` (deux tests attendaient `soothed` après `recruit`) ;
- `tests/unit/scenarios-p0.test.ts` (scénario 22).

Les quêtes dont le plan change les étapes figent aussi des parcours : `tests/unit/mvp-world.test.ts` (lieu de fin de
`quest_moussin`, dialogues préalables de `quest_vigie` et de `quest_provisions`). Pour les retrouver tous :
`grep -rln "soothed\|questGoals\|claim_quest" tests/unit`.

## 11. Ce que la spec laisse à interpréter

- **« Forêt : trois rencontres. »** La quête principale garde exactement ses trois rencontres de forêt. Les rencontres
  nouvelles sont des événements de quêtes secondaires, que le joueur peut ne pas faire. La spec l'autorise : « Retours
  possibles pour quêtes secondaires » (04_narration, Progression).
- **« Temple : trois énigmes, clé »** (VS11). La tranche n'en décrit que deux (« pousser un bloc, activer deux
  interrupteurs »). La troisième est la `fresque`, sur la mécanique des interrupteurs. Elle appartient à la quête
  principale : la clé ne s'obtient qu'après les trois énigmes. Ses dialogues (`fresque_recit`, `fresque_resolue`)
  restent ceux de `quest_sanctuaire`.
- **Les habitants du village.** La spec ne nomme que six personnages. Les quatre habitants nouveaux s'appuient sur la
  cartographie (dispensaire, auberge) et sur les figures « PNJ (exemples) » de la planche. Sans eux, le tutoriel et le
  dispensaire n'ont personne pour parler.
- **Où est Églantine.** Le texte actuel la dit « retenue loin du village ». Elle ne parle donc que par les lucioles et
  par la flamme, et n'apparaît pas en personne.
- **La légende du Roncier**, arbre gardien étouffé de ronces quand les brumes sont venues. C'est une invention qui relie
  le « boss Roncier » au « sanctuaire racines ». Après la victoire, il redevient un buisson, ce qui va avec un ton pour
  enfants.
- **`recruited` et `soothed`.** La spec ne tranche pas. Le choix est expliqué à la section 10.
- **La vitesse de lecture.** Le modèle prend celle d'un adulte. Un enfant de CE2 lirait plus lentement, et la partie
  serait plus longue. Le plan ne s'appuie pas sur cette marge.
