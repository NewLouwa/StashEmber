# Stash Ember 0.10.0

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

<table>
<tr>
<td width="50%"><strong>Studios</strong><br><a href="../captures/0.7.2/fr-studios.png"><img src="../captures/0.7.2/fr-studios.png" alt="Studios" width="100%"></a></td>
<td width="50%"><strong>Artistes</strong><br><a href="../captures/0.7.2/fr-performers.png"><img src="../captures/0.7.2/fr-performers.png" alt="Artistes" width="100%"></a></td>
</tr>
<tr>
<td width="50%"><strong>Catégories</strong><br><a href="../captures/0.7.2/fr-categories.png"><img src="../captures/0.7.2/fr-categories.png" alt="Catégories" width="100%"></a></td>
<td width="50%"><strong>Mode film avec Movies Toolkit</strong><br><a href="../captures/0.7.2/fr-movie.png"><img src="../captures/0.7.2/fr-movie.png" alt="Mode film avec Movies Toolkit" width="100%"></a></td>
</tr>
</table>

Cliquez sur une capture pour l’agrandir. La démo utilise Stash 0.32.1 dans Docker avec Custom Links et Giffy. Le mode film utilise aussi Movies Toolkit pour enchaîner les cinq scènes de la file. Les paysages, les profils et l’historique sont fictifs.

## Installation

