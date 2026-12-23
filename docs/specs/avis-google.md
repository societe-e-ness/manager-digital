# Spec : Réputation et Avis Google

Vocabulaire : [GLOSSARY.md](../../GLOSSARY.md). Source : cahier des charges « Manager Digital IA », section « Réputation & avis Google — V1.1 — Prioritaire ». Décisions structurantes : [ADR 0001](../adr/0001-sso-pour-tous-lien-magique-en-secours.md) (lien à usage unique validé par POST, repris pour la validation par e-mail). Branche : `feature/avis-google`. Suivi : #46.

**Status:** needs-triage

## Problem Statement

Les Clients de l'agence reçoivent des Avis sur leurs fiches Google Business Profile. Y répondre prend du temps, demande de trouver le ton juste et se fait souvent tard, voire jamais. Un Avis resté sans réponse donne une mauvaise image, surtout quand il est négatif.

Aujourd'hui, le Manager Digital ne sait rien des fiches Google :

- il ne sait connecter que des comptes Meta, et ne connaît aucune Fiche Google ;
- il ne récupère aucun Avis ;
- il ne propose aucune aide pour rédiger une Réponse ;
- le Client n'a aucune vue d'ensemble de sa réputation Google, sauf en allant lui-même sur Google.

## Solution

Le Manager Digital récupère automatiquement les Avis des Fiches Google rattachées à un Site. Pour chaque Avis sans Réponse, l'IA propose trois Réponses suggérées, dont une recommandée. L'Utilisateur en choisit une, la modifie s'il le veut, et la publie sur Google en un clic.

Le Client est prévenu par e-mail quand un nouvel Avis arrive. L'e-mail contient la Réponse recommandée, et le Client peut la publier depuis l'e-mail, sans se connecter au Manager Digital.

Une vue synthétique montre la réputation Google du Site : note moyenne, nombre d'Avis, répartition par étoiles, évolution dans le temps, part des Avis qui ont une Réponse.

La connexion à Google reprend le modèle des Intégrations Meta : une personne autorise son compte Google, le Manager Digital inventorie les Fiches auxquelles ce compte a accès, puis un Utilisateur qui en a le droit rattache chaque Fiche à un Site.

## User Stories

### Connexion à Google et Fiches

1. En tant qu'Utilisateur agence, je veux connecter le compte Google de l'agence, pour remonter d'un coup les Fiches de tous les Clients que l'agence gère.
2. En tant qu'Utilisateur client, je veux connecter mon propre compte Google, pour être autonome quand l'agence ne gère pas ma Fiche.
3. En tant qu'utilisateur, je veux voir quelles Fiches mon compte Google a remontées, pour vérifier que la connexion a fonctionné.
4. En tant qu'utilisateur ayant le droit de gérer les Avis, je veux rattacher une Fiche à un Site, pour que ses Avis apparaissent sur ce Site.
5. En tant qu'utilisateur ayant ce même droit, je veux détacher une Fiche d'un Site, pour qu'elle n'y soit plus suivie.
6. En tant qu'Utilisateur client, je veux ne pouvoir rattacher des Fiches qu'aux Sites de mes propres Clients, pour ne pas toucher aux Sites des autres.
7. En tant qu'utilisateur, je veux qu'une Fiche connectée à la fois par l'agence et par moi n'apparaisse qu'une seule fois, pour ne pas suivre deux copies.
8. En tant qu'utilisateur, je veux que la récupération des Avis continue tant qu'au moins une Intégration Google donnant accès à la Fiche est active, pour ne pas dépendre du compte d'une seule personne.
9. En tant qu'utilisateur, je veux qu'une Intégration Google révoquée soit signalée comme telle, pour savoir qu'il faut la reconnecter.

### Consulter les Avis

