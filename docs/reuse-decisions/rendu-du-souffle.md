# Rendu du souffle

## Besoin

Le souffle de Pestouille doit partir de sa gueule, suivre le vecteur vers la cible et frapper le corps de l’ennemi visé.
La pose suit la direction de la cible : dos quand la cible est au-dessus, profil sinon. La flamme doit rester lisible
sur téléphone.

## Candidats

| Candidat | Licence | Application |
| --- | --- | --- |
| Sprites d’atlas et tween du souffle dans l’adaptateur Phaser | MIT pour le code, `LicenseRef-David-Prive-Tous-Droits-Reserves` pour les planches | Réutilise le projectile, le ciblage et les projections de la caméra. Un second sprite porte la traînée découpée dans la planche. |
| Émetteur de particules de Phaser alimenté par un cadre d’atlas | MIT pour Phaser, même licence pour les planches | Conviendrait à une dispersion. Le jet continu et orienté de la planche demanderait une simulation et des réglages supplémentaires. |

## Choix

Sprites d’atlas et tween. Le tween existant pilote les deux sprites (boule de feu et traînée `trainee-souffle` de la
planche 02). La pose réutilise la sélection directionnelle des atlas, sur l’axe dominant du vecteur entre les deux
combattants.

## Tests de qualification

`tests/unit/souffle.test.ts` vérifie la direction des quatre vecteurs et le cycle des deux sprites.
`tests/e2e/expressions-et-souffle.spec.ts` mesure dans le navigateur, aux trois formats, l’intersection de la boule et
de la cible à l’impact, la moitié haute de la cible, la pose jouée et la taille de la boule.
