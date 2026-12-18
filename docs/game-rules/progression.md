# Groupe, recrutement, progression et économie

## Groupe et recrutement

Pestouille occupe 1 des 4 places actives. Un compagnon ou une créature de la réserve peut échanger sa place avec un autre actif hors combat. Par exemple, Lila quitte les 4 actifs lorsque le Moussin entre et rejoint la réserve en échange.

Une tentative vise une créature vivante, recrutable et hors boss. Un scénario peut désactiver le recrutement ou exiger une maîtrise minimale. Avec une maîtrise de 2 et un seuil de 3, l'action est refusée avant le tirage. La réserve contient au plus 30 instances par défaut. Avec un plafond étendu à 31, une réserve de 30 accepte encore une recrue.

Les recrues occupent d’abord les places actives disponibles. Les captures déjà réussies pendant le combat comptent dans le calcul. Lorsque le groupe et la réserve sont pleins, même le recrutement du Moussin de quête est refusé. La quête reste active. Au camp, le joueur peut relâcher définitivement une créature de réserve après confirmation, puis revenir à l’orée.

- `slice-1.1` autorise l'action Apaiser jusqu'à 30 % des PV. Pour une créature de 100 PV maximum, 31 refuse et 30 autorise. La chance part de 35 %, prend le bonus d'affinité et plafonne à 90 %. Avec 20 points d'affinité, elle vaut 55 %. Le premier recrutement du tutoriel réussit même si la chance normale vaut 0 %.
- `v1.0` calcule `clamp(5, 85, base + floor((100 − %PV) / 5) + affinité + objet − pénalité)`. La pénalité vaut le nombre de niveaux de la cible au-dessus du recruteur. À 21 % des PV, avec une base de 33, une affinité de 11, un objet à 4 et un retard de 5 niveaux, la chance vaut `33 + 15 + 11 + 4 − 5 = 58 %`. L'objet est consommé dès la tentative valide, même si le résultat est 60.
- Une tentative valide consomme exactement 1 tirage dans les deux versions, tutoriel compris. Le succès retire la cible du combat et la réserve reçoit un nouvel identifiant. Si `mossling#1` est pris, le premier identifiant libre peut être `mossling#2`. Dans la campagne, la victoire valide l'entrée en réserve et au bestiaire.

## Niveaux, métiers et évolution

Le seuil d'XP cumulé par défaut est `10 × niveau × (niveau − 1)`, soit 0, 20, 60 et 120 XP aux niveaux 1 à 4. Une courbe peut être injectée. Le plafond général est 50. Une statistique vaut `base + croissance × (niveau − 1)`, bornée à 0–9 999 avec un minimum de 1 pour les PV. Une base de 50 PV et une croissance de 5 donnent 60 PV au niveau 3.

Les créatures utilisent la base de leur espèce et la même croissance que les rencontres. Chaque niveau ajoute la partie entière du dixième de chaque statistique de base. Le Moussin passe ainsi de 48 à 52 PV maximum du niveau 3 au niveau 4. Le calcul repart de la base au niveau courant, y compris à la reprise des anciens combats. Les PV et PM courants sont conservés dans la limite des maxima, sans soin gratuit.

Au sanctuaire, un compagnon peut changer de métier à partir du chapitre 2 si le métier est débloqué. Un passif maîtrisé reste acquis. Pestouille garde son archétype Dragon et une voie élémentaire peut débloquer des compétences. Exemple d'arbre valide. Une compétence de niveau 2 à 2 points laisse 2 points à un personnage qui en avait 4. Une compétence suivante à 3 points reste verrouillée tant que le solde ou son prérequis manque.

L'évolution est une demande explicite. Niveau, affinité, drapeaux de quête et objet sont vérifiés avant la consommation. L'instance garde son niveau et son identifiant. Ses statistiques sont recalculées et les PV/PM courants sont plafonnés aux nouveaux maxima. Une évolution au niveau 4 avec 60 PV de base et 5 de croissance donne 75 PV maximum. Sur un stock de 1 pierre, elle en consomme 1 et ajoute une entrée d'historique.

## Économie

L'achat vérifie solde et pile. Avec 40 pièces et une herbe, en acheter 2 à 15 laisse 10 pièces et 3 herbes. Une pile de 98 avec une limite de 99 ne reçoit pas 2 unités. La vente vérifie le stock et refuse les objets de quête. Vendre 2 herbes à 15 ajoute 30 pièces et peut ramener le stock à zéro. Les échanges d'équipement rendent la pièce remplacée au sac. Si une épée remplace une branche, 1 épée sort du sac et 1 branche y entre. Une recette de 2 mousses et 10 pièces donnant 1 herbe laisse 1 mousse, 2 pièces et 99 herbes à partir de 3, 12 et 98.

Un identifiant de rencontre ne paie qu'une fois. Une rencontre attribuant 15 XP, 5 pièces et 1 herbe ajoute cet ensemble au premier versement. Le suivant donne 0 XP et garde les quantités. Le butin respecte les piles. En cas de dépassement, l'attribution ne valide aucun des changements.

Les profils version 1 appliquent 80 %, 100 % et 120 % de l'attaque et de la magie ennemies avant le combat, respectivement en Découverte, Histoire et Tactique. Un ennemi à 30 d'attaque joue à 24, 30 ou 36. Les taux de victoire des compositions de référence sont mesurés séparément. Voir [la simulation](rejeu.md).

Voir [les tests de réserve](../../tests/unit/slice.test.ts), [d'évolution](../../tests/unit/evolution.test.ts), [de métier](../../tests/unit/jobs.test.ts) et [d'économie](../../tests/unit/inventory.test.ts).

## Services de la première flamme

Au dispensaire, Commerce ouvre les échanges dans le sac. Chaque achat ou vente porte sur un consommable au prix de sa fiche. L’herbe vaut 15 cristaux dans les deux sens. La transaction échoue sans débit si le solde ou le stock manque, si la pile est pleine, en combat ou loin du dispensaire. Les objets de quête et l’équipement restent exclus.

L’affinité d’une recrue commence à zéro, y compris pour les anciennes sauvegardes. Une créature active gagne 5 points par première récompense de rencontre ordinaire, dans la limite de 100. Ce barème est un choix de jeu. Le bonus de capture de la cible sauvage garde son calcul propre.

Au camp, chaque créature active ou en réserve présente ses branches et leurs seuils. Une demande explicite applique les conditions et les coûts de la branche, conserve l’identité et le niveau, puis inscrit la transformation dans l’historique et le bestiaire. Le Moussin demande le niveau 13 et 55 d’affinité. La première région ne garantit pas ces seuils.

Le premier enseignement de métier reste inclus dans la première victoire à l’orée. La tranche ne définit ni grille de coût en points ni recette de fabrication.
