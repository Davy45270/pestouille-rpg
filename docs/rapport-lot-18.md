# Habillage de Pestouille RPG

## Effet par écran et par format

Dimensions en pixels CSS calculées à partir de la grille pour un texte de base de 16 px.

| Écran ou élément | 390 × 844 | 360 × 740 | 1280 × 800 |
|---|---:|---:|---:|
| Exploration, hauteur de scène | 560,1 px (66,4 %) | 490,4 px (66,3 %) | 541,0 px (67,6 %) |
| Combat, hauteur de scène | 618,6 px (73,3 %) | 541,7 px (73,2 %) | 611,5 px (76,4 %) |
| Dialogue, largeur du panneau | 374 px | 344 px | 1 248 px |
| Dialogue, largeur du portrait puis de la zone de texte | 107,4 / 228,6 px | 98,4 / 207,6 px | 224 / 986 px |
| Inventaire, recrutement et victoire, largeur centrée | 358,8 px (92 %) | 331,2 px (92 %) | 760 px (59,4 %) |
| Combat, cadre d’un sprite de héros | 152,8 px en grille 2 × 2 | 140,8 px en grille 2 × 2 | 258,1 px sur une rangée |

- **Téléphone.** Les fiches PV/PM se superposent à la scène. Les commandes courtes s’alignent en bas et les commandes longues défilent dans leur rangée. Le journal vient sous les commandes, avant la marge de 4 px.
- **Dialogue.** Églantine et Aubépin ont un portrait à gauche, un parchemin à droite, un bandeau violet avec le nom du locuteur et des paroles en 18 px sur téléphone ou 24 px à 1280 px. Le panneau couvre le bas de la scène. La narration utilise toute sa largeur.
- **Modales.** L’inventaire, le recrutement et la fin de quête sont centrés horizontalement et verticalement. Tous trois utilisent le cadre bois et un fond parchemin. Les boutons Oui et Non ont au moins 56 px de haut, en vert et violet. La victoire présente l’XP, l’or et les objets avec des icônes dimensionnées entre 64 et 112 px, dans la limite de leur colonne.
- **Combat.** Les noms et jauges des ennemis sont en haut. Les quatre fiches de groupe sont en bas, avec portrait, PV et PM. Sur téléphone, les valeurs maximales restent accessibles par les jauges et le texte montre la valeur courante. La commande courante est en or et la fiche du héros actif est encadrée. Les cadres des héros sont séparés sur au moins un axe. L’échelle des héros et des deux ennemis du combat ordinaire est doublée aux trois formats. Le cadre du Roncier double sur téléphone. Sur bureau, il est plafonné à environ 540 px, soit 1,21 fois sa taille précédente, pour tenir sous les jauges dans la scène.

## Découpes ajoutées

Les boîtes sont données en largeur × hauteur, puis en décalage horizontal et vertical depuis le coin supérieur gauche. Les planches ont été vérifiées par empreinte avant découpe.

| Cadre | Planche | Boîte source | RMSE du WebP |
|---|---|---|---:|
| aubepin-portrait | Maquette 01, panneau du dialogue | 120 × 126, +575 +766 | 0,0083 |
| cadre-bois | Maquette 02, livre des quêtes | 476 × 196, +531 +443 | 0,0084 |
| bouton-oui | Éléments 04, panneau de recrutement | 92 × 26, +1121 +353 | 0,0072 |
| bouton-non | Éléments 04, panneau de recrutement | 93 × 26, +1223 +353 | 0,0068 |

Le dialogue réutilise le parchemin de la Maquette 01 et le portrait autorisé d’Églantine. Le combat reprend les boutons découpés de la même maquette. Le réemploi s’appuie sur le panneau DOM, le registre Phaser et la chaîne de découpe décrite dans le runbook graphique. La requête Graphify sur Pestouille RPG, la découpe et le vérificateur a retourné 164 nœuds sans troncature.

## Contraste calculé

Après linéarisation des composantes sRGB, la luminance vaut 0,2126 R + 0,7152 V + 0,0722 B. Le rapport est la luminance claire majorée de 0,05 divisée par la luminance sombre majorée de 0,05. Les plaques opaques donnent la même luminance aux deux centiles que relève la spec d’accessibilité, si le rectangle de texte se trouve entièrement sur sa plaque.

| Texte actif | Encre / fond | Rapport |
|---|---|---:|
| HUD, ennemis et boutons ordinaires | #dbe7f3 / #0e2135 | 13,00:1 |
| Journal et titre des actions | #dbe7f3 / #131f33 | 13,16:1 |
| Commande courante et bandeau or | #131f33 / #fde39b | 13,09:1 |
| Texte sur parchemin et contenu des modales | #131f33 / #fff0c8 | 14,59:1 |
| Bandeau du locuteur et bouton Non | #ffffff / #453260 | 11,18:1 |
| Bouton Oui | #ffffff / #285b38 | 7,94:1 |
| Quantité sur les objets | #ffffff / #131f33 | 16,52:1 |
| Alerte sur fond sombre | #fde39b / #131f33 | 13,09:1 |
| Contraste renforcé, blanc ou or sur noir | #ffffff ou #fde39b / #000000 | 16,64 à 21,00:1 |

Le plus faible des rapports calculés est de **7,94:1**. La mesure des pixels rendus par Playwright reste à rejouer en CI.

## Atlas de la Planche 02

Le jeu charge les profils droit et gauche de pestouille-east pour idle, walk, attack et hurt. Les neuf anciennes poses, six expressions et une boule de feu de la Planche 02 sont marquées « livre: false ». Les expressions et la boule de feu de cette planche n’ont aucun appel en jeu. L’atlas livré garde les douze cadres de run, fly, breath, sleep et victory. Les découpes homonymes d’Éléments 04 relèvent de leur propre atlas.

