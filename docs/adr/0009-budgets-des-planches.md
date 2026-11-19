# 0009 — Budgets du build avec les atlas des planches

- Date : 2026-11-19

Les dix-neuf atlas WebP sans perte livrés totalisent 3 514 602 octets, dont 1 265 290 pour
les fonds de la première maquette. Le brief demande de distribuer tous ces fichiers en
conservant leur empreinte. Le premier build intégré atteint 5,32 Mo, dont 3,57 Mo d’images
et 1,68 Mo de JavaScript. Les PNG de référence restent hors distribution.

La porte de taille vérifie un plafond de 5 500 000 octets pour la distribution et de
3 700 000 octets pour les images. Le plafond JavaScript reste à 2 Mio. En plus de ces
plafonds, le validateur vérifie l’empreinte de chaque fichier livré et applique le budget
spécifique des WebP dans `assets-budget.json`. Les atlas sont inclus dans le précache
pour que le jeu reste jouable hors ligne après son premier chargement.
