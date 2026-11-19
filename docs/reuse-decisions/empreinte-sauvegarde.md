# Empreinte de sauvegarde

- L’empreinte FNV du moteur (MIT) est synchrone et conserve la compatibilité
  avec les sauvegardes existantes et les journaux. Elle ne produit pas de condensat SHA256.
- Web Crypto (API standard, aucune bibliothèque distribuée) fournit SHA256
  de façon asynchrone. Le moteur expose déjà une interface synchrone.
- Une implémentation locale sous licence MIT donne SHA256 en pur synchrone.
  Elle est vérifiée contre le condensat de Node dans les tests, dont des
  cas multiblocs en UTF-8.
