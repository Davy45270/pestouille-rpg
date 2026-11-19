# Quêtes et transitions

Une quête v1.0 passe de `LOCKED` à `AVAILABLE` une fois ses dépendances terminées, puis à `ACTIVE` à l'acceptation, à `READY` quand ses objectifs sont pleins, puis à `COMPLETED` à la validation. Un échec explicite depuis ACTIVE ou READY mène à FAILED. Les objectifs distinguent tuer, collecter, parler, explorer et résoudre. Pour un objectif de 2 unités, un événement identifié ajoute 1, le même événement ajouté une seconde fois laisse 1, puis un nouvel événement de quantité 10 plafonne à 2. Le build rejette une dépendance de quête inconnue et un cycle de 2 quêtes.

La première flamme utilise 9 étapes ordonnées. Une fois la neuvième validée, elle délivre 180 XP et 1 flamme. Rejouer le même événement ou revenir dans l'arène ne paie pas une seconde fois. Un dialogue déclaratif applique le drapeau de la branche choisie et peut valider une étape. Si 1 des 2 options exige le drapeau du groupe complet, elle reste indisponible avant son obtention. Le premier choix validé clôt la sélection à cet endroit.

La transition logique vérifie la liaison et les drapeaux. La porte du temple exige le groupe complet de 4. L'antichambre exige la clé, et sa visite devient un checkpoint. Après une défaite à 0 PV pour tous les actifs, le groupe revient au dernier checkpoint et retrouve ses PV/PM maximum. Le solveur part d'un nœud, suit les liaisons autorisées et incorpore les drapeaux accessibles jusqu'à stabilisation.

Voir [les tests de quêtes](../../tests/unit/quests.test.ts), [de validation](../../tests/unit/content.test.ts) et [de transitions](../../tests/unit/world.test.ts).
