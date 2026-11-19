# Hasard, sauvegarde et rejeu

La graine textuelle initialise les 4 mots uint32 de xoshiro128**. Avec l'état `[1, 2, 3, 4]`, le premier mot est 11 520, soit 20 sur 0–99, et l'état devient `[7, 0, 1026, 12288]`. Le deuxième mot est 0 avec cet état. En `v1.0`, un dégât valide non immunisé utilise 2 tirages, le critique puis la variance de 95 à 105 %. En `slice-1.1`, un coup ordinaire utilise 0 tirage. Le recrutement et la fuite consomment chacun 1 tirage par tentative valide.

Le contrat sauvegarde la graine, l'état du hasard et la version des règles. Dans la projection publique de combat, l'état ci-dessus s'écrit `7,0,1026,12288`. Le champ `combat` de `CombatSnapshot` conserve l'inventaire, les propriétés spécifiques des unités et les autres données du réducteur. Les 4 mots, les actions en attente et les identifiants d'événements sont sérialisables en JSON. Les événements d'un combat sont identifiés par la combinaison rencontre, round et indice, par exemple `["clairiere",1,0]` puis `["clairiere",1,1]`.

La sauvegarde de campagne version 2 conserve le format logique du jeu et ajoute notamment la version des règles. L'enveloppe version 1 est vérifiée avant migration vers le slice, avec le même RNG et la même quantité pour chaque objet. Une enveloppe version 3 est refusée. La sauvegarde publique `GameSave` utilise `saveSnapshot` et `loadSnapshot`. Ces enveloppes utilisent l'empreinte locale FNV sur 64 bits du JSON canonique. Deux objets qui ne diffèrent que par l'ordre de leurs clés ont la même empreinte de 16 caractères hexadécimaux.

Le journal facultatif n'enregistre que les commandes métier et l'empreinte initiale. Après 2 commandes, le journal contient 2 entrées et peut être rejoué après sérialisation. À départ, règles et commandes identiques, le rejeu produit les mêmes événements ordonnés et la même empreinte d'état. Un départ différent est refusé.

La simulation utilise le même réducteur et le même choix d'ennemi, avec une politique de groupe injectée. Pour 1 000 essais, la somme des victoires, défaites, fuites et combats inachevés vaut 1 000. Dans l'exemple d'une unité rapide face à un ennemi à 1 PV, le résultat est 1 000 victoires. Le groupe de référence mesuré sur les trois rencontres de forêt et Roncier a remporté 1 000 essais sur 1 000 par rencontre, en Histoire et en Tactique.

Voir [les vecteurs RNG](../../tests/unit/rng.test.ts), [les données de sauvegarde](../../tests/unit/save.test.ts), [le parcours rejoué](../../tests/unit/slice.test.ts) et [les simulations](../../tests/unit/simulation.test.ts).