Le PNG, le JSON de cadres et le manifeste de référence gardent leurs 28 cadres. verifier-decoupe.py a validé 28/28 cadres sur la référence (RMSE maximal 0,0021) et 12/12 sur le WebP livré (RMSE maximal 0,0068). Les tests vérifient chaque origine sur le support déclaré et l’absence des seize cadres dans la texture et les animations chargées pour cet atlas.

**Intégration P4 externe.** Dans arcade-lab/qualite/jeux/pestouille-rpg.yaml du dépôt de diagnostic, l’entrée p02-pestouille associe encore le PNG de référence au JSON livré. Ce dépôt est hors de l’espace d’écriture de ce lot. Pour rejouer P4, le champ atlas_json de cette entrée doit viser assets/export/p02-pestouille.json avec le PNG de référence déjà déclaré. Le contrôle direct avec cette paire a réussi.

### Poids WebP

| Fichier | Avant (o) | Après (o) | Écart (o) |
|---|---:|---:|---:|
| e03-interface.webp | 22 136 | 22 136 | +0 |
| e03-menu.webp | 4 656 | 4 656 | +0 |
| e03-objets.webp | 57 340 | 57 340 | +0 |
| e03-personnages.webp | 60 558 | 60 558 | +0 |
| e03-portraits.webp | 223 902 | 223 902 | +0 |
| e04-boss.webp | 60 758 | 60 758 | +0 |
| e04-heros.webp | 64 992 | 64 992 | +0 |
| e04-icones.webp | 17 656 | 17 656 | +0 |
| e04-monstres.webp | 50 092 | 50 092 | +0 |
| e04-portraits.webp | 12 562 | 12 562 | +0 |
| e04-recrutement.webp | 0 | 4 828 | +4 828 |
| m01-boutons.webp | 25 118 | 25 118 | +0 |
| m01-dialogue.webp | 0 | 17 450 | +17 450 |
| m01-ennemis.webp | 4 760 | 4 760 | +0 |
| m01-fonds.webp | 652 410 | 652 410 | +0 |
| m01-heros.webp | 68 574 | 68 574 | +0 |
| m01-icones.webp | 31 904 | 31 904 | +0 |
| m02-bois.webp | 0 | 20 546 | +20 546 |
| m02-creatures.webp | 45 348 | 45 348 | +0 |
| m02-fonds.webp | 120 636 | 120 636 | +0 |
| p02-objets.webp | 6 434 | 6 434 | +0 |
| p02-pestouille.webp | 98 362 | 41 350 | -57 012 |
| pestouille-east.webp | 63 128 | 63 128 | +0 |
| pestouille-north.webp | 53 596 | 53 596 | +0 |
| pestouille-south.webp | 60 722 | 60 722 | +0 |
| **Total** | **1 805 644** | **1 791 456** | **−14 188** |

| Plafond | Avant (o) | Après (o) | Marge sur le livré |
|---|---:|---:|---:|
| Total WebP | 1 810 000 | 1 792 000 | 544 o (0,03 %) |
| p02-pestouille.webp | 103 424 | 41 500 | 150 o (0,36 %) |

## Vérifications et rejeux

Les tests unitaires nommés portent sur la hauteur mobile, le dialogue, les dimensions des modales, les quatre cases de combat et le contraste, ainsi que la conservation de la référence et l’exclusion des cadres réservés.

- 314 tests réussis dans brand-guard.test.ts, docs.test.ts, dialogue-interface.test.ts, web-assets.test.ts, habillage.test.ts, assets-chaine.test.ts, assets-planches.test.ts, preuves-socle.test.ts et lot13-preuves.test.ts, sous tests/unit/.
- verifier-decoupe.py a validé les quatre nouvelles découpes et les deux sorties de la Planche 02.
- npm run assets:check, npm run typecheck, npm run lint, npm run build et git diff --check ont réussi. Le build signale la taille du bloc JavaScript.

Specs Playwright à rejouer dans tests/e2e/. La collecte locale avec l’option --list a trouvé 210 cas dans les 12 specs, sans lancer de navigateur. Les références de capture restent celles présentes avant le lot. Le changement de composition mobile devrait produire des écarts dans preuves-rendu.spec.ts.

| Specs | Preuve |
|---|---|
| ecrans.spec.ts | Seuil de 60 %, HUD dans la scène, commandes, dialogue et modales aux dimensions demandées |
| preuves-rendu.spec.ts | Sélecteurs des ennemis en haut et des héros en bas, héros actif, animation et comparaisons aux références |
| preuves-interactions.spec.ts | Grand portrait d’Aubépin, bandeau et parcours au clavier et au doigt |
| preuves-tranche.spec.ts | Fermeture de la victoire avant la lecture de la réserve dans le HUD |
| accessibilite.spec.ts, personnages-et-jauges.spec.ts | Pixels sous les textes, focus, cibles tactiles, portraits et jauges |
| atlas.spec.ts, pestouille-directions.spec.ts | Chargement des atlas, tags, pivots et profils |
| choix-dialogue.spec.ts, parcours.spec.ts, preuves-a-coder.spec.ts, hors-ligne.spec.ts | Choix, parcours, tutoriel, inventaire et fonctionnement hors ligne |

## Commits locaux

- 4297453 — Rapproche quatre écrans des planches et allège l’atlas de Pestouille.
- Le présent rapport fait l’objet du commit suivant sur main.
