# Politique de sécurité

## Signaler une vulnérabilité

Merci de **ne pas** ouvrir de ticket public. Utilisez le signalement privé de vulnérabilité de la forge qui
héberge le dépôt (onglet *Security* → *Report a vulnerability*). Indiquez la version ou le commit, les étapes de
reproduction et l'impact estimé.

- Accusé de réception : sous 7 jours.
- Diagnostic et plan de correction : sous 30 jours.
- Publication : l'avis est publié avec le correctif, avec mention de la personne qui a signalé si elle le souhaite.

## Périmètre

Le jeu tourne entièrement dans le navigateur, hors ligne, sans compte ni serveur de jeu. Sont dans le périmètre :
le code du dépôt, le build publié et la chaîne de build (dépendances, CI). Hors périmètre : les forges et
hébergeurs tiers.

## Ce que fait la CI

- SBOM CycloneDX des dépendances d'exécution, versionné dans `sbom/` et contrôlé à chaque pipeline.
- `npm audit` : une vulnérabilité high ou critical bloque, sauf exception datée et justifiée dans
  `security/audit-exceptions.json` (90 jours au plus).
- Licences des dépendances, gitleaks sur l'historique et les artefacts, CSP stricte sur le build.

Un SBOM décrit ce qui est embarqué ; il ne garantit pas l'absence de vulnérabilités.