10. En tant qu'utilisateur ayant le droit de consulter les Avis, je veux voir la liste des Avis du Site, du plus récent au plus ancien, pour savoir ce que disent mes clients.
11. En tant qu'utilisateur, je veux voir pour chaque Avis la note en étoiles, le texte, le nom de l'auteur, la date, la Fiche concernée et la Réponse éventuelle, pour le comprendre sans aller sur Google.
12. En tant qu'utilisateur, je veux filtrer les Avis sans Réponse, pour traiter d'abord ceux qui attendent.
13. En tant qu'utilisateur, je veux filtrer par nombre d'étoiles, pour repérer les Avis négatifs.
14. En tant qu'utilisateur, je veux que les nouveaux Avis apparaissent sans action de ma part, à une heure près, pour ne rien rater.
15. En tant qu'utilisateur, je veux qu'un Avis modifié ou supprimé par son auteur sur Google le soit aussi dans le Manager Digital, pour voir la même chose que sur Google.
16. En tant qu'Utilisateur client, je veux ne voir que les Avis des Sites de mes Clients, pour que les données des autres Clients restent invisibles.

### Vue synthétique

17. En tant qu'utilisateur, je veux voir la note moyenne et le nombre total d'Avis du Site, pour avoir une idée générale de ma réputation Google.
18. En tant qu'utilisateur, je veux voir la répartition des Avis par nombre d'étoiles, pour savoir d'où vient ma note.
19. En tant qu'utilisateur, je veux voir l'évolution de la note moyenne et du nombre d'Avis mois par mois, pour savoir si ma réputation progresse.
20. En tant qu'utilisateur, je veux voir la part des Avis qui ont une Réponse et le nombre d'Avis en attente, pour savoir où j'en suis.

### Répondre avec l'IA

21. En tant qu'utilisateur ayant le droit de répondre aux Avis, je veux que trois Réponses suggérées soient prêtes pour chaque Avis sans Réponse, dont une recommandée, pour choisir au lieu de rédiger.
22. En tant qu'utilisateur, je veux que les Réponses suggérées tiennent compte de la note, du texte de l'Avis et du nom de mon entreprise, pour qu'elles sonnent juste.
22 bis. En tant qu'utilisateur, je veux que les Réponses suggérées ne répètent pas celles déjà publiées sur ma Fiche, pour ne pas donner l'impression de répondre toujours la même chose.
22 ter. En tant qu'utilisateur, je veux que les Réponses suggérées suivent le ton souhaité, pour qu'elles ressemblent à mon entreprise.
23. En tant qu'utilisateur, je veux modifier une Réponse suggérée avant de la publier, pour l'ajuster à ma façon.
24. En tant qu'utilisateur, je veux écrire ma propre Réponse sans passer par les suggestions, pour garder la main.
25. En tant qu'utilisateur, je veux demander de nouvelles Réponses suggérées si aucune ne me convient, pour ne pas être bloqué.
26. En tant qu'utilisateur, je veux publier la Réponse sur Google en un clic, pour qu'elle soit visible tout de suite.
27. En tant qu'utilisateur, je veux modifier ou supprimer une Réponse déjà publiée, pour corriger une erreur.
28. En tant qu'utilisateur, je veux savoir si la publication de ma Réponse a échoué, et pourquoi, pour pouvoir réessayer.
29. En tant qu'utilisateur sans droit de réponse, je veux voir les Avis sans pouvoir répondre, pour suivre ma réputation sans risque d'erreur.

### Notification et validation par e-mail

30. En tant qu'Utilisateur client ayant le droit de répondre aux Avis, je veux recevoir un e-mail quand un nouvel Avis arrive, avec la Réponse recommandée, pour réagir vite sans me connecter.
31. En tant qu'utilisateur, je veux publier la Réponse recommandée depuis l'e-mail en un clic, pour répondre en quelques secondes.
32. En tant qu'utilisateur, je veux pouvoir ouvrir l'Avis dans le Manager Digital depuis l'e-mail, pour choisir une autre suggestion ou la modifier.
33. En tant qu'utilisateur, je veux que le lien de validation ne serve qu'une fois et expire, pour qu'un e-mail transféré ou retrouvé plus tard ne publie rien.
34. En tant qu'utilisateur, je veux que la validation depuis l'e-mail ne publie rien si quelqu'un a déjà répondu à l'Avis entre-temps, pour ne pas écraser une Réponse.
35. En tant qu'utilisateur, je veux pouvoir couper ces e-mails, pour ne pas être dérangé si je préfère passer par le Manager Digital.

### Droits

36. En tant qu'Utilisateur agence, je veux attribuer séparément la consultation des Avis, la réponse aux Avis et la gestion des Fiches, pour qu'un collaborateur puisse répondre sans pouvoir modifier les branchements du Site.
37. En tant qu'agence, je veux que ces droits soient plafonnés par Site, pour vendre la fonctionnalité Site par Site.

