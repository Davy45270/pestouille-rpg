# Atlas des planches et écrans de contrôle

| Besoin | Candidat | Licence | Choix |
|---|---|---|---|
| Rendu des atlas | Phaser, chargeur JSON hash | MIT | Réutiliser le moteur de rendu déjà chargé, les pivots et les tags livrés |
| Rendu des atlas | PixiJS, spritesheets | MIT | Ajouterait un second moteur de rendu |
| Rejeu | Journal et vérification d'empreinte du moteur | MIT | Exporter les commandes du bot du slice et les appliquer par le rejeu du moteur |
| Rejeu | Sauvegarde de fixture sérialisée | MIT | Ne restitue pas le parcours qui mène à l'écran |
| Alpha en CI | ImageMagick | Licence ImageMagick | Utilisé pour la production, absent de l'image Node des contrôles |
| Alpha en CI | Node zlib et lecture de l'export PNG RGBA | MIT | Vérifier les pixels de référence sans dépendance supplémentaire, et verrouiller le WebP livré par empreinte |
| Réglages | localStorage natif | API navigateur | Adapté à quelques valeurs, séparé de la sauvegarde IndexedDB |
| Réglages | IndexedDB natif | API navigateur | Transaction et ouverture de base inutiles pour un seul enregistrement |
| Manette | Gamepad API | API navigateur | Pilote le focus des commandes HTML, même avant une partie |
| Manette | Entrée Gamepad de Phaser | MIT | Fournit les boutons de la scène, avec un pont supplémentaire vers les commandes HTML |
