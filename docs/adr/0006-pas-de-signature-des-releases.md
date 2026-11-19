# 0006 — Ni tag signé ni attestation de provenance

- Date : 2026-11-19
- Statut : acceptée

## Contexte

La spécification demande d'envisager des attestations de provenance et la signature des releases.

## Décision

Envisagées, non retenues pour l'instant : pas de tag signé, pas d'attestation SLSA. La reproductibilité tient lieu
de preuve : la CI construit deux fois et compare les empreintes de `dist/`, et la publication reconstruit le même
commit et refuse un arbre différent. Le SBOM versionné identifie les dépendances embarquées.

## Conséquences

À reconsidérer si le jeu est distribué par un canal tiers (magasin d'applications, paquet) qui l'exige.