## Implementation Decisions

### Modules

- **Intégrations** (existant, étendu). Il gagne un deuxième fournisseur, Google, à côté de Meta : connexion OAuth, chiffrement des jetons, inventaire des Fiches comme Ressources, déduplication, rattachement à un Site, renouvellement des jetons. Les règles d'accès existantes (Intégration de l'agence ou du Client, au moins un accès actif) s'appliquent telles quelles.
- **Client Google** (nouveau). C'est le seul code qui parle à l'API Google Business Profile : liste des comptes et des Fiches, lecture des Avis, publication, modification et suppression d'une Réponse. Il traduit les réponses de Google dans notre vocabulaire, comme le client Meta.
- **IA** (prérequis, hors de cette spec). La Passerelle IA du socle (`core/ai`) est construite dans #47, qui bloque la tranche 5. Elle appelle le fournisseur LLM et ne connaît aucune feature. Le prompt des Réponses suggérées reste dans cette spec, dans `modules/reviews/ai/`.
- **Avis** (nouveau, `modules/reviews`). Synchronisation des Avis, liste, vue synthétique, Réponses suggérées, publication des Réponses, notification et validation par e-mail. Il s'appuie sur Intégrations, Client Google, IA et Mail, et n'importe aucun autre module métier.
- **Droits** (existant). Trois nouvelles Fonctionnalités : `reviews.read`, `reviews.reply` et `reviews.manage`, soumises au plafond par Site, sur le modèle de `social.*`.

### Changements de schéma

- **Fournisseur.** `GOOGLE` est ajouté aux fournisseurs d'Intégration.
- **Ressource.** Un nouveau type, la Fiche Google (`GOOGLE_LOCATION`). Son identifiant externe est l'identifiant de la fiche côté Google. Le compte Google Business qui la contient est gardé dans ses métadonnées, car l'API des Avis en a besoin.
- **Jetons Google.** Google donne un jeton d'accès d'une heure et un jeton de renouvellement durable, contrairement à Meta. L'Intégration doit pouvoir stocker ce jeton de renouvellement, chiffré comme les autres jetons.
- **Nouvelle table des Avis.** Elle porte la Fiche (Ressource), l'identifiant de l'Avis côté Google, la note, le texte, le nom et la photo de l'auteur, les dates de création et de modification côté Google, la Réponse publiée et sa date, et la date de suppression si l'Avis a disparu de Google. Un Avis est unique par identifiant Google.
- **Nouvelle table des Réponses suggérées.** Trois par Avis, avec le texte, la marque de la recommandée et la date de génération. Une nouvelle génération remplace les précédentes.
- **Nouvelle table des liens de validation par e-mail.** Elle porte l'Avis, la Réponse suggérée, l'Utilisateur destinataire, le jeton haché, l'expiration et la date d'utilisation, comme `login_token`.
- **Préférence de notification.** Un réglage par Utilisateur pour couper les e-mails d'Avis.
- **Données de départ.** Les trois Fonctionnalités `reviews.*` sont ajoutées au seed. La Fonctionnalité `comments.update` (« Répondre aux commentaires ») existe déjà dans le seed sans être utilisée : à supprimer ou à renommer, voir les questions ouvertes.

### Contrats d'API

Routes du Manager Digital, authentifiées par session, Site passé dans l'URL et contrôlé par les droits :

- connexion d'un compte Google (OAuth, retour sur la même route de callback que Meta, ou une route propre au fournisseur) ;
- inventaire des Fiches, rattachement et détachement d'une Fiche, avec `reviews.manage` ;
- liste paginée des Avis d'un Site, filtrable par Réponse (avec ou sans) et par note, avec `reviews.read` ;
- vue synthétique d'un Site sur une période, avec `reviews.read` ;
- Réponses suggérées d'un Avis, et demande d'une nouvelle génération, avec `reviews.reply` ;
- publication, modification et suppression de la Réponse d'un Avis, avec `reviews.reply` ;
- validation par e-mail : le lien mène au front, qui envoie le jeton par POST. Une route publique vérifie le jeton et publie la Réponse.

