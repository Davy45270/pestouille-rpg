# 0004 — Scénarios d'acceptation P1 écartés

- Date : 2026-11-19
- Statut : acceptée

## Contexte

`tests/acceptance.json` reprend les 40 scénarios de la spécification : 25 en P0, 15 en P1 (scénarios 26 à 40 :
évolution par objet, métiers, quêtes, monde, sauvegarde, contenu, manette). L'identifiant d'origine a la forme
d'une référence de ticket, que la garde de marque refuse : il devient le champ `scenario`.

## Décision

Le mainteneur écarte les scénarios P1 de l'exigence d'automatisation. Seuls les P0 doivent avoir un test dont le
titre porte « scénario N ». `tests/unit/acceptance.test.ts` échoue tant qu'un P0 n'a pas son test et dit que les
P1 ne sont pas exigés.

## Conséquences

Les P1 restent listés. Un test P1 peut déjà porter « scénario N » ; il ne compte pas dans la porte G2.
