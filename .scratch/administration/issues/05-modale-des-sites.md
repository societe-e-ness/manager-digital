# 05: Une modale pour chaque Site

**What to build:** Dans l'Administration, la carte d'un Client devient plus légère : ses Sites n'y sont plus qu'une liste de lignes cliquables, avec leur nom et leur domaine. Un clic sur un Site ouvre une modale qui montre tout le Site (nom, domaine, description, Fonctionnalités du Site), et depuis laquelle on le modifie ou on le supprime. Aujourd'hui, la description, les Fonctionnalités et les boutons de chaque Site s'empilent dans la carte, et les formulaires s'y ouvrent.

**Blocked by:** 04 (Modifier et supprimer un Site)

Décisions (2026-12-04) :
- **Front seulement** : aucune route ni aucun comportement de l'API ne change. Les règles et les erreurs restent celles des tickets 03 et 04.
- **Carte du Client** : chaque Site est une ligne cliquable (un `<button>`, accessible au clavier) qui montre son nom et son domaine. La description, les étiquettes de Fonctionnalités et les boutons « Modifier » / « Supprimer » quittent la carte.
- **La modale** : l'élément natif `<dialog>` ouvert par `showModal()`, sans bibliothèque. Il apporte le fond assombri, la fermeture par Échap et le focus gardé dans la modale. Elle se ferme aussi par un bouton « Fermer » et par un clic sur le fond.
- **Contenu de la modale**, trois états :
  - la consultation : nom, domaine, description, Fonctionnalités du Site, et les boutons « Modifier » et « Supprimer » ;
  - la modification : le formulaire du Site, pré-rempli, avec le domaine grisé ;
  - la suppression : l'encadré des conséquences et le mot de confirmation du ticket 04.
- **Après une modification ou une suppression réussie**, la modale se ferme, la liste est rechargée et le message de succès s'affiche en haut de la page. Une erreur s'affiche dans la modale, qui reste ouverte.
- **« Ajouter un Site »** s'ouvre aussi dans la modale : la carte ne contient plus aucun formulaire de Site.
- **« Annuler »** dans la modification ou la suppression ramène à la consultation du Site ; dans l'ajout, il ferme la modale.
- **Contraintes** : celles de l'Administration, à savoir un minimum d'UI, aucune nouvelle dépendance et quelques règles CSS `rs-` pour la modale.

**Status:** done

**Front**
- [x] La carte d'un Client ne montre de ses Sites que leur nom et leur domaine, sur des lignes cliquables
- [x] Un clic sur un Site ouvre sa modale, qui montre sa description et ses Fonctionnalités du Site
- [x] On modifie le Site depuis la modale (domaine grisé), et la carte se met à jour sans recharger la page
- [x] On supprime le Site depuis la modale, après la liste des conséquences et le mot de confirmation
- [x] La modale se ferme par Échap, par « Fermer » et par un clic sur le fond, et une erreur de l'API s'affiche dedans
- [x] La page est recettée à la main (le front n'a pas d'outil de test)

> Vérifié par la compilation (`tsc -b`), le build (`vite build`) et une recette dans le navigateur sur la base de dev locale (2026-12-04).
> Un clic ne ferme la modale que s'il a commencé sur le fond : une sélection de texte qui déborde du cadre ne la ferme pas.
