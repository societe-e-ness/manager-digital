# Spec : Mise à jour de l'interface, intégrer les maquettes dans le client existant

Vocabulaire : [GLOSSARY.md](../../GLOSSARY.md). Décisions structurantes : [ADR 0001](../adr/0001-sso-pour-tous-lien-magique-en-secours.md), [ADR 0002](../adr/0002-oauth-pour-le-plugin-wp.md), [ADR 0003](../adr/0003-l-agence-cree-les-utilisateurs.md). Branche : `feature/front_update`. Suivi : [#37](https://github.com/societe-e-ness/manager-digital/issues/37).

**Status:** ready-for-agent

## Problem Statement

Le Manager Digital fonctionne, mais son interface ne ressemble pas à l'application qu'on veut montrer aux Clients. Les écrans ont été construits ticket par ticket, chacun dans son style, sans menu commun ni mise en page cohérente :

- l'accueil n'est pas un tableau de bord. Un Utilisateur ne voit ni le Site sur lequel il travaille, ni l'état de ses Ressources, ni ce qui arrive bientôt ;
- passer d'un Site à l'autre ou d'un espace à l'autre n'est pas naturel. Il n'y a pas de navigation persistante ;
- l'Administration tient sur une seule longue page. Retrouver un Client, voir ses Sites, ses Utilisateurs et leurs droits demande de faire défiler et de déplier ;
- les pages de connexion et d'autorisation du Plugin WP n'ont pas d'identité visuelle et ne guident pas vers le SSO ;
- des maquettes (Main.html, Admin.html, AdminClient.html) décrivent l'interface cible. Elles supposent cependant des données que le back ne fournit pas encore : Publications lisibles depuis l'application, Packs par Site, date de dernier accès, etc.

## Solution

On insère les maquettes dans le client existant, page par page, sans changer d'architecture front, sans toucher à l'authentification (cookie de session) et en gardant les routes actuelles. Seul Tailwind est ajouté, sans son reset global, pour que les pages pas encore reprises gardent leur rendu.

- **Une coquille commune** entoure toutes les pages connectées :
  - un menu latéral avec le choix du Site, les espaces du Pilotage et l'Administration pour les Utilisateurs agence ;
  - un pied de menu avec l'Utilisateur connecté et la déconnexion ;
  - sous 768 px, une barre en haut et un menu plein écran.
- **L'accueil devient un tableau de bord du Site choisi** : indicateurs, Ressources du Site et leur état, accès aux autres espaces.
- **L'Administration est découpée** :
  - une liste des Clients cherchable et filtrable ;
  - une fiche par Client : informations, Sites et Fonctionnalités du Site, Utilisateurs et leurs droits, zone de suppression ;
  - une page Équipe agence.

  Les formulaires s'ouvrent dans des panneaux latéraux. Les suppressions passent par une confirmation centrée.
- **La page Réseaux sociaux** suit le Site choisi dans le menu. Elle reprend la structure de la maquette (onglets Publications, Calendrier, Comptes connectés), mais seul « Comptes connectés » est branché : Intégrations Meta du Client, Ressources et leur rattachement aux Sites.
- **Connexion et autorisation du Plugin WP** prennent le même style. Le SSO est mis en avant et le lien magique reste le recours (ADR 0001).
- **Ce que le back ne fournit pas encore reste visible**, marqué « Bientôt » ou « Disponible prochainement », jamais simulé avec de fausses données.

## User Stories

### Coquille et navigation

1. En tant qu'Utilisateur, je veux un menu latéral présent sur toutes les pages connectées, pour me repérer et changer d'espace sans revenir à l'accueil.
2. En tant qu'Utilisateur rattaché à plusieurs Sites, je veux choisir le Site sur lequel je travaille depuis le menu, pour que le tableau de bord et les liens portent sur ce Site.
3. En tant qu'Utilisateur, je veux que le dernier Site choisi soit retrouvé à ma prochaine visite, pour ne pas le resélectionner à chaque fois.
4. En tant qu'Utilisateur, je veux voir le nom du Client à côté du domaine de chaque Site dans le choix du Site, pour distinguer des Sites proches.
5. En tant qu'Utilisateur, je veux un lien « Tableau de bord » dans le menu, pour revenir à l'accueil du Site.
6. En tant qu'Utilisateur, je veux un lien « Réseaux sociaux » qui ouvre l'espace du Client du Site choisi, pour gérer ses Intégrations et ses Ressources.
7. En tant qu'Utilisateur, je veux voir les espaces à venir (Avis, Statistiques, Campagnes) marqués « Bientôt » et non cliquables, pour savoir ce qui arrive sans tomber sur une page vide.
8. En tant qu'Utilisateur agence, je veux un lien « Administration » dans le menu, pour gérer les Clients.
9. En tant qu'Utilisateur client, je ne veux pas voir le lien « Administration », pour ne pas être orienté vers un espace qui ne me concerne pas.
10. En tant qu'Utilisateur, je veux voir mon nom et mon e-mail en bas du menu et pouvoir me déconnecter, pour savoir avec quel compte je travaille.
11. En tant qu'Utilisateur sur téléphone, je veux une barre en haut avec un bouton qui ouvre le menu en plein écran, pour naviguer sur un petit écran.
12. En tant qu'Utilisateur sur téléphone, je veux que le menu se ferme quand je choisis une page, pour voir tout de suite la page demandée.
13. En tant qu'Utilisateur non connecté qui ouvre une page protégée, je veux être renvoyé vers la connexion puis ramené sur cette page, pour reprendre où j'en étais.
14. En tant qu'Utilisateur non connecté qui ouvre l'accueil, je veux arriver sur la connexion sans paramètre de retour superflu, puisque la connexion ramène à l'accueil par défaut.
15. En tant qu'Utilisateur rattaché à aucun Site, je veux un message clair à la place du tableau de bord, pour comprendre que je dois contacter l'agence.

### Tableau de bord

16. En tant qu'Utilisateur, je veux voir le domaine du Site et le nom de son Client en tête de l'accueil, pour savoir sur quoi porte le tableau de bord.
17. En tant qu'Utilisateur, je veux un indicateur du nombre de Ressources connectées au Site, pour savoir d'un coup d'œil si la Diffusion est possible.
18. En tant qu'Utilisateur, je veux voir les indicateurs de Publications marqués « Disponible prochainement » plutôt qu'un chiffre inventé, pour ne pas être induit en erreur.
19. En tant qu'Utilisateur, je veux voir la liste des Ressources attendues pour le Site (page Facebook, compte Instagram), chacune avec son état (active, à reconnecter, non connectée), pour savoir quoi réparer.
20. En tant qu'Utilisateur, je veux un lien « Connecter » sur une Ressource non connectée, qui m'emmène vers les Réseaux sociaux, pour la brancher.
21. En tant qu'Utilisateur, je veux voir LinkedIn annoncé « Bientôt », pour savoir qu'il est prévu.
22. En tant qu'Utilisateur, je veux voir le bouton « Nouvelle publication » désactivé et marqué « Bientôt », pour comprendre que la rédaction depuis l'application arrive plus tard (elle se fait aujourd'hui dans le Plugin WP).
23. En tant qu'Utilisateur, je veux voir une zone « À venir » qui annonce le suivi des Publications programmées, pour savoir que cette vue est prévue.
24. En tant qu'Utilisateur, je veux voir les autres espaces du Manager Digital présentés en bas de l'accueil, avec le même état que dans le menu, pour découvrir l'offre.
25. En tant qu'Utilisateur, je veux voir un message d'erreur dans la carte des Ressources si leur chargement échoue, sans que le reste du tableau de bord disparaisse.

### Administration : liste des Clients

26. En tant qu'Utilisateur agence, je veux que « Administration » mène directement à la liste des Clients, pour commencer par l'écran le plus utilisé.
27. En tant qu'Utilisateur agence, je veux des onglets Clients, Équipe agence et « Rôles et modules » (marqué « Bientôt »), pour passer d'une partie de l'Administration à l'autre.
28. En tant qu'Utilisateur agence, je veux voir le nombre de Clients dans l'en-tête, pour avoir une vue d'ensemble.
29. En tant qu'Utilisateur agence, je veux un tableau des Clients avec leur contact, leurs Sites, leur nombre d'Utilisateurs, les Fonctionnalités ouvertes sur leurs Sites et leur date de création, pour comparer les Clients.
30. En tant qu'Utilisateur agence, je veux chercher un Client par son nom, son SIRET (espaces ignorés) ou le domaine ou le nom d'un de ses Sites, pour le retrouver vite.
31. En tant qu'Utilisateur agence, je veux filtrer les Clients selon une Fonctionnalité ouverte sur leurs Sites, pour voir qui en dispose.
32. En tant qu'Utilisateur agence, je veux un squelette de chargement puis un message adapté quand il n'y a aucun Client ou aucun résultat, pour ne pas confondre attente et liste vide.
33. En tant qu'Utilisateur agence, je veux ouvrir la fiche d'un Client en cliquant sur sa ligne, pour le gérer.
34. En tant qu'Utilisateur agence, je veux créer un Client depuis un panneau latéral (nom, contact, adresse, SIRET), pour ne pas quitter la liste.
35. En tant qu'Utilisateur agence, je veux que le SIRET soit refusé avant l'envoi s'il ne fait pas 14 chiffres, pour corriger la saisie tout de suite.
36. En tant qu'Utilisateur agence, je veux voir l'option « envoyer un lien au contact » présente mais désactivée (« bientôt ») à la création, pour savoir qu'elle est prévue.
37. En tant qu'Utilisateur agence, je veux un message de confirmation éphémère après la création d'un Client, et la liste rechargée, pour savoir que c'est fait.

### Administration : fiche d'un Client

38. En tant qu'Utilisateur agence, je veux un fil d'Ariane vers la liste des Clients, pour y revenir.
39. En tant qu'Utilisateur agence, je veux voir les informations du Client (contact, adresse, SIRET formaté, date de création), pour les vérifier.
40. En tant qu'Utilisateur agence, je veux modifier les informations du Client dans un panneau latéral, pour les tenir à jour.
41. En tant qu'Utilisateur agence, je veux voir les Sites du Client avec, pour chacun, les Fonctionnalités du Site cochées ou non, pour savoir ce qui est ouvert.
42. En tant qu'Utilisateur agence, je veux ouvrir ou fermer une Fonctionnalité du Site d'un clic, avec un retour immédiat annulé si l'enregistrement échoue, pour ajuster sans formulaire.
43. En tant qu'Utilisateur agence, je veux ajouter un Site (domaine, nom, description, Fonctionnalités du Site) dans un panneau latéral, pour équiper le Client.
44. En tant qu'Utilisateur agence, je veux modifier le nom et la description d'un Site, mais pas son domaine, pour que le Plugin WP retrouve toujours son Site.
45. En tant qu'Utilisateur agence, je veux supprimer un Site en tapant son domaine, après avoir lu les conséquences (Plugin WP déconnecté, historique des Publications supprimé, Ressources détachées, Packs et surcharges du Site supprimés), pour ne pas supprimer par erreur.
46. En tant qu'Utilisateur agence, je veux un tableau des Utilisateurs client du Client avec leur état de connexion, leurs surcharges sur les Sites et leur accès (actif ou désactivé), pour savoir qui peut faire quoi.
47. En tant qu'Utilisateur agence, je veux voir la colonne Pack marquée « Bientôt », pour savoir que l'attribution de Packs depuis l'interface arrive.
48. En tant qu'Utilisateur agence, je veux inviter un Utilisateur client depuis la fiche, puis voir le lien magique envoyé ou à copier, pour l'aider à se connecter la première fois.
49. En tant qu'Utilisateur agence, je veux ouvrir le panneau d'un Utilisateur client pour lui renvoyer un lien, le désactiver ou le réactiver, ou le retirer du Client, pour gérer son accès.
50. En tant qu'Utilisateur agence, je veux régler dans ce panneau, Site par Site, les Fonctionnalités accordées à l'Utilisateur client, limitées aux Fonctionnalités du Site, pour lui donner exactement les droits voulus.
51. En tant qu'Utilisateur agence, je veux supprimer un Client depuis une zone de danger, en tapant son nom exact, après avoir lu que ses Intégrations et l'accès de ses Utilisateurs client disparaissent et que ses Sites doivent être supprimés avant, pour ne rien perdre par erreur.
52. En tant qu'Utilisateur agence, je veux être ramené sur la liste avec un message de confirmation après la suppression d'un Client, pour savoir que c'est fait.
53. En tant qu'Utilisateur agence, je veux voir l'erreur du serveur dans le panneau ou la confirmation concernés, sans perdre ma saisie, pour corriger et réessayer.

### Administration : équipe agence

54. En tant qu'Utilisateur agence, je veux voir la liste des Utilisateurs agence avec leur état de connexion et leur accès, pour connaître l'équipe.
55. En tant qu'Utilisateur agence, je veux inviter un collègue depuis un panneau latéral, puis voir le lien magique envoyé ou à copier, pour l'intégrer à l'équipe.
56. En tant qu'Utilisateur agence, je veux ouvrir le panneau d'un collègue pour lui renvoyer un lien, le désactiver ou le réactiver, pour gérer son accès.

### Connexion

57. En tant qu'Utilisateur, je veux une page de connexion centrée aux couleurs du Manager Digital, avec le SSO comme bouton principal, pour me connecter en un clic (ADR 0001).
58. En tant qu'Utilisateur dont le SSO ne répond pas, je veux afficher sur demande le formulaire de lien magique, pour me connecter quand même.
59. En tant qu'Utilisateur, je veux, après l'envoi d'un lien magique, un message neutre qui ne dit pas si l'e-mail est connu, et un bouton pour renvoyer un lien, pour ne pas rester bloqué.
60. En tant qu'Utilisateur qui ouvre un lien magique, je veux voir « Connexion en cours… » pendant la vérification, puis arriver sur la page demandée, pour savoir que ça avance.
61. En tant qu'Utilisateur dont le lien magique a expiré ou dont l'accès est désactivé, je veux un message explicite et le formulaire de lien magique déjà ouvert, pour en redemander un.
62. En tant qu'Utilisateur, je veux être ramené sur une page interne seulement, jamais sur une adresse externe passée en paramètre de retour, pour que la connexion ne serve pas à me rediriger ailleurs.
63. En tant qu'Utilisateur, je veux un lien vers la politique de confidentialité depuis la page de connexion, pour savoir comment mes données sont traitées.

### Autorisation du Plugin WP

64. En tant qu'Utilisateur qui relie un Plugin WP, je veux une page d'autorisation dans le même style que la connexion, pour reconnaître le Manager Digital.
65. En tant qu'Utilisateur qui relie un Plugin WP, je veux choisir le Site à autoriser parmi des cartes, pour éviter de relier le mauvais Site.
66. En tant qu'Utilisateur, je veux pouvoir refuser ou autoriser explicitement, pour garder la main sur ce que le Plugin WP peut faire (ADR 0002).
67. En tant qu'Utilisateur, je veux un message clair si la demande d'autorisation est invalide ou si aucun de mes Sites ne correspond, pour comprendre pourquoi je ne peux pas continuer.

### Réseaux sociaux

68. En tant qu'Utilisateur, je veux que la page Réseaux sociaux porte sur le Client du Site choisi dans le menu, et qu'elle change avec lui, pour ne pas avoir à choisir le Client une seconde fois.
69. En tant qu'Utilisateur, je veux voir le nom du Client et le domaine du Site en tête de la page, pour savoir sur quoi je travaille.
70. En tant qu'Utilisateur, je veux voir les onglets Publications et Calendrier marqués « Bientôt » et non cliquables, et le bouton « Nouvelle publication » désactivé, pour savoir ce qui arrive.
71. En tant qu'Utilisateur, je veux voir les Intégrations Meta du Client, avec la personne qui a connecté chaque compte, le nombre de Ressources atteintes et leur statut (active, expirée, révoquée), pour savoir lesquelles fonctionnent.
72. En tant qu'Utilisateur, je veux connecter un compte Meta depuis la page, puis y revenir avec un message de confirmation ou d'erreur, pour brancher les réseaux du Client.
73. En tant qu'Utilisateur agence, je veux qu'au retour de Meta le menu passe sur un Site du Client pour lequel j'ai connecté le compte, pour voir tout de suite le résultat.
74. En tant qu'Utilisateur, je veux actualiser la liste des Ressources d'une Intégration, pour voir une page créée chez Meta depuis la connexion.
75. En tant qu'Utilisateur, je veux déconnecter une Intégration après une confirmation qui en explique la conséquence, pour ne pas couper la Diffusion par erreur.
76. En tant qu'Utilisateur client, je ne veux voir « Déconnecter » que sur les comptes que j'ai connectés moi-même, puisque le serveur refuse les autres.
77. En tant qu'Utilisateur, je veux voir les Ressources du Client avec leur réseau, leur Site de rattachement et leur état (active, à reconnecter), pour savoir où les Actualités seront diffusées.
78. En tant qu'Utilisateur, je veux rattacher une Ressource libre à un Site du Client, ou la détacher, pour choisir où ses Actualités sont diffusées.
79. En tant qu'Utilisateur, je veux voir une Ressource rattachée à un autre Client marquée comme telle, sans action possible, pour comprendre pourquoi je ne peux pas la rattacher.

### Pages pas encore reprises

80. En tant qu'Utilisateur, je veux que la page de confidentialité garde son rendu actuel, pour qu'elle reste lisible pendant la reprise.

## Implementation Decisions

- **Pas d'architecture front nouvelle.** Pas de bibliothèque de composants, de gestion de cache de requêtes, de bibliothèque de formulaires, de validation de schéma ni de client généré, contrairement au brief. Le découpage reste à plat. Le refactoring est prévu plus tard.
- **Tailwind v4 est la seule dépendance ajoutée** (version exacte, plugin Vite). Il est importé **sans son reset global** (preflight), pour ne pas modifier les pages pas encore reprises. Il faudra l'ajouter quand toutes les pages seront reprises. Les couleurs et la police (Inter) sont des jetons de thème ; quelques styles de base (fond de page, `box-sizing`) les remplacent en attendant.
- **Authentification inchangée.** Cookie de session, même sur toutes les requêtes, redirection vers la connexion avec un paramètre de retour sur une réponse 401. Le paramètre de retour n'accepte que des chemins internes.
- **Routes inchangées.** Une route parente sans chemin porte la coquille et contient l'accueil, les Réseaux sociaux et l'Administration (liste, fiche d'un Client, équipe agence). « Administration » seul redirige vers la liste des Clients. La connexion, l'autorisation du Plugin WP et la confidentialité restent hors de la coquille. Seule nouvelle URL : la fiche d'un Client, imbriquée sous la liste des Clients.
- **La coquille fournit un contexte partagé** aux pages enfants : l'Utilisateur connecté, ses Sites (Site, domaine, Client) et le Site choisi. Elle le construit à partir de l'Utilisateur connecté et des Clients de l'Utilisateur. Le dernier Site choisi est mémorisé dans le navigateur.
- **Un point unique décide de l'état d'un espace du Pilotage** dans le menu et sur l'accueil : actif, « Bientôt » ou masqué. Aujourd'hui seuls les Réseaux sociaux sont actifs. Brancher un espace revient à changer cet état.
- **Le tableau de bord lit les Ressources du Client** depuis la route des Intégrations existante et garde celles du Site choisi. Les indicateurs de Publications ne sont pas calculés : les Publications ne sont lisibles qu'à travers le Plugin WP, pas avec la session.
- **La page Réseaux sociaux suit le Site choisi dans le menu.** Elle n'a plus son propre choix de Client, et le lien du menu ne porte plus de paramètre. La coquille expose le choix du Site aux pages. Au retour de Meta, le serveur renvoie sur la page avec le Client concerné : la page fait passer le menu sur un Site de ce Client, puis retire ces paramètres de l'URL, pour que le message ne revienne pas à l'actualisation.
- **Seul l'onglet « Comptes connectés » est branché**, sur les routes existantes des Intégrations : liste des Intégrations et des Ressources du Client, connexion Meta, actualisation, rattachement et détachement d'une Ressource, déconnexion. La déconnexion passe par une confirmation centrée, à la place de la boîte de dialogue du navigateur. Les onglets Publications et Calendrier restent « Bientôt » (voir #40).
- **L'Administration utilise uniquement les routes existantes.** Liste des Clients avec leurs Sites, Utilisateurs et droits ; création, modification et suppression des Clients et des Sites ; Fonctionnalités ; Invitation d'un Utilisateur client ou d'un Utilisateur agence ; droits par Site ; retrait d'un Client ; renvoi du lien magique ; désactivation et réactivation. La fiche d'un Client relit toute la liste et y prend le Client, car il n'existe pas de route pour un seul Client.
- **L'ouverture d'une Fonctionnalité du Site est optimiste.** L'interface change aussitôt, puis revient en arrière avec un message si le serveur refuse.
- **Panneaux et confirmations** utilisent l'élément `dialog` natif (fond, touche Échap, focus), sans bibliothèque. Les suppressions exigent de taper un mot exact : le nom du Client ou le domaine du Site.
- **Briques partagées de l'Administration.** Un module commun regroupe :
  - les appels au serveur et la traduction des erreurs en messages ;
  - les mises en forme (date française, SIRET, initiales, pluriels) ;
  - les classes de style ;
  - les éléments réutilisés : en-tête à onglets, message, toast, pastilles, avatar, panneau, formulaires Client et Invitation, confirmation de suppression, lien envoyé.

  La carte d'authentification et l'indicateur de chargement sont partagés entre la connexion et l'autorisation du Plugin WP.
- **Ce qui n'existe pas côté back est affiché comme à venir, jamais simulé :**
  - indicateurs de Publications et suivi des Publications programmées ;
  - onglets Publications et Calendrier de la page Réseaux sociaux, et la pastille d'échecs du menu ;
  - LinkedIn ;
  - rédaction depuis l'application ;
  - Packs et onglet de gestion des Packs ;
  - envoi d'un lien au contact à la création d'un Client ;
  - espaces Avis, Statistiques et Campagnes.
- **Routes manquantes côté back**, à traiter dans des issues séparées :
  - Publications d'un Site lisibles et relançables avec la session (onglet Publications, indicateurs, pastille d'échecs du menu) : #40 ;
  - Fonctionnalités de l'Utilisateur connecté sur un Site, pour adapter l'interface à ses droits ;
  - Packs par Site et leur attribution ;
  - date de dernier accès d'un Utilisateur ;
  - envoi du lien au contact à la création d'un Client ;
  - en option, la lecture d'un seul Client.
- **Libellés et glossaire.** La spec emploie le vocabulaire du glossaire. Les maquettes, et donc l'interface, emploient encore « modules » pour Fonctionnalité, « Rôle » pour Pack et « Comptes connectés » pour Ressources. Ces libellés restent tels quels pour l'instant ; l'alignement sera décidé plus tard.

## Testing Decisions

- **Un bon test vérifie ce que voit et fait l'Utilisateur dans l'application réelle**, pas l'agencement interne des composants. La seule frontière retenue est l'application dans le navigateur, branchée au vrai serveur.
- **Vérification automatique** : le build du client (contrôle des types puis build Vite) doit passer.
- **Recette manuelle**, à dérouler sur la branche avant fusion, en Utilisateur agence puis en Utilisateur client, sur grand écran puis sous 768 px :
  1. Accès sans session à une page protégée → connexion, puis retour sur cette page. Accès sans session à l'accueil → connexion sans paramètre de retour.
  2. Connexion SSO. Puis lien magique : envoi, message neutre, renvoi, ouverture du lien, lien expiré, Utilisateur désactivé.
  3. Autorisation du Plugin WP : choix du Site, refus, autorisation, demande invalide.
  4. Coquille : choix du Site conservé après rechargement ; « Administration » absente pour un Utilisateur client ; espaces « Bientôt » non cliquables ; menu mobile ; déconnexion.
  5. Accueil : Ressources du Site avec leurs états, lien « Connecter », indicateurs « Disponible prochainement », Utilisateur sans Site.
  6. Liste des Clients : recherche (nom, SIRET avec espaces, domaine), filtre par Fonctionnalité, liste vide, création avec SIRET invalide puis valide.
  7. Fiche d'un Client :
     - modification du Client ;
     - ouverture et fermeture d'une Fonctionnalité du Site, y compris un refus du serveur ;
     - ajout, modification et suppression d'un Site ;
     - Invitation d'un Utilisateur client ;
     - droits par Site ;
     - renvoi du lien, désactivation, réactivation, retrait ;
     - suppression d'un Client avec des Sites (refus), puis sans Site (retour sur la liste avec un message).
  8. Équipe agence : Invitation d'un collègue, renvoi du lien, désactivation, réactivation.
  9. Réseaux sociaux :
     - la page suit le Site choisi dans le menu, et change avec lui ;
     - connexion d'un compte Meta, retour avec message, menu passé sur un Site du Client, URL nettoyée ;
     - refus du consentement chez Meta : message d'erreur ;
     - actualisation, rattachement et détachement d'une Ressource, déconnexion avec confirmation ;
     - en Utilisateur client : « Déconnecter » absent sur le compte d'une autre personne ;
     - Utilisateur sans le droit de gérer les réseaux sociaux : message explicite.
  10. Page de confidentialité : rendu inchangé.
- **Côté serveur, rien n'est ajouté.** Les routes utilisées sont déjà couvertes par les tests e2e du serveur (Administration des Clients, des Sites, des Utilisateurs et de leurs droits, désactivation, authentification, Clients de l'Utilisateur, Intégrations). Ils restent le filet de sécurité de cette issue.
- **Prior art** : aucun test front n'existe dans le dépôt. Les tests e2e du serveur servent de modèle pour décrire des parcours de bout en bout.

## Out of Scope

- Les onglets Publications et Calendrier de la page Réseaux sociaux, qui attendent #40 côté serveur, et la page de confidentialité.
- Toute route ou modification côté back, y compris les routes manquantes listées plus haut.
- L'outillage de test du front (Playwright, Vitest ou autre) : il sera décidé avec le futur découpage du front.
- L'architecture front du brief (bibliothèque de composants, cache de requêtes, formulaires, validation, client généré, Swagger) et le refactoring de la structure à plat.
- L'alignement des libellés de l'interface sur le glossaire.
- Le reset global de Tailwind, à activer quand toutes les pages seront reprises.
- La migration des tickets `.scratch/` vers GitHub.

## Further Notes

- Le brief manque parfois de contexte. En cas de doute, la règle est : intégrer ce que le back permet, annoncer le reste comme « Bientôt » ou « Disponible prochainement ».
- L'essentiel est déjà réalisé sur la branche. Le premier commit couvre la coquille, l'accueil et l'Administration ; la connexion, l'autorisation du Plugin WP et la redirection sans session sont en cours. Il reste la recette manuelle ci-dessus.
