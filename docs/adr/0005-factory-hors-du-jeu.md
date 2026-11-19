# 0005 — Chaîne de production hors du dépôt du jeu

- Date : 2026-11-19
- Statut : acceptée

## Contexte

La spécification décrit une chaîne de production autonome (commandes `factory`, agents spécialisés, génération
d'assets, rapports) avec ses propres tests d'acceptation.

## Décision

Cette chaîne vit dans un autre projet. Le jeu ne garde que les contrats qu'elle consomme (`contracts/`, dont
`factory_request.schema.json`, validé strictement par Ajv), la validation du contenu et le pipeline d'assets.

## Conséquences

Les exigences propres à la chaîne (agents, nombre de tentatives, rapports d'exécution, analyse visuelle) se
prouvent dans ce projet-là. Le contrat reste le point de compatibilité : le modifier impose un test ici.

Le taux d’autonomie reste une cible du projet de production. Le dépôt du jeu ne contient aucun résultat
de campagne de mesure.
