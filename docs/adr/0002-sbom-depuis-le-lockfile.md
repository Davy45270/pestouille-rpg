# 0002 — SBOM construit depuis le lockfile

- Date : 2026-11-19
- Statut : acceptée

## Contexte

La spécification demande un SBOM CycloneDX ou SPDX en JSON, avec dépendances directes et transitives, à chaque PR
et release, en artefact de CI et dans `sbom/`. `npm sbom --omit dev` (npm 11) oublie les dépendances des
workspaces : Ajv et ses quatre dépendances manquaient. Woodpecker n'a pas de stockage d'artefacts.

## Décision

- `scripts/sbom.ts` construit un SBOM CycloneDX 1.5 depuis `package-lock.json` : parcours des dépendances
  d'exécution depuis la racine, workspaces compris, avec version, purl, licence et empreinte SHA-512.
- Le fichier est déterministe (ni horodatage ni numéro de série aléatoire) et versionné : `sbom/pestouille-rpg.cdx.json`.
- L'étape SBOM de la CI le régénère et échoue s'il diffère du fichier versionné, puis journalise son empreinte
  SHA-256. Le fichier versionné au commit tient lieu d'artefact.

## Conséquences

Toute modification des dépendances d'exécution impose `npm run sbom` dans le même commit ; la différence de
SBOM se lit dans le diff. Un SBOM décrit ce qui est embarqué ; il ne garantit pas l'absence de vulnérabilités.