Les erreurs suivent le RFC 9457 (Problem Details), avec un `type` stable par cas. Au minimum : droit manquant, Fiche non rattachée au Site, Intégration Google expirée ou révoquée, Avis déjà répondu, Avis supprimé sur Google, lien de validation invalide ou expiré, IA indisponible, Google indisponible.

### Comportements

- **Synchronisation.** Une tâche planifiée récupère les Avis de chaque Fiche rattachée à un Site, toutes les heures. Elle utilise le planificateur déjà en place (`@nestjs/schedule`), comme le renouvellement des jetons Meta. Les Avis sont stockés en base, contrairement aux Publications lues à la volée : la vue synthétique, l'historique et les notifications en ont besoin.
- **Premier rattachement.** Quand une Fiche est rattachée à un Site, on récupère tout son historique d'Avis, sans envoyer d'e-mail ni générer de suggestions pour les anciens Avis.
- **Nouvel Avis.** Un Avis vu pour la première fois sans Réponse déclenche la génération des Réponses suggérées, puis l'envoi de l'e-mail aux Utilisateurs concernés.
- **Destinataires de l'e-mail.** Les Utilisateurs client qui ont `reviews.reply` sur le Site et n'ont pas coupé les notifications. Les Utilisateurs agence ne reçoivent pas ces e-mails en V1.1.
- **Lien de validation.** Usage unique, valable 7 jours, stocké haché. Il est consommé par un POST depuis le front, jamais par un GET : les antivirus de messagerie ouvrent les liens et consommeraient le jeton (même raison que pour le lien magique). Si l'Avis a reçu une Réponse entre-temps, ou a été supprimé, rien n'est publié et la page l'explique.
- **Réponse suggérée.** Le prompt reçoit la note, le texte de l'Avis, le prénom de l'auteur, le nom du Client, le ton souhaité et les dernières Réponses publiées sur la Fiche, pour que les suggestions varient au lieu de se répéter. La Réponse est toujours rédigée en français en V1.1, quelle que soit la langue de l'Avis (décision d'équipe). Une Réponse à un Avis négatif reste courtoise, ne contredit pas le client et propose un contact direct. Le prompt de référence est celui testé par Hélène (champ « Ton souhaité », sortie JSON : trois Réponses dont une recommandée), rangé dans `modules/reviews/ai/`.
- **Publication.** La Réponse est envoyée à Google immédiatement. En cas d'échec d'authentification, on essaie l'Intégration suivante qui mène à la Fiche avant de déclarer l'échec, comme pour la Diffusion Meta.
- **Vue synthétique.** Calculée à partir des Avis en base, Avis supprimés exclus.
- **Fournisseur LLM.** Le module IA expose une interface interne neutre. Le choix du fournisseur et du modèle est une question ouverte (voir plus bas). Une clé API absente désactive la génération sans casser le reste du module.

## Testing Decisions

- **Ce qu'est un bon test.** Il vérifie un comportement observable par l'interface du Manager Digital ou par l'e-mail envoyé (codes HTTP, corps de réponse, erreurs typées, état après coup), jamais la structure interne.
- **Frontière unique.** On teste par l'API HTTP, application Nest réelle et base PostgreSQL de test. Les appels sortants vers Google et vers le fournisseur LLM sont interceptés au niveau du réseau par de faux serveurs, sur le modèle du faux Graph Meta et du faux auth.eness existants dans les tests e2e.
- **Mail.** Les tests lisent les e-mails écrits par le mailer de test, comme le test e2e du lien magique.
- **Scénarios à couvrir en priorité :**
  - une Fiche connectée par l'agence et par le Client n'apparaît qu'une fois ;
  - un Utilisateur client ne voit et ne rattache que les Fiches et Avis des Sites de ses Clients ;
  - un nouvel Avis sans Réponse reçoit trois Réponses suggérées, dont une recommandée, et déclenche un e-mail ;
  - le premier rattachement d'une Fiche n'envoie aucun e-mail ;
  - le lien de l'e-mail publie la Réponse recommandée sur Google, une seule fois ;
  - le lien ne publie rien si l'Avis a déjà une Réponse, ou s'il est expiré ;
  - un Utilisateur sans `reviews.reply` ne peut pas publier de Réponse ;
  - un Avis modifié ou supprimé sur Google est mis à jour à la synchronisation suivante ;
  - la vue synthétique donne la bonne note moyenne et la bonne répartition ;
  - une panne de l'IA n'empêche ni la synchronisation ni la réponse manuelle.
