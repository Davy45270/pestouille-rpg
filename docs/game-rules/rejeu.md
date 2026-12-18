# Hasard, sauvegarde et rejeu

La graine textuelle initialise les 4 mots uint32 de xoshiro128**. Avec l'état `[1, 2, 3, 4]`, le premier mot est 11 520, soit 20 sur 0–99, et l'état devient `[7, 0, 1026, 12288]`. Le deuxième mot est 0 avec cet état. En `v1.0`, un dégât valide non immunisé utilise 2 tirages, le critique puis la variance de 95 à 105 %. En `slice-1.1`, un coup ordinaire utilise 0 tirage. Le recrutement et la fuite consomment chacun 1 tirage par tentative valide.

Le contrat sauvegarde la graine, l'état du hasard et la version des règles. Dans la projection publique de combat, l'état ci-dessus s'écrit `7,0,1026,12288`. Le champ `combat` de `CombatSnapshot` conserve l'inventaire, les propriétés spécifiques des unités et les autres données du réducteur. Les 4 mots, les actions en attente et les identifiants d'événements sont sérialisables en JSON. Les événements d'un combat sont identifiés par la combinaison rencontre, round et indice, par exemple `["clairiere",1,0]` puis `["clairiere",1,1]`.

L’adaptateur IndexedDB enregistre une chaîne complète sous la clé automatique
dans une transaction. En version 3, son enveloppe signe ensemble l’état,
schemaVersion 1, rulesetVersion et contentVersion avec SHA256 sur
le JSON canonique en UTF8. Par exemple, passer l’or de 0 à 25 après
l’écriture fait échouer la vérification de l’empreinte de 64 caractères.
L’annulation d’une écriture suivante conserve l’instantané précédent.

L’enveloppe de campagne version 1 est contrôlée avec l’empreinte historique
FNV sur 64 bits avant migration vers slice-1.1. Elle conserve par exemple
les 3 herbes et les 4 mots RNG d’un combat. La version 2 possède déjà la
version des règles et reprend l’état à l’identique après son contrôle FNV.
Une enveloppe version 4 est refusée et le message invite à mettre le jeu à
jour. Le rejeu conserve l’empreinte FNV de 16 caractères.

Le contrat public GameSave passe par saveSnapshot et loadSnapshot.
L’enveloppe actuelle est version 2 et le schéma d’état reste en version 1.
L’ancienne enveloppe sans version explicite est lue avec son empreinte FNV.
Un instantané à la position (1, 2) après 10 ticks préserve cette position,
ces 10 ticks, ses acteurs, ses objectifs et ses quantités. Un mot RNG
supérieur à 4 294 967 295 ou un temps de jeu de −1 tick est refusé.

Le journal facultatif n'enregistre que les commandes métier et l'empreinte initiale. Après 2 commandes, le journal contient 2 entrées et peut être rejoué après sérialisation. À départ, règles et commandes identiques, le rejeu produit les mêmes événements ordonnés et la même empreinte d'état. Un départ différent est refusé.

La simulation utilise le même réducteur et la même IA que la partie.
À la création d’une rencontre équilibrée, un tirage choisit un entier entre
les bornes d’offensive du profil. Avec les bornes −6 et 33 et le mot
11 520, le bonus vaut −6. Pour un ennemi à 22 d’attaque, on obtient 16
en Histoire et 19 en Tactique. Les bonus de PV sont déclarés par ennemi.
Les recrues conservent leurs statistiques d’espèce au niveau de rencontre.
Dans le slice, une clairière dont le profil donne +30 à une créature à 53 PV
la fait combattre à 83 PV.

Pour 1 000 essais, la somme des victoires, défaites, fuites et combats
inachevés vaut 1 000. Une unité rapide face à un ennemi à 1 PV peut donner
1 000 victoires dans une fixture de contrôle. La campagne impose des cibles
de 750 à 950 victoires en Histoire et de 500 à 800 en Tactique.

Voir [les vecteurs RNG](../../tests/unit/rng.test.ts), [les données de sauvegarde](../../tests/unit/save.test.ts), [le parcours rejoué](../../tests/unit/slice.test.ts) et [les simulations](../../tests/unit/simulation.test.ts).

## Mesure des rencontres

