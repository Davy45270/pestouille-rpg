# Contribuer à Pestouille RPG

Merci de votre intérêt. Le projet est petit et maintenu sur le temps libre : les contributions ciblées et testées
sont les bienvenues.

## Avant de commencer

1. `npm ci`, puis `npm run hooks:install` : le crochet `pre-commit` lance gitleaks sur les changements indexés.
   Il faut le binaire : `sh scripts/gitleaks-install.sh` l'installe dans `.tools/` (version et empreinte épinglées).
2. Lire [AGENTS.md](AGENTS.md) : contraintes du moteur pur, garde de marque, dépendances autorisées.
3. Pour un composant non trivial, écrire d'abord une fiche dans [docs/reuse-decisions/](docs/reuse-decisions/)
   (au moins deux options évaluées). Examiner adéquation, maintenance et activité, tests, sécurité, taille,
   performance, compatibilité TypeScript/Linux sans affichage, licence et pérennité. Privilégier la composition
   et les adaptateurs. Un fork demande une justification et un suivi amont. Un écart d'outillage ou d'arbitrage s'écrit dans [docs/adr/](docs/adr/).

## Règles

- **Tests** : chaque changement de règle ajoute un test. Lancer les tests ciblés :
  `npx vitest run tests/unit/<fichier>.test.ts`. La CI joue toutes les suites. Chaque modification du moteur
  apporte une fixture dans `tests/fixtures/` pour le cas exercé par le test.
- **Replays golden** : si un changement de règle modifie une empreinte, régénérer avec
  `GOLDEN_WRITE=1 npx vitest run tests/unit/golden.test.ts` et expliquer pourquoi dans le message de commit.
- **Scénarios d'acceptation** : un test qui couvre un scénario de `tests/acceptance.json` porte « scénario N »
  dans son titre.
- **Dépendances** : versions exactes, licence permissive (`npm run check:licenses`), puis `npm run sbom` et
  versionner `sbom/`.
- **Contenu** : textes, personnages et images originaux. Aucun nom de jeu commercial, aucune référence interne
  (`tests/unit/brand-guard.test.ts`).
- **Commits** : messages en français, un sujet par commit, sans secret ni donnée personnelle.

## Intégration continue

Woodpecker exécute `checks` puis `e2e`, dans [l’ordre des portes](docs/architecture.md#chaîne-de-qualité).
Une porte rouge bloque la publication.

## Contrôles de livraison

Les exigences de réutilisation, de licence, de provenance et de sécurité sont des conditions de livraison.
Les agents suivent les mêmes contrôles que les autres contributeurs. La publication relève de la procédure de
publication du mainteneur. Le statut d’une mise en ligne se vérifie via l’API de la forge et sur l’URL publiée,
avec le commit et les artefacts attendus. L’accès automatique au dépôt distant dépend des outils et droits
disponibles dans la session.
