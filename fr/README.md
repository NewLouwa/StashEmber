# Stash Ember 0.4.0

[English](../README.md)

Thème noir et orange avec recherche de scènes, catégories au format large, détails à droite du lecteur et barre d’actions défilable. Aucune clé API ni dépendance externe. La recherche ouvre /scenes et suppose que Stash est à la racine du site.

## Apparence

Ember fonctionne seul. Il réutilise les images, les filtres et les rangées d’accueil fournis par Stash. Il ne lance aucune analyse, ne modifie aucune fiche et ne calcule aucun classement.

Dans Paramètres → Plugins → Stash Ember, choisir les options souhaitées puis actualiser la page.

- **Grille compacte** affiche cinq scènes par ligne dès 1 350 px au zoom par défaut.
- **En-têtes sobres** masque les bannières. Pour les voir, autoriser les arrière-plans des performeurs et des studios dans les réglages natifs de Stash et utiliser des fiches illustrées.
- **Masquer la recherche supplémentaire** conserve la recherche native.
- **Réduire les animations** désactive les transitions de survol ajoutées par Ember.

## Extensions recommandées, toutes facultatives

| Besoin | Extension à choisir |
|---|---|
| Suggestions à l’accueil et scènes similaires | Stash Discovery |
| Catégories du menu et raccourcis épinglés | Stash Custom Links |
| Filtres avancés et gestion des tags | Better Tag |
| Pistes audio et sous-titres du lecteur | BetterPlayer |
| Catalogue audio ou GIFs | Stash Audio ou Giffy |
| Gestion de films ou indicateurs de stockage | Movies Toolkit ou Storage Bar |
| Statistiques de visionnage, calendrier et tendances | Insights (recommandé) |
| Doublons et revue des images | Partial Duplicate Checker ou Photo Review |
| Envoi de vidéos depuis le navigateur | Video Uploader (en développement, tests isolés uniquement) |

Pour un accueil personnalisé et une barre épurée, commencer par Discovery et Custom Links. Ajouter les autres selon les besoins. Chaque extension s’installe séparément et conserve ses réglages et ses propres dépendances. Les catégories et les épingles sont enregistrées par Custom Links dans le navigateur. Les captures de Discovery utilisent la version locale 0.8.0. Les fonctions disponibles dans le catalogue peuvent différer.



## Installer

- **Stash-Plugins.** Ajouter une seule fois [Stash-Plugins](https://newlouwa.github.io/Stash-Plugins/index.yml) dans Paramètres → Plugins si la source manque. Installer Stash Ember depuis les plugins disponibles, puis utiliser cette même source pour les mises à jour. Retirer toute copie manuelle avant de passer au catalogue.
- **ZIP de secours.** Extraire [le ZIP du plugin](../packages/stash-ember-0.4.0.zip) dans un sous-dossier stash-ember du répertoire des plugins de Stash. Le YAML, le CSS et le JavaScript doivent être côte à côte. Dans Paramètres → Plugins, recharger les plugins puis actualiser le navigateur.

## Migrer depuis le thème personnalisé

Sauvegarder les champs CSS et JavaScript personnalisés et noter leurs états. Enlever uniquement les blocs Ember, y compris le correctif de menu éventuel. Si les repères sont présents, retirer chaque bloc de BEGIN Stash Ember à END Stash Ember inclus. Conserver les autres personnalisations. Activer le plugin puis actualiser la page. Ember détecte le menu repliable existant sur ordinateur. Le classement des extensions reste inchangé.

Pour revenir en arrière, désinstaller le plugin depuis sa source ou retirer uniquement le dossier dédié en cas d’installation manuelle. Recharger les plugins et actualiser la page. Restaurer les champs sauvegardés pour retrouver l’ancien thème.

[Tests locaux](../TESTS.md)

![Stash Ember 0.1.0](../captures/videos.png)

Aperçu historique de la version 0.1.0 avec des paysages fictifs.
