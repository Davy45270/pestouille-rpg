# Combat

## Versions et ordre

Le combat et la sauvegarde stockent `slice-1.1` ou `v1.0`. La campagne de la première flamme utilise `v1.0` par défaut. Le paramètre `?graine=slice` lance la tranche de démonstration avec les règles `slice-1.1`. Les deux versions passent par `resolveRound`. L'API `applyCombatAction` met la commande en file et résout le round quand chaque acteur vivant a soumis une action. Les commandes et les événements portent des identifiants. Le round de résolution est atomique et le résultat revient en planification, victoire, défaite ou fuite.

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

Roncier a 420 PV de référence, ajustés selon la taille du groupe : en Histoire avec le groupe complet, il a 885 PV (420 + 465, `balance.health` de `content/scenes/first_flame.json`) et passe par ses trois phases (décision de David du 26/11, amendement de E329 et E398). Les phases suivent les PV restants dans les deux versions. En campagne, le facteur de phase multiplie les dégâts avec la variance et le critique avant l’arrondi final, sans tirage supplémentaire. Au-dessus de 65 % (576 PV ou plus sur 885), il utilise la frappe de ronces. Entre 30 % et 65 % (266 à 575 PV), il invoque un rejeton si aucun n'est présent et reçoit la moitié des dégâts physiques. À 30 % ou moins (265 PV ou moins), il télégraphie sa tempête de zone un round avant de la lancer et reçoit 150 % des dégâts de feu. La phase ne redescend pas.

Voir [les tests des versions](../../tests/unit/rulesets.test.ts), [les tests des phases](../../tests/unit/boss.test.ts) et [les tests de l'IA](../../tests/unit/ai.test.ts).

## Choix d’implémentation du lot moteur

Les passages cités viennent des spécifications fonctionnelles et du chapitre
« Algorithmes et règles versionnées » de la source originale.

| Choix | Passage source qui laisse la latitude | Exemple |
| --- | --- | --- |
| Le gel empêche l’action. | « Statuts poison, brûlure, gel, sommeil, étourdissement » impose le gel et laisse son effet à définir. | Un gel de 1 tour annule 1 action. |
| Le poison retire 10 % des PV maximum. | « poison/brûlure infligent dégâts fixes ou % borné en fin de tour » autorise un pourcentage et laisse sa valeur à définir. | Sur 145 PV maximum, le poison retire 14 PV avant absorption. |
| La brûlure retire 5 % des PV maximum. | « poison/brûlure infligent dégâts fixes ou % borné en fin de tour » autorise un pourcentage et laisse sa valeur à définir. | Sur 145 PV maximum, la brûlure retire 7 PV avant absorption. |
| La Chance numérique donne le taux de critique. | « Critique x1500/1000 » fixe le multiplicateur et laisse le taux de déclenchement à définir. | À 12 en Chance, le tirage 11 est critique. Le tirage 12 est ordinaire. |
| La garde précède le bouclier. | « bouclier et garde appliqués avant HP » fixe la priorité sur les PV et laisse l’ordre relatif à définir. | Un coup de 19 donne 9 sous garde. Un bouclier de 7 laisse 2 PV à retirer. |
| L’apprivoisement perd 1 point de chance par niveau de retard. | « + itemBonus - levelPenalty » prescrit une pénalité et laisse son barème à définir. | Un recruteur de niveau 4 face au niveau 7 perd 3 points de chance. |

L’IA ordinaire vise les PV actuels les plus faibles. Si deux joueurs ont 21 PV
et un autre 35, l’identifiant lexicographiquement premier des deux à 21 reçoit
les attaques de ce round. Roncier annonce la tempête un round à l’avance.
En phase B, il peut invoquer 1 rejeton lorsque le précédent a disparu.
