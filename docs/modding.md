# Guide de modding

Le jeu est piloté par les données : créatures, compétences, objets, métiers, rencontres, quêtes, dialogues et
graphe du monde sont des fichiers JSON de `content/`. Un mod est une modification de ces fichiers ; le moteur n'a
pas à changer tant que les règles restent celles du réducteur.

## Ajouter une créature

1. Créer `content/creatures/<id>.json` selon `packages/content/src/schemas/creature.schema.json`
   (identifiant en minuscules, statistiques, élément, compétences existantes, recrutement).
2. La placer dans une rencontre de `content/encounters/`.
3. Lancer `npm run validate:content` : schéma, identifiants référencés, graphe atteignable. Un identifiant
   inconnu ou une propriété non prévue est refusé avec le chemin fautif.
4. Lancer `npx vitest run tests/unit/content.test.ts tests/unit/simulation.test.ts` : le contenu se charge, et la
   simulation dit si la rencontre reste gagnable.

## Ajouter une compétence, un objet ou une quête

Même démarche avec `content/skills/`, `content/items/`, `content/quests/`. Une quête est une machine à états
déclarative : étapes, déclencheurs (événements du moteur) et récompense, accordée une seule fois.

## Images

Un sprite rejoint l’un des atlas JSON hash d’Aseprite. Le jeu charge les WebP et les JSON dans
`public/assets/`. Les PNG de référence restent dans `assets/export/`. Pour distribuer un mod, utilisez des images originales ou des images dont la licence autorise cet usage
et indiquez leur provenance. Les planches de David Sevin, leurs découpes et leurs redessins sont réservés
aux jeux de l’auteur. Les mods distribués par des tiers doivent utiliser leurs propres ressources graphiques
ou des ressources dont les droits le permettent. [Licence des illustrations](../LICENSE-ASSETS.md).

## Règles et limites

- Pas de code dans les données : aucun champ n'est évalué, les effets sont pris dans une liste fermée.
- Les règles (formules, hasard, ordre des tours) sont documentées dans [game-rules/](game-rules/). Un mod qui
  change une règle modifie le moteur : il ajoute un test et régénère les replays golden.
- La garde de marque refuse les noms de jeux commerciaux ; les personnages restent originaux.