- **Prior art.** Les tests e2e des Intégrations et de la Diffusion Meta, avec le faux Graph ; le test e2e du lien magique pour la lecture des e-mails ; les helpers de droits des tests e2e.

## Out of Scope

- Le mode full automatique (publication sans validation, réglable selon le nombre d'étoiles).
- La demande d'Avis par e-mail et par SMS, et son suivi.
- Les Avis automatiques pour les e-commerces.
- Les alertes du Dashboard agence (Avis négatif) et la synthèse réputation du rapport mensuel : elles s'appuieront sur ce module, mais appartiennent aux modules Dashboard et Rapport.
- Les Avis d'autres plateformes que Google.
- La publication de posts sur les Fiches Google (relève du module Réseaux sociaux).

## Further Notes

### Questions ouvertes, à trancher avec le chef de projet

1. **Périmètre V1.1.** Le cahier des charges annote certaines lignes « ok » et en laisse d'autres vides. Cette spec suppose que « ok » veut dire validé pour la V1.1. La récupération des Avis est donc dans le périmètre. En revanche, la demande d'Avis par e-mail est elle aussi annotée « ok », et cette spec la met hors périmètre pour livrer d'abord la boucle « Avis → Réponse ». À confirmer.
2. **Notification et validation par e-mail.** Les deux lignes n'ont pas d'annotation, mais la user story les demande explicitement (« y compris depuis mon email »). Cette spec les met dans le périmètre. À confirmer.
3. **« 3 avec 1 suggérée ».** Tranché : trois Réponses suggérées, dont une recommandée (confirmé par Hélène, c'est la sortie JSON de son prompt).
4. **« Tenir compte de l'antériorité ».** Tranché (décision d'équipe, brainstorming du 30 juin) : le prompt reçoit les Réponses déjà publiées sur la Fiche, pour éviter les répétitions. Toujours pas de suggestions pour les anciens Avis au premier rattachement. Reste à fixer avec Hélène : combien de Réponses passées le prompt reçoit.
5. **Fournisseur LLM.** Tranché : Anthropic, modèle Claude Haiku 5.5 (`claude-haiku-5-5`) pour les Réponses suggérées, après un test comparatif Haiku / Sonnet sur 10 Avis. Clé `ANTHROPIC_API_KEY`, facultative, portée par `core/ai` (#47). Les prompts testés et leur sortie JSON (trois Réponses, dont une recommandée) sont à récupérer auprès d'Hélène pour la tranche 5.
6. **`comments.update`.** Cette Fonctionnalité du seed ressemble à la réponse aux Avis. La remplacer par `reviews.reply`, ou la garder pour un autre usage ?
7. **Destinataires des e-mails.** Faut-il aussi prévenir l'agence, par exemple pour les Avis négatifs ou pour les Clients dont l'agence gère les Réponses ?
8. **Ton souhaité.** Le prompt a un champ « Ton souhaité ». D'où vient sa valeur : une valeur par défaut dans le code, ou un réglage par Client (avec un écran pour le saisir) ? À préciser avec Hélène.

### Dépendances et risques

- **Accès à l'API Google Business Profile.** L'API est soumise à une demande d'accès chez Google, avec un quota à zéro tant qu'elle n'est pas accordée. Le planning parle d'un projet Google Cloud (celui de Gurvan), avec le scope `business.manage` et un quota de 300 requêtes par minute à vérifier. Rien de cela n'est dans le code aujourd'hui.
- **Écran de consentement Google.** Le scope `business.manage` est sensible : en production, l'écran de consentement doit être validé par Google, ce qui prend du délai. En développement, les comptes testeurs déclarés suffisent.
- **Connexion Google d'abord.** Le planning prévoyait de connecter un compte Google et de récupérer ses Fiches comme Ressources d'un Site (semaine du 7 décembre), mais cette tâche n'a pas été faite. C'est la première tranche de ce module.
- **Découpage proposé, en tranches verticales :**
  1. connexion d'un compte Google, inventaire et rattachement des Fiches ;
  2. synchronisation et liste des Avis ;
  3. vue synthétique ;
  4. Réponse manuelle publiée sur Google ;
  5. module IA et Réponses suggérées ;
  6. notification et validation par e-mail.