1. Dans **Paramètres → Plugins**, ajoutez la source [Stash-Plugins](https://newlouwa.github.io/Stash-Plugins/index.yml) une seule fois. Si vous passez d’une installation manuelle au catalogue, retirez d’abord la copie manuelle d’Ember.
2. Dans **Plugins disponibles**, installez **Stash Ember**, puis actualisez le navigateur. Utilisez cette même source pour les mises à jour.

### Plugins recommandés

**Commencez par Stash Discovery et Stash Custom Links** pour personnaliser l’accueil et la navigation. Ember fonctionne seul. Installez séparément les extensions qui correspondent à votre usage.

| Plugin | Ce qu’il apporte |
|---|---|
| **Stash Discovery** | Sélection « À la une », vidéos similaires et recommandations selon le profil actif. Utilisez la version 0.9.4 ou ultérieure pour les deux listes du lecteur. |
| **Stash Custom Links** | Menus illustrés et raccourcis épinglés comme sur les captures. Les épingles et catégories sont enregistrées dans le navigateur. |
| **Movies Toolkit** | Pour reproduire le mode film, ouvrez un film avec des scènes numérotées et choisissez **Lire le film**. Movies Toolkit pilote la lecture continue et Ember affiche la file. |
| **Better Tag** | Filtres avancés et catégories sous le lecteur. |
| **BetterPlayer** | Sélection des pistes audio et des sous-titres. |
| **Insights** | Statistiques de visionnage, calendrier et tendances si cette extension est disponible dans vos sources. |

Selon votre bibliothèque, ajoutez **Giffy** pour les GIF et WebM, **Stash Audio** pour la musique, **Storage Bar** pour l’espace disque, **Partial Duplicate Checker** pour les doublons ou **Photo Review** pour le tri des images. **Video Uploader** est en développement et reste réservé aux essais isolés.

### Installation manuelle et prérequis

- **ZIP de secours.** Extraire [le ZIP du plugin](../packages/stash-ember-0.10.0.zip) dans un sous-dossier stash-ember du répertoire des plugins de Stash. Le YAML, le CSS, artwork.py et le JavaScript doivent être côte à côte. Dans Paramètres → Plugins, recharger les plugins puis actualiser le navigateur.

Sur l’accueil, la recherche ouvre `/scenes`. Sur une page de liste, la barre du haut cherche uniquement dans cette liste et remplace le champ de Stash. Sur une fiche artiste, studio ou catégorie, elle cherche dans l’onglet ouvert. Sur téléphone, la loupe ouvre la barre. Sur tablette, la loupe apparaît hors des listes et chaque liste garde le champ de Stash. La touche `/` donne accès à la recherche sur toute page où la barre ou sa loupe est visible. Ember suppose que Stash est servi à la racine du site. Les couvertures partagées nécessitent Python 3 avec SQLite sur le serveur Stash.

## Revue des studios

Ouvre **Studios → Revue des studios**. Les studios sans logo affichent les captures de leurs scènes. Pour une seule scène, Ember essaie quatre images du survol vidéo. Sans capture exploitable, l’icône reste visible. Ces aperçus peuvent montrer du contenu explicite.

Vérifie les propositions de noms et d’alias. Confirmer un portrait le copie comme logo du studio pour tous. Garder l’aperçu enregistre la décision sur le serveur sans modifier la fiche. Les suggestions externes nécessitent des données préparées séparément sur le serveur. Le thème ne recherche aucun nom en ligne.

## Lire un artiste

Choisis **Tout lire** sur la page d’un artiste. Ses vidéos s’enchaînent, de la plus récente à la plus ancienne. Utilise **Précédente** et **Suivante** sous la vidéo ou dans le lecteur, ou choisis une vidéo dans la liste à côté. **Quitter la liste** garde la vidéo en cours et rétablit les recommandations. La disposition native du lecteur masque la liste, mais suivant et précédent fonctionnent toujours.

## Mode film

Le lecteur intégré de Movie Splitter reprend les couleurs d’Ember si sa version reconnaît le thème. La fenêtre autonome conserve son apparence.

Avec Movies Toolkit, choisir **Lire le film** sur une fiche de film. Ember affiche les scènes dans l’ordre fourni par Movies Toolkit et indique la scène active. **Quitter le film** rétablit les recommandations habituelles. Le mode lecteur natif conserve l’affichage de Stash.

**Films similaires** ouvre les fiches des autres groupes. Ember compare la distribution, les studios et les catégories dans un échantillon de groupes récents. Le film actuel, les groupes sans scène et ceux qui partagent une de ses scènes sont exclus. Cette section reste masquée si aucun autre film ne correspond.

## Historique sur l’accueil

**Reprendre la lecture** affiche jusqu’à 12 scènes avec une position de reprise entre le début et 95 % de la vidéo, par dernière lecture. La barre orange indique la progression. **À revoir** propose jusqu’à 12 scènes déjà lues, notées au moins 4/5, sans reprise en cours. Elles redémarrent au début.

Ces rangées utilisent l’historique partagé de Stash. Elles sont indépendantes du profil Discovery et fonctionnent sans ce plugin. Pour les retirer, activez **Masquer l’historique sur l’accueil** dans les réglages Ember et actualisez la page. Les rangées vides sont masquées.

## Page de lecture

Sous le lecteur, les logos de studio presque carrés apparaissent dans un cercle. Les autres conservent un cadre rectangulaire adapté à leurs proportions.

Ouvre **Informations de la vidéo** sous le lecteur pour retrouver les onglets de Stash. Le panneau reste ouvert ou fermé d’une vidéo à l’autre dans le même onglet du navigateur, et les raccourcis d’onglets de Stash, comme `e` pour modifier, l’ouvrent. Survole une vidéo similaire ou recommandée pour lancer son aperçu muet. La miniature reste visible si l’extrait manque ou si la réduction des animations est activée.

Sur mobile, Movie Splitter regroupe la reprise, le brouillon et l’export dans **Actions**. Le bouton **Retour aux films** suit la langue du lecteur.

Les actions Partager et Chronologie accompagnent le studio. Les catégories sous les actions utilisent Better Tag si disponible. Le bouton + affiche les catégories restantes.

Discovery 0.9.4 classe les scènes similaires et les recommandations du profil. Activer « Deux sections Discovery sous le lecteur » pour déplacer la colonne de droite. Le mode lecteur natif laisse Discovery gérer sa grille. Sans Discovery, Ember propose des scènes du même studio ou du même artiste.

## Apparence

Ember fonctionne seul. Il réutilise les images, les filtres et les rangées d’accueil fournis par Stash. Il ne lance aucune analyse et ne calcule aucun classement. Une fiche studio n’est modifiée que si un portrait est confirmé dans la revue des studios.

Dans Paramètres → Plugins → Stash Ember, choisir les options souhaitées puis actualiser la page.

- **Grille compacte** affiche cinq scènes par ligne dès 1 350 px au zoom par défaut et deux par ligne sur téléphone.
- **En-têtes sobres** masque les bannières.
- **Masquer la recherche supplémentaire** conserve la recherche native.
- **Réduire les animations** désactive les transitions de survol ajoutées par Ember.

## Bannières et catégories

Sur une fiche studio ou artiste, ouvrir **Bannière**. Importer un JPEG, PNG, GIF ou WebP de 8 Mo maximum ou prévisualiser une URL HTTPS directe. Si Stash propose TPDB ou StashDB, cliquer sur la source pour rechercher les images disponibles. Seuls les résultats correspondants sont proposés. Un studio peut fournir uniquement son logo. Choisir **Enregistrer** ou revenir à **Mosaïque de scènes** pour afficher jusqu’à douze vignettes associées. Ce fond peut contenir des images explicites. Activer les en-têtes sobres pour le masquer.

Les tags restent des tags dans Stash. Dans **Catégories**, ouvrir une fiche puis **Choisir la couverture** pour personnaliser son illustration graphique. La protection concerne les cartes et bannières de catégories, pas les scènes de la page. Les images sont partagées entre tous les utilisateurs de cette instance. Sauvegarder stash-ember-art.sqlite dans le dossier parent du plugin, accessible en écriture. Le navigateur copie l’image du lien sur le serveur. Utiliser un fichier local si le site n’autorise pas la copie (CORS) ou pour garder un GIF animé, car un GIF importé par lien devient une image fixe. Pour récupérer une image de la 0.5.0, ouvrir la fiche depuis le navigateur initial, choisir « Aperçu de l’ancienne image locale » puis « Enregistrer ». Cette option apparaît si la couverture serveur est vide. Une réinitialisation est partagée : Ember demande donc confirmation avant de supprimer une image enregistrée. Un changement fait sur un autre appareil peut mettre une minute à apparaître.

## Découverte et lecture

Avec Discovery, **À la une** reprend la sélection mixte de l’accueil. À partir de Discovery 0.9.4, Ember demande jusqu’à 12 suggestions par section pour le profil actif. **Disposition native du lecteur** désactive cette extension du lecteur. Les compteurs des fiches viennent de Stash. Les raccourcis ouvrent Discovery filtré et la bibliothèque Insights. Custom Links active la deuxième barre de navigation avec menus illustrés sur ordinateur.

## Migrer depuis le thème personnalisé

Sauvegarder les champs CSS et JavaScript personnalisés et noter leurs états. Enlever uniquement les blocs Ember, y compris le correctif de menu éventuel. Si les repères sont présents, retirer chaque bloc de BEGIN Stash Ember à END Stash Ember inclus. Conserver les autres personnalisations. Activer le plugin puis actualiser la page. Ember détecte le menu repliable existant sur ordinateur. Le classement des extensions reste inchangé.

Pour revenir en arrière, désinstaller le plugin depuis sa source ou retirer uniquement le dossier dédié en cas d’installation manuelle. Recharger les plugins et actualiser la page. Restaurer les champs sauvegardés pour retrouver l’ancien thème.

[Tests locaux](../TESTS.md)
