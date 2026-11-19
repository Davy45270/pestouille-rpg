# Quêtes et transitions

Une quête v1.0 passe de `LOCKED` à `AVAILABLE` une fois ses dépendances terminées, puis à `ACTIVE` à l'acceptation, à `READY` quand ses objectifs sont pleins, puis à `COMPLETED` à la validation. Un échec explicite depuis ACTIVE ou READY mène à FAILED. Les objectifs distinguent tuer, collecter, parler, explorer et résoudre. Pour un objectif de 2 unités, un événement identifié ajoute 1, le même événement ajouté une seconde fois laisse 1, puis un nouvel événement de quantité 10 plafonne à 2. Le build rejette une dépendance de quête inconnue et un cycle de 2 quêtes.

La première flamme utilise 9 étapes ordonnées. Une fois la neuvième validée, elle délivre 180 XP et 1 flamme. Rejouer le même événement ou revenir dans l'arène ne paie pas une seconde fois. Un dialogue déclaratif applique le drapeau de la branche choisie et peut valider une étape. Si 1 des 2 options exige le drapeau du groupe complet, elle reste indisponible avant son obtention. Le premier choix validé clôt la sélection à cet endroit.

La transition logique vérifie la liaison et les drapeaux. La porte du temple exige le groupe complet de 4. L'antichambre exige la clé, et sa visite devient un checkpoint. Après une défaite à 0 PV pour tous les actifs, le groupe revient au dernier checkpoint et retrouve ses PV/PM maximum. Le contrôle structurel part d'un nœud, suit les liaisons autorisées et incorpore les drapeaux déclarés jusqu'à stabilisation. Le [solveur du parcours](cartes-et-parcours.md) rejoue les trajets avec les drapeaux obtenus en partie.

Voir [les tests de quêtes](../../tests/unit/quests.test.ts), [de validation](../../tests/unit/content.test.ts) et [de transitions](../../tests/unit/world.test.ts).

## Deux versions de la première flamme

Le slice conserve first_flame, ses 9 étapes et sa récompense de 180 XP
et 1 flamme. La quête source quest_first_flame valide d’abord l’arrivée à
l’orée, puis la victoire sur le gardien. L’alias boss_foret_murmures désigne
roncier dans la partie. En version classique, la récompense est de 250 XP,
100 pièces et 3 herbes. Un sac contenant 97 herbes ne peut pas recevoir la
pile de 3 avec une limite de 99. La quête garde sa récompense en attente et
affiche le motif. Une prochaine entrée de lieu réessaie l’attribution.

Le catalogue valide 14 quêtes au format d’origine et la première flamme
du slice. Les plans d’origine utilisent les mêmes états de progression.
Un objectif de type defeat devient un objectif kill dans le moteur.
Par exemple, 1 événement pour roncier remplit l’objectif du gardien à 1 sur 1.

Chaque dialogue embarqué porte un identifiant commun à ses variantes française
et anglaise. appel_eglantine couvre les 2 répliques d’ouverture dans chacune
des langues. Le build valide les propriétés et les références et rejette un
fichier de contenu au-delà de 262 144 octets.
