# Persistance et essais hors navigateur

- L’adaptateur IndexedDB natif déjà présent est sous licence MIT. Il écrit le
  snapshot complet dans une valeur unique avec une transaction en lecture-écriture.
- Dexie est sous licence Apache 2.0 et encapsule IndexedDB. L’arbitrage du projet
  retient l’API native. Le stockage reste dans l’adaptateur existant.
- L’implémentation IndexedDB en mémoire de fake-indexeddb est sous licence
  Apache 2.0. Elle sert uniquement aux tests sous Node et permet de vérifier
  les transactions de l’adaptateur sans lancer le navigateur.
