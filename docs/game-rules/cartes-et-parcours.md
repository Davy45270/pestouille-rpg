# Cartes et parcours du MVP

## Plans d’origine et monde jouable

Les 16 plans d’origine sont conservés octet pour octet dans [content/maps](../../content/maps). Le schéma d’origine borne les dimensions et impose des tuiles de 16 pixels. Les plans fournis ont 32 colonnes et 24 lignes, soit 512 × 384 pixels. Le validateur reconnaît `#` comme mur et `.` comme sol. La bordure et chaque point de départ, sortie ou entité sont contrôlés. Le point de départ est (16, 12) sur chacun des plans.

Le jeu charge 3 plans sur 16. Le Village des Lucioles et la Forêt des Murmures utilisent leurs plans de surface. Le sanctuaire utilise le plan de donjon de la forêt. Les coordonnées des 17 lieux et leurs objectifs sont déclarés dans [mvp-locations.json](../../content/world/mvp-locations.json). La place correspond au checkpoint en (15, 12), à 1 case du spawn du plan. Le départ logique demeure cette place. Les 13 autres plans servent de données de référence, y compris le donjon du village.

[world_graph.json](../../content/world/world_graph.json) fournit les liaisons et checkpoints originaux. [first_flame.json](../../content/world/first_flame.json) ajoute les deux portes d’énigme et les données utilisées pour le contrôle structurel. Le passage forêt → sanctuaire demande `party_four`, acquis après avoir réuni Pestouille et ses 3 compagnons. Le bloc en (2, 2) rejoint la dalle en (3, 3) après 5 mouvements. Appuyer sur les interrupteurs d’indices 0 et 3 allume les 4 lanternes et ouvre l’accès à la clé. Le coffre ajoute 1 clé de racine et marque sa salle comme terminée. Revenir dans la salle après sauvegarde laisse le total à 1. L’antichambre exige cette clé. Si le groupe passe par la place puis le camp et perd tous ses PV avant l’antichambre, il reprend au camp avec ses PV et PM restaurés.

Un déplacement logique suit une liaison du graphe et rejoue son trajet sur la grille. Entre régions, le moteur rejoint une sortie vers la carte cible avec les drapeaux courants, puis repart du spawn de cette carte vers le lieu d’arrivée. La sortie vers les Grottes de Cristal figure dans le plan de la forêt et demande `flame_1`. Le graphe jouable s’arrête au sanctuaire. La victoire rend la première flamme et annonce les 6 autres. Le slice attribue l’objet, tandis que la recette classique conserve ses 250 XP, 100 pièces et 3 herbes. Les deux posent le drapeau `flame_1`.

## Solveur, ordre et rejeu

Sur la grille et dans le graphe, le solveur explore en largeur. La grille visite les voisins dans l’ordre haut, gauche, droite, bas. Le graphe trie les lieux par identifiant. Pour aller de (16, 12) à (19, 10) dans le plan ouvert, le plus court chemin contient 5 mouvements. Rejouer chacun d’eux avec `moveOnMap` retrouve (19, 10). Si le budget expire après 1 case examinée, la recherche peut rendre `unknown`. Elle rend `unsolvable` quand elle a épuisé les possibilités sans atteindre le but. Le contrôle structurel historique `solve` vérifie aussi les sources de drapeaux déclarées. Le bot, lui, utilise les drapeaux détenus dans l’état et résout chaque trajet jusqu’au prochain lieu. Il exécute les combats et les énigmes avec `step`, puis les tests rejouent les commandes depuis la place.

Les déplacements, déclencheurs et recherches consomment 0 tirage de RNG. Le premier combat pour la graine `graine-1` utilise `graine-1#1`. Deux rejeux qui partent de la même sauvegarde et lisent les mêmes commandes produisent la même empreinte et les mêmes événements, dans le même ordre.

L’aperçu ASCII est régénéré par `mapPreview`. Par exemple, (16, 12) porte `S` et (15, 12) porte `C`. Les tests comparent les 16 sorties avec les empreintes des fichiers texte d’origine, légende et dernier saut de ligne inclus.

## Déclencheurs de quêtes et choix de départ

Les 13 quêtes secondaires réutilisent le réducteur de quêtes. Une quête dont les dépendances sont terminées devient disponible puis active. Son déclencheur fait progresser l’objectif. La commande `claim_quest` encaisse la récompense en phase `READY`. La visite de l’orée, par exemple, suffit à un objectif d’exploration de quantité 1. La clairière exige une victoire, le recrutement exige le Moussin dans le bestiaire et la salle des blocs exige une résolution. Le retour à la place après la première flamme déclenche le dernier dialogue de quête. La progression persiste dans le registre de la sauvegarde.

Le dispensaire et le camp hébergent chacun une cueillette d’1 herbe pour leur quête respective. `collect_quest_item` passe un stock de 3 à 4 et l’objectif de 0 à 1. À 99 herbes, la cueillette échoue en conservant le stock et la progression. Une seconde cueillette réussie au même emplacement est impossible. Valider la quête du dispensaire crédite 20 XP et 15 pièces une fois.

Lila peut choisir Mage ou Guérisseur à l’auberge avant de repartir avec le groupe. En l’absence de choix, elle part comme Mage. Au niveau 4, sa base de 40 PV et la croissance de Guérisseur de 4 lui donnent un maximum de 40 + 4 × 3 = 52 PV. Son métier reste dans la sauvegarde et détermine ses compétences en combat.