Le bot joue le parcours principal v1.0 depuis le village avec quatre héros. Il choisit Mage ou Guérisseur pour Lila, passe par les lieux de repos et utilise les compétences apprises et les objets de son sac. Les quêtes secondaires restent facultatives pour ces deux groupes de référence. Pour les trois combats obligatoires et le Roncier, le bot reprend les héros et l’inventaire au premier engagement. Pour les neuf combats de quête et la mare, il reprend le même groupe à l’entrée de la clairière, après le tutoriel et avant les récompenses facultatives. Cela permet de comparer les détours dans les mêmes conditions.

La [vérification de G4](../../tests/ci/rencontres.test.ts) joue 1 000 combats par rencontre et par groupe. Le simulateur associe le numéro d’essai à la graine `v1.0:rencontre:difficulté:métier`. La commande `npm run test:ci -- tests/ci/rencontres.test.ts --silent=false` affiche les victoires, défaites, fuites et combats inachevés.

| Rencontre | Histoire, Mage | Histoire, Guérisseur | Tactique, Mage | Tactique, Guérisseur |
| --- | ---: | ---: | ---: | ---: |
| Orée | 88,5 % | 85,8 % | 67,8 % | 67,5 % |
| Clairière | 89,0 % | 88,0 % | 64,9 % | 65,0 % |
| Source | 88,5 % | 87,5 % | 66,2 % | 65,1 % |
| `blocs_racines` | 94,4 % | 94,4 % | 72,5 % | 70,9 % |
| `camp_braises` | 83,7 % | 81,1 % | 67,5 % | 67,5 % |
| `clairiere_phalenes` | 81,6 % | 79,1 % | 68,7 % | 70,6 % |
| `lanternes_ombres` | 89,8 % | 91,7 % | 66,9 % | 68,7 % |
| `moussin_givre` | 87,2 % | 89,5 % | 70,6 % | 68,1 % |
| `oree_sentier` | 87,7 % | 87,3 % | 75,0 % | 74,1 % |
| `potager_gouttes` | 84,3 % | 80,0 % | 66,9 % | 67,9 % |
| `relais_gardiens` | 87,3 % | 88,4 % | 64,9 % | 65,9 % |
| `source_rafales` | 85,1 % | 79,1 % | 68,5 % | 68,7 % |
| `veille_des_spores` | 90,1 % | 91,8 % | 70,6 % | 71,2 % |
| Roncier | 79,0 % | 93,4 % | 64,9 % | 60,3 % |

Les 56 cas respectent les plages de 75 à 95 % en Histoire et de 50 à 80 % en tactique. Les 56 000 essais se terminent en victoire ou en défaite. Les profils de la tranche verticale restent disponibles pour rejouer son journal historique.

En Histoire avec le groupe complet, la correction offensive du Roncier et de ses renforts va de −108 à −20. Après application du plancher à zéro, la magie du Roncier vaut zéro dans 83 cas sur 89 et varie de 1 à 6 dans les six autres. La formule de dégâts ajoute 20 à la magie, donc la frappe de ronces reste efficace même à zéro.

Avec les quêtes secondaires, [le test de durée](../../tests/unit/equilibrage-premiere-aventure.test.ts) mesure six tours et les trois phases du Roncier sur chacune des graines `graine-1`, `graine-3`, `alpha` et `beta-7`. Les douze autres rencontres durent de deux à quatre tours.

### Mesure antérieure sur groupes assemblés pour la simulation

Chaque cellule donne les victoires sur 1 000 essais. Les héros commencent
aux niveaux déclarés. La composition avec recrue remplace Borin par Moussin
dans le slice et par Gouttine dans le MVP. À l’orée, la simulation du slice
applique la règle de recrutement du tutoriel.

| Règles | Rencontre | Histoire, héros | Histoire, recrue | Tactique, héros | Tactique, recrue |
| --- | --- | ---: | ---: | ---: | ---: |
| slice-1.1 | Orée | 863 | 867 | 603 | 617 |
| slice-1.1 | Clairière | 875 | 869 | 689 | 687 |
| slice-1.1 | Source | 855 | 882 | 647 | 622 |
| slice-1.1 | Roncier | 901 | 846 | 712 | 623 |
| v1.0 | Orée | 928 | 788 | 676 | 608 |
| v1.0 | Clairière | 845 | 792 | 575 | 573 |
| v1.0 | Source | 843 | 858 | 635 | 633 |
| v1.0 | Roncier | 869 | 809 | 651 | 669 |
