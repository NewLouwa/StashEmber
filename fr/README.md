# Stash Ember 0.1.2

[English](../README.md)

Thème noir et orange pour Stash 0.32.1. La note en pourcentage correspond à la note personnelle de la scène dans Stash. Aucun plugin, accès API ou fichier distant nécessaire.

## Installation

1. Sauvegarder le contenu des champs CSS et JavaScript personnalisés ainsi que l’état des deux interrupteurs.
2. Dans Paramètres → Interface, ajouter le contenu de [Ember.css](../Ember.css) à la fin du CSS personnalisé. Enregistrer et activer le CSS.
3. Pour ajouter la recherche de scènes et afficher les noms des studios sur les vignettes, ajouter [Ember.js](../Ember.js) sur une nouvelle ligne à la fin du JavaScript personnalisé. Enregistrer, activer et recharger la page. La recherche ouvre /scenes avec le paramètre q. Elle suppose une installation à la racine du site et quitte la page en cours.
4. Pour désinstaller, restaurer le contenu et l’état initial des deux champs puis recharger.

## Périmètre

[Captures](../captures) réalisées sous Edge avec Stash 0.32.1 en français, sur une instance Windows isolée sans plugin tiers. Le zoom par défaut affiche quatre colonnes de scènes sur grand écran. Sur téléphone, le menu natif est conservé et les scènes passent sur deux colonnes. Les sections d’accueil, les filtres et la lecture restent ceux de Stash. Le thème ne crée aucune recommandation ni métadonnée. La barre compacte défile horizontalement si les boutons sont nombreux. Seule la navigation a été vérifiée avec des extensions tierces. Les anciennes versions et les téléphones physiques restent à tester.


## Compatibilité du menu

Ajouter [Ember-menu.css](../Ember-menu.css) uniquement si votre menu personnalisé se replie déjà sous 1 800 px. Ignorer ce fichier sur Stash standard. Les captures montrent la disposition initiale 0.1.0 sur des paysages fictifs. La version 0.1.2 garde le bouton du menu visible pendant le défilement des actions sur petit écran.

![Catalogue](../captures/videos.png)
