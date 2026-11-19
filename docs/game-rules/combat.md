# Combat

## Versions et ordre

Le combat et la sauvegarde stockent `slice-1.1` ou `v1.0`. La campagne de la première flamme utilise `slice-1.1` par défaut. Les deux versions passent par `resolveRound`. L'API `applyCombatAction` met la commande en file et résout le round quand chaque acteur vivant a soumis une action. Les commandes et les événements portent des identifiants. Le round de résolution est atomique et le résultat revient en planification, victoire, défaite ou fuite.

Les autres actions se résolvent par vitesse décroissante, puis par identifiant comparé lexicographiquement. Avec des vitesses `nox=17, borin=9, lila=9`, l'ordre est Nox, Borin, Lila. `Défendre` prépare une garde au début du round, y compris pour un défenseur plus lent. Un acteur KO avant son action est ignoré. Une compétence qui coûte 5 PM garde ces 5 PM si sa cible vivante a été mise KO entre la saisie et la résolution. Les ressources et l'équipe des cibles sont vérifiées à la résolution. Les PV restent de 0 au maximum et une guérison de 30 sur 90/100 rend 10 PV. Une victoire attend le dernier ennemi KO ou retiré. La défaite survient si les 4 actifs sont tous KO.

## Dégâts

- `slice-1.1` calcule `max(1, floor((attaque − floor(défense / 2)) × puissance / 100))`. Avec 30 d'attaque, 11 de défense et 150 de puissance, cela donne `floor(25 × 1,5) = 37`. Pour la magie, on prend magie et résistance. Les définitions sans type explicite utilisent l'élément neutre pour le physique, avec le cas historique des compétences de zone du slice qui utilisent la magie. Un facteur de phase et un facteur élémentaire peuvent modifier les dégâts.
- `v1.0` calcule `max(1, floor(puissance × (attaque + 20) / (défense + 20)))`. Avec 30, 10 et 100, la base vaut 166. Une compétence magique de puissance 120, avec magie 20 et résistance 10, part de 160.
- La table élémentaire donne 0 pour une immunité, 500 pour une résistance, 1 000 pour le cas neutre et 1 500 pour une faiblesse, avec un diviseur de 1 000. Une base de 160 donne donc 0, 80, 160 ou 240 avant variance, critique et garde. L'immunité empêche aussi l'application du statut associé.
- En `v1.0`, le premier tirage pour une touche compare `mot % 100` à la chance de critique, égale à la statistique Chance de l'acteur bornée à 0–100. Le critique utilise le facteur 1 500/1 000. Le deuxième tirage donne `95 + mot % 11` en pourcentage. Avec la base 166, une variance de 102 % et un critique, les dégâts sont `floor(166 × 1,5 × 1,02) = 253`. On arrondit après les facteurs, puis on borne un coup réussi à 1–9 999. Une cible immunisée ne subit aucun tirage pour ce coup.
- Dans les deux versions, la garde divise les dégâts finaux par deux, avec arrondi inférieur, et le bouclier absorbe ensuite autant qu'il peut. Un coup de 169 devient 84 sous garde. Avec un bouclier de 20, les PV diminuent de 64.

## Statuts

Au début de son tour, l'unité passe son action si sommeil, étourdissement ou gel reste actif. Le poison retire 10 % des PV maximum et la brûlure 5 % à la fin du tour. Chaque tick est borné à 1–9 999 avant bouclier et PV. À 100 PV maximum, les deux effets retirent 10 puis 5 PV. La garde protège des coups directs. Une unité qui n'a soumis aucune action en mode réducteur reçoit ses ticks en fin de round. Un statut reçu après le tour de sa cible conserve sa durée pour le round suivant. Un gel de 1 tour reçu après l'action bloque ainsi l'action suivante. Une réapplication retient la plus grande durée et chaque identifiant ne ticke qu'une fois par tour. Les immunités de la cible et son immunité élémentaire sont vérifiées avant l'application.

## Fuite et Roncier

Pour une tentative valide, les vitesses moyennes des vivants donnent `clamp(20, 95, 50 + (moyenne groupe − moyenne ennemie) × 2)`. Avec 17 contre 10, la chance est de 64 % et un tirage de 60 réussit. Contre un boss vivant, la demande est refusée sans tirage.

Roncier a 420 PV en Histoire. Au-dessus de 273 PV, il utilise la frappe de ronces. Entre 127 et 273 PV, il invoque un rejeton si aucun n'est présent et reçoit la moitié des dégâts physiques. À 126 PV ou moins, il télégraphie sa tempête de zone un round avant de la lancer et reçoit 150 % des dégâts de feu. La phase ne redescend pas.

Voir [les tests des versions](../../tests/unit/rulesets.test.ts), [les tests des phases](../../tests/unit/boss.test.ts) et [les tests de l'IA](../../tests/unit/ai.test.ts).
