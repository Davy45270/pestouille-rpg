# Décisions d'architecture

Une décision par fichier, datée, pour chaque écart entre la spécification et l'outillage retenu, ou pour chaque
arbitrage. Format : contexte, décision, conséquences. Une décision remplacée reste en place avec son statut.

| N° | Décision | Statut |
|---|---|---|
| [0001](0001-ci-woodpecker.md) | CI Woodpecker, commits sur `main`, pas de PR obligatoire | acceptée |
| [0002](0002-sbom-depuis-le-lockfile.md) | SBOM CycloneDX construit depuis `package-lock.json`, versionné dans `sbom/` | acceptée |
| [0003](0003-budgets-du-build.md) | Budgets de taille du build | remplacée pour les atlas des planches |
| [0004](0004-scenarios-p1-ecartes.md) | Scénarios d'acceptation P1 écartés | acceptée |
| [0005](0005-factory-hors-du-jeu.md) | Chaîne de production (factory) hors du dépôt du jeu | acceptée |
| [0006](0006-pas-de-signature-des-releases.md) | Ni tag signé ni attestation de provenance pour l'instant | acceptée |
| [0007](0007-ordre-des-portes.md) | Ordre des portes G0–G6 dans le pipeline | acceptée |
| [0008](0008-csp-injectee-au-build.md) | CSP injectée au build | acceptée |
| [0009](0009-budgets-des-planches.md) | Budgets du build avec les atlas des planches | appliquée |
| [0010](0010-facade-entree-du-temple.md) | La façade est l’entrée du temple, l’intérieur un plan en carreaux | acceptée |
