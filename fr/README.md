# Stash Ember 0.7.2

[English](../README.md)

Stash Ember habille Stash en noir et orange sur ordinateur et mobile. Reprenez une vidéo là où vous l’avez laissée, parcourez les catégories en images et retrouvez les commandes du lecteur sous la vidéo.

## Aperçus

[![Accueil avec progression de lecture et vidéos à revoir](../captures/0.7.2/fr-home.png)](../captures/0.7.2/fr-home.png)

<table>
<tr><th width="43%">Bibliothèque</th><th width="43%">Lecteur</th><th width="14%">Mobile</th></tr>
<tr>
<td><a href="../captures/0.7.2/fr-library.png"><img src="../captures/0.7.2/fr-library.png" alt="Bibliothèque" width="100%"></a></td>
<td><a href="../captures/0.7.2/fr-watch.png"><img src="../captures/0.7.2/fr-watch.png" alt="Lecteur" width="100%"></a></td>
<td><a href="../captures/0.7.2/fr-mobile.png"><img src="../captures/0.7.2/fr-mobile.png" alt="Mobile" width="100%"></a></td>
</tr>
</table>

Cliquez sur une capture pour l’agrandir. Ces vues proviennent de Stash 0.32.1 dans un conteneur Docker isolé avec Custom Links et Giffy. Les paysages et les données de lecture sont fictifs.

## Installer

- **Stash-Plugins.** Ajouter une seule fois [Stash-Plugins](https://newlouwa.github.io/Stash-Plugins/index.yml) dans Paramètres → Plugins si la source manque. Installer Stash Ember depuis les plugins disponibles, puis utiliser cette même source pour les mises à jour. Retirer toute copie manuelle avant de passer au catalogue.
- **ZIP de secours.** Extraire [le ZIP du plugin](../packages/stash-ember-0.7.2.zip) dans un sous-dossier stash-ember du répertoire des plugins de Stash. Le YAML, le CSS, artwork.py et le JavaScript doivent être côte à côte. Dans Paramètres → Plugins, recharger les plugins puis actualiser le navigateur.

La recherche ouvre `/scenes` et suppose que Stash est servi à la racine du site. Les couvertures partagées nécessitent Python 3 avec SQLite sur le serveur Stash.

## Mode film

Avec Movies Toolkit, choisir **Lire le film** sur une fiche de film. Ember affiche les scènes dans l’ordre fourni par Movies Toolkit et indique la scène active. **Quitter le film** rétablit les recommandations habituelles. Le mode lecteur natif conserve l’affichage de Stash.

**Films similaires** ouvre les fiches des autres groupes. Ember compare la distribution, les studios et les catégories dans un échantillon de groupes récents. Le film actuel, les groupes sans scène et ceux qui partagent une de ses scènes sont exclus. Cette section reste masquée si aucun autre film ne correspond.

## Historique sur l’accueil

**Reprendre la lecture** affiche jusqu’à 12 scènes avec une position de reprise entre le début et 95 % de la vidéo, par dernière lecture. La barre orange indique la progression. **À revoir** propose jusqu’à 12 scènes déjà lues, notées au moins 4/5, sans reprise en cours. Elles redémarrent au début.

Ces rangées utilisent l’historique partagé de Stash. Elles sont indépendantes du profil Discovery et fonctionnent sans ce plugin. Pour les retirer, activez **Masquer l’historique sur l’accueil** dans les réglages Ember et actualisez la page. Les rangées vides sont masquées.

## Page de lecture

Les actions Partager, Chronologie et Détails accompagnent le studio. Les catégories sous les actions utilisent Better Tag si disponible. Le bouton + affiche les catégories restantes.

Discovery 0.9.4 classe les scènes similaires et les recommandations du profil. Activer « Deux sections Discovery sous le lecteur » pour déplacer la colonne de droite. Le mode lecteur natif laisse Discovery gérer sa grille. Sans Discovery, Ember propose des scènes du même studio ou du même artiste.

## Apparence

Ember fonctionne seul. Il réutilise les images, les filtres et les rangées d’accueil fournis par Stash. Il ne lance aucune analyse, ne modifie aucune fiche et ne calcule aucun classement.

Dans Paramètres → Plugins → Stash Ember, choisir les options souhaitées puis actualiser la page.

- **Grille compacte** affiche cinq scènes par ligne dès 1 350 px au zoom par défaut.
- **En-têtes sobres** masque les bannières.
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

Pour un accueil personnalisé et une barre épurée, commencer par Discovery et Custom Links. Ajouter les autres selon les besoins. Chaque extension s’installe séparément et conserve ses réglages et ses propres dépendances. Les catégories et les épingles sont enregistrées par Custom Links dans le navigateur.

## Bannières et catégories

Sur une fiche studio ou artiste, ouvrir **Bannière**. Importer un JPEG, PNG, GIF ou WebP de 8 Mo maximum ou prévisualiser une URL HTTPS directe. Si Stash propose TPDB ou StashDB, cliquer sur la source pour rechercher les images disponibles. Seuls les résultats correspondants sont proposés. Un studio peut fournir uniquement son logo. Choisir **Enregistrer** ou revenir à **Mosaïque de scènes** pour afficher jusqu’à douze vignettes associées. Ce fond peut contenir des images explicites. Activer les en-têtes sobres pour le masquer.

Les tags restent des tags dans Stash. Dans **Catégories**, ouvrir une fiche puis **Choisir la couverture** pour personnaliser son illustration graphique. La protection concerne les cartes et bannières de catégories, pas les scènes de la page. Les images sont partagées entre tous les utilisateurs de cette instance. Sauvegarder stash-ember-art.sqlite dans le dossier parent du plugin, accessible en écriture. Le navigateur importe les octets du lien sur le serveur. Si le site bloque la copie, utiliser un fichier local. Pour récupérer une image de la 0.5.0, ouvrir la fiche depuis le navigateur initial, choisir « Aperçu de l’ancienne image locale » puis « Enregistrer ». Cette option apparaît si la couverture serveur est vide. Une réinitialisation est partagée.

## Découverte et lecture

Avec Discovery, **À la une** reprend la sélection mixte de l’accueil. À partir de Discovery 0.9.4, Ember demande jusqu’à 12 suggestions par section pour le profil actif. **Disposition native du lecteur** désactive cette extension du lecteur. Les compteurs des fiches viennent de Stash. Les raccourcis ouvrent Discovery filtré et la bibliothèque Insights. Custom Links active la deuxième barre de navigation avec menus illustrés sur ordinateur.

## Migrer depuis le thème personnalisé

Sauvegarder les champs CSS et JavaScript personnalisés et noter leurs états. Enlever uniquement les blocs Ember, y compris le correctif de menu éventuel. Si les repères sont présents, retirer chaque bloc de BEGIN Stash Ember à END Stash Ember inclus. Conserver les autres personnalisations. Activer le plugin puis actualiser la page. Ember détecte le menu repliable existant sur ordinateur. Le classement des extensions reste inchangé.

Pour revenir en arrière, désinstaller le plugin depuis sa source ou retirer uniquement le dossier dédié en cas d’installation manuelle. Recharger les plugins et actualiser la page. Restaurer les champs sauvegardés pour retrouver l’ancien thème.

[Tests locaux](../TESTS.md)
