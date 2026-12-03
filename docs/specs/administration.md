# Spec : Administration des Clients et des Sites

Vocabulaire : [GLOSSARY.md](../../GLOSSARY.md). Décisions structurantes : [ADR 0001](../adr/0001-sso-pour-tous-lien-magique-en-secours.md), [ADR 0002](../adr/0002-oauth-pour-le-plugin-wp.md). Architecture : section « Architecture back-end » du [README](../../README.md).

**Status:** ready-for-agent

## Problem Statement

Pour accueillir un nouveau Client dans le Manager Digital, l'agence doit aujourd'hui écrire directement en base : créer le Client, ses Sites et les Fonctionnalités ouvertes sur chacun. Rien ne se fait depuis l'interface. Il faut donc un développeur pour chaque nouveau Client, chaque nouveau Site et chaque Fonctionnalité à ouvrir ou fermer, et une erreur de saisie peut passer inaperçue. Un domaine mal écrit, par exemple, empêche le Plugin WP de retrouver son Site.

Le Client ne porte qu'un nom : ni contact, ni adresse, ni SIRET. Le Site n'a qu'un domaine, sans nom lisible ni description.

Par ailleurs, le code du back s'est écarté de l'architecture décrite dans le README. Du métier, le flux social du Plugin WP, est rangé dans le socle, et les droits et les erreurs ne sont pas dans les dossiers prévus. Ajouter l'Administration par-dessus creuserait l'écart.

## Solution

Le Manager Digital gagne une page **Administration**, réservée aux Utilisateurs agence, depuis laquelle on gère entièrement les Clients et leurs Sites :

- lister tous les Clients avec leurs Sites, et les filtrer par nom ;
- créer, modifier et supprimer un Client, avec son contact, son adresse et son SIRET ;
- créer un Site pour un Client, avec son domaine, son nom, sa description et les Fonctionnalités du Site ;
- modifier le nom, la description et les Fonctionnalités d'un Site, et le supprimer.

Les suppressions sont protégées. Un Client qui a encore des Sites ne peut pas être supprimé. Toute suppression demande de taper un mot de confirmation, et celle d'un Site affiche d'abord ses conséquences. Le domaine d'un Site, donnée sensible puisque le Plugin WP retrouve son Site grâce à lui, est normalisé à la création puis figé.

Avant cela, l'arborescence du back est réalignée sur le README, sans changement de comportement.

## User Stories

### Accès

1. En tant qu'Utilisateur agence, je veux accéder à une page Administration, pour gérer les Clients et les Sites sans passer par la base.
2. En tant qu'Utilisateur agence connecté par lien magique, parce que le SSO est indisponible, je veux accéder à l'Administration comme si j'étais connecté en SSO, pour ne pas être bloqué.
3. En tant qu'Utilisateur agence, je veux trouver un lien vers l'Administration sur l'accueil, pour m'y rendre directement.
4. En tant qu'Utilisateur client, je ne veux pas voir de lien vers l'Administration, pour ne pas être orienté vers un espace qui ne me concerne pas.
5. En tant qu'agence, je veux qu'un Utilisateur client qui appelle les routes de l'Administration soit refusé avec une erreur explicite, pour que les données de tous les Clients restent protégées.
6. En tant qu'agence, je veux que la Fonctionnalité `admin.clients` existe déjà, pour pouvoir plus tard déléguer l'Administration à certaines personnes sans refaire les données.

### Lister les Clients

7. En tant qu'Utilisateur agence, je veux voir tous les Clients triés par nom, pour retrouver facilement celui que je cherche.
8. En tant qu'Utilisateur agence, je veux filtrer la liste par nom, pour aller vite quand il y a beaucoup de Clients.
9. En tant qu'Utilisateur agence, je veux voir pour chaque Client son contact, son adresse, son SIRET et ses Sites, pour avoir sa fiche sous les yeux.
10. En tant qu'Utilisateur agence, je veux voir pour chaque Site son nom, son domaine et ses Fonctionnalités, pour savoir d'un coup d'œil ce qui y est ouvert.

### Créer un Client

11. En tant qu'Utilisateur agence, je veux créer un Client depuis la page, pour l'accueillir dans le Manager Digital sans aide technique.
12. En tant qu'Utilisateur agence, je veux renseigner le nom, l'e-mail et le téléphone d'un contact chez le Client, pour savoir à qui m'adresser.
13. En tant qu'Utilisateur agence, je veux renseigner l'adresse du Client sur plusieurs lignes, pour la noter telle qu'elle s'écrit.
14. En tant qu'Utilisateur agence, je veux renseigner le SIRET du Client en le collant avec ses espaces, pour ne pas avoir à le reformater.
15. En tant qu'Utilisateur agence, je veux être prévenu si le nom du Client existe déjà, même écrit avec d'autres majuscules, pour ne pas créer de doublon.
16. En tant qu'Utilisateur agence, je veux être prévenu si le SIRET appartient déjà à un autre Client, pour ne pas créer deux fiches pour la même entreprise.
17. En tant qu'Utilisateur agence, je veux être prévenu quand l'e-mail du contact ou le SIRET sont mal formés, pour corriger tout de suite.
18. En tant qu'Utilisateur agence, je veux pouvoir créer un Client avec son seul nom, pour compléter le reste plus tard.
19. En tant qu'Utilisateur agence, je veux voir le nouveau Client apparaître sans recharger la page, pour enchaîner sur la création de ses Sites.

### Modifier et supprimer un Client

20. En tant qu'Utilisateur agence, je veux modifier toutes les informations d'un Client depuis sa carte, pour tenir sa fiche à jour.
21. En tant qu'Utilisateur agence, je veux que les règles de doublon s'appliquent aussi à la modification, sans que le Client soit compté comme son propre doublon.
22. En tant qu'Utilisateur agence, je veux supprimer un Client qui n'a plus de Site, pour garder une liste propre.
23. En tant qu'Utilisateur agence, je veux que la suppression d'un Client soit refusée tant qu'il a des Sites, pour ne jamais perdre de Sites par mégarde.
24. En tant qu'Utilisateur agence, je veux être prévenu que les Intégrations Meta du Client partent avec lui, pour mesurer ce que je supprime.
25. En tant qu'Utilisateur agence, je veux devoir taper un mot de confirmation dérivé du nom du Client avant de le supprimer, pour éviter un clic malheureux.

### Créer un Site

26. En tant qu'Utilisateur agence, je veux ajouter un Site à un Client depuis sa carte, pour préparer l'installation du Plugin WP.
27. En tant qu'Utilisateur agence, je veux pouvoir coller l'URL complète du Site, pour ne pas avoir à en extraire le domaine moi-même.
28. En tant qu'Utilisateur agence, je veux que le domaine soit enregistré sans `www.`, sans chemin et en minuscules, pour que le Plugin WP retrouve toujours son Site.
29. En tant qu'Utilisateur agence, je veux être prévenu si le domaine appartient déjà à un Site, avec le nom du Client qui le possède, pour comprendre le conflit.
30. En tant qu'Utilisateur agence, je veux donner un nom lisible au Site, pour le reconnaître sans lire son domaine.
31. En tant qu'Utilisateur agence, je veux ajouter une description facultative au Site, pour noter ce qui le distingue.
32. En tant qu'Utilisateur agence, je veux cocher les Fonctionnalités du Site à sa création, pour décider tout de suite de ce qui y est ouvert.
33. En tant qu'Utilisateur agence, je veux que les Fonctionnalités des réseaux sociaux soient pré-cochées, pour aller vite dans le cas le plus courant.
34. En tant qu'agence, je veux que les Fonctionnalités d'Administration ne soient jamais proposées pour un Site, parce qu'elles ne concernent pas un Site.
35. En tant qu'Utilisateur client, je veux que le Plugin WP installé sur un Site créé depuis l'Administration se connecte sans difficulté, pour diffuser mes Actualités.

### Modifier et supprimer un Site

36. En tant qu'Utilisateur agence, je veux modifier le nom, la description et les Fonctionnalités d'un Site, pour suivre l'évolution du contrat du Client.
37. En tant qu'Utilisateur agence, je veux voir le domaine du Site grisé dans le formulaire, pour le connaître sans risquer de le changer.
38. En tant qu'agence, je veux que le domaine et le Client d'un Site ne puissent pas être modifiés, même en appelant directement l'API, pour ne jamais casser la connexion du Plugin WP.
39. En tant qu'Utilisateur agence, je veux qu'une Fonctionnalité retirée d'un Site ne soit plus accessible sur ce Site à aucun Utilisateur, quels que soient ses Packs et ses surcharges, pour que les Fonctionnalités du Site restent le plafond.
40. En tant qu'Utilisateur agence, je veux que retirer une Fonctionnalité d'un Site ne touche pas aux Packs ni aux surcharges des Utilisateurs, pour pouvoir la rouvrir sans tout reconfigurer.
41. En tant qu'Utilisateur agence, je veux supprimer un Site, pour retirer un site qui n'est plus suivi par l'agence.
42. En tant qu'Utilisateur agence, je veux voir avant la suppression d'un Site ce qu'elle entraîne (Plugin WP déconnecté, historique des Publications supprimé, pages Meta détachées), pour décider en connaissance de cause.
43. En tant qu'Utilisateur agence, je veux devoir taper le domaine du Site avec des tirets avant de le supprimer, pour éviter un clic malheureux.
44. En tant qu'agence, je veux que les pages Meta d'un Site supprimé restent dans le Manager Digital, détachées, pour pouvoir les rattacher à un autre Site.
45. En tant qu'agence, je veux que le jeton du Plugin WP d'un Site supprimé soit refusé, pour qu'un ancien Site ne puisse plus rien faire.

### Interface

46. En tant qu'Utilisateur agence, je veux que formulaires et confirmations s'ouvrent dans la page, sans fenêtre système, pour garder une interface propre.
47. En tant qu'Utilisateur agence, je veux que chaque refus de l'API s'affiche clairement là où j'agis, pour comprendre et corriger.
48. En tant qu'Utilisateur agence, je veux que la page Administration ressemble aux autres pages du Manager Digital, pour rester en terrain connu.

### Développeur du Manager Digital

49. En tant que développeur, je veux que l'arborescence du back corresponde au README, pour savoir où ranger chaque nouveau code sans hésiter.
50. En tant que développeur, je veux que le métier social soit rangé à part du socle, pour que la règle « le socle n'importe jamais le métier » reste vraie et visible.
51. En tant que développeur, je veux que les erreurs de l'Administration aient un `type` stable, pour que le front puisse les traiter sans lire les messages.
52. En tant que développeur, je veux une seule feuille de style commune chargée une fois, pour qu'une page n'importe plus le CSS d'une autre.

## Implementation Decisions

### Modules

- **Alignement de l'arborescence** (prérequis, sans changement de comportement) :
  - le métier social du Plugin WP passe du socle aux modules métier, comme module « social » ;
  - les droits passent dans le dossier d'autorisation du socle, avec la route `/me` ;
  - les erreurs Problem Details et la cryptographie passent dans le dossier commun du socle ;
  - le serveur d'autorisation OAuth du Plugin WP reste dans le socle, puisque le module social s'en sert ;
  - seuls les modules Nest sont renommés pour suivre leur dossier (module d'autorisation, module social) ; aucun service, aucun contrôleur, aucune route ni aucun `type` d'erreur n'est renommé. La section « Architecture back-end » du README reste une vue générale de la cible et n'est pas modifiée ;
  - le métier social ne dépend que du socle et rien dans le socle ne l'importe, donc le déplacement respecte la règle d'import tel quel.
- **Comptes** (nouveau, dans le socle, dossier des comptes) : le module de l'Administration, avec un contrôleur et un service des Clients et des Sites. Le README le décrit comme « qui existe : User, Client, Site ». L'Administration relève du socle, et non du module métier « agence », qui est un agrégateur.
- **Garde agence** (nouvelle, dans le dossier d'autorisation du socle) : elle exige une session d'Utilisateur agence, quelle que soit la méthode de connexion (ADR 0001).
- **Droits** (existant) : inchangé. Il continue d'appliquer le plafond des Fonctionnalités du Site, que l'Administration ne fait qu'alimenter.

### Changements de schéma

- **Client** : il gagne le nom, l'e-mail et le téléphone d'un contact, une adresse en texte libre et un SIRET, tous facultatifs. Le nom est unique sans tenir compte des majuscules, par un index sur sa version en minuscules. Le SIRET est unique s'il est renseigné.
- **Site** : il gagne un nom obligatoire, renseigné avec le domaine pour les Sites existants, et une description facultative.
- **Fonctionnalités du Site** : la table ne change pas. Son commentaire est corrigé pour parler des Fonctionnalités du Site, sans le mot « module ».
- **Données de départ** : la Fonctionnalité `admin.clients` est ajoutée au seed. Elle n'est contrôlée nulle part pour l'instant.
- **Migrations** : chacune fournit son script de retour arrière, vérifié.

### Contrats d'API

Toutes les routes sont sous `/admin`, authentifiées par session et protégées par la garde agence. Les erreurs suivent le RFC 9457 (Problem Details).

- **Lister les Clients** : tous les Clients triés par nom, avec leurs champs et leurs Sites (identifiant, domaine, nom, description, Fonctionnalités du Site). Pas de pagination.
- **Créer un Client** : renvoie 201 avec le Client créé.
- **Modifier un Client** : modification partielle de tous ses champs, avec les règles de la création.
- **Supprimer un Client** : renvoie 204. Refusée tant qu'il a des Sites.
- **Lister les Fonctionnalités** : slug et nom, sauf les Fonctionnalités d'Administration.
- **Créer un Site pour un Client** : avec domaine, nom, description et liste des Fonctionnalités du Site. Renvoie 201 avec le Site créé.
- **Modifier un Site** : modification partielle du nom, de la description et des Fonctionnalités. La liste des Fonctionnalités remplace entièrement l'ancienne.
- **Supprimer un Site** : renvoie 204.
- **Erreurs typées** :

| `type` | Statut | Cas |
|---|---|---|
| `agency-only` | 403 | L'Utilisateur connecté n'est pas un Utilisateur agence |
| `client-name-taken` | 409 | Nom de Client déjà pris, sans tenir compte des majuscules |
| `client-siret-taken` | 409 | SIRET déjà pris |
| `client-has-sites` | 409 | Suppression d'un Client qui a des Sites (avec le nombre de Sites) |
| `client-not-found` | 404 | Client inconnu |
| `site-domain-taken` | 409 | Domaine déjà pris (avec l'identifiant et le nom du Client qui le possède) |
| `site-domain-immutable` | 400 | Tentative de modifier le domaine d'un Site |
| `site-not-found` | 404 | Site inconnu |

Les autres erreurs de validation (nom vide, e-mail invalide, SIRET qui n'a pas 14 chiffres, description de plus de 1000 caractères, domaine invalide, Fonctionnalité inconnue ou d'Administration, changement de Client d'un Site) renvoient 400, au format de validation déjà en place.

### Comportements

- **Normalisation du domaine** : on retire le schéma, le chemin, le port et le préfixe `www.`, et on passe en minuscules. Elle doit être cohérente avec la façon dont le serveur d'autorisation du Plugin WP retrouve un Site à partir de son adresse de redirection (nom d'hôte, avec ou sans `www.`).
- **Normalisation du SIRET** : on retire les espaces, puis on exige 14 chiffres.
- **Plafond** : les Fonctionnalités du Site sont vérifiées avant les Packs et les surcharges. En retirer une la ferme sur ce Site pour tous ses Utilisateurs, sans modifier leurs Packs ni leurs surcharges.
- **Cascades** :
  - supprimer un Client emporte ses liens avec les Utilisateurs et ses Intégrations ;
  - supprimer un Site emporte ses Fonctionnalités, les Packs et surcharges propres à ce Site, les codes et autorisations du Plugin WP, et les Publications diffusées ;
  - les Ressources rattachées au Site sont détachées, mais pas supprimées.
- **Mots de confirmation** : ils ne sont vérifiés que dans l'interface, l'API ne les reçoit pas.
  - Pour un Client : son nom en minuscules, espaces remplacés par des tirets (« Boulangerie Martin » donne `boulangerie-martin`).
  - Pour un Site : son domaine, points remplacés par des tirets (`dev2.eness-dev.com` donne `dev2-eness-dev-com`).
- **Nom du Site** : il n'est affiché que dans l'Administration pour l'instant. Les autres écrans et le Plugin WP continuent d'utiliser le domaine.

### Front

- **Une page** `/administration`, avec un lien depuis l'accueil, visible seulement par un Utilisateur agence.
- **Contenu** : en haut, un formulaire de création de Client et un champ de filtre par nom, appliqué côté front. Ensuite, une carte par Client, avec ses Sites. Les formulaires de modification, d'ajout de Site et les confirmations de suppression s'ouvrent dans la carte, sans `confirm()`.
- **Style** : la feuille de style des pages existantes devient une feuille commune, importée une seule fois au démarrage de l'application. Les noms de classes ne changent pas.
- **Contraintes reprises des intégrations RS** : un minimum d'UI, propre et agréable à regarder. Pas de design system, pas de bibliothèque de composants, pas de nouvelle dépendance, pas de store ni de client API générique.

## Testing Decisions

- **Ce qu'est un bon test** : il vérifie un comportement observable par l'interface du Manager Digital ou par le Plugin WP (codes HTTP, corps de réponse, erreurs typées, état relu après coup), jamais la structure interne. Un refactoring sans changement de comportement ne doit casser aucun test.
- **Frontière unique : l'API HTTP du Manager Digital**, celle des tests existants. L'application Nest réelle tourne contre la base PostgreSQL de test, avec les aides de test déjà en place : connexion par lien magique, attribution de Packs et de surcharges, parcours OAuth du Plugin WP. Aucune nouvelle frontière ni interface n'est introduite pour les besoins des tests.
- **Scénarios à couvrir en priorité** :
  - un Utilisateur client reçoit `agency-only` sur toutes les routes `/admin`, et un Utilisateur agence connecté par lien magique y accède ;
  - un doublon de nom de Client écrit avec d'autres majuscules est refusé, de même qu'un SIRET en double, avec ou sans espaces ;
  - un Client qui a des Sites ne peut pas être supprimé ; une fois ses Sites supprimés, il peut l'être, et ses Intégrations partent avec lui ;
  - une URL complète avec `www.` est enregistrée comme domaine nu, et un domaine déjà pris renvoie le Client qui le possède ;
  - un Site créé par l'Administration est retrouvé par le parcours OAuth du Plugin WP depuis `https://www.<domaine>/` ;
  - après le retrait d'une Fonctionnalité du Site, un Utilisateur qui l'avait par un Pack ne l'a plus sur ce Site, ni dans `/me` ni sur les routes du Plugin WP ;
  - le domaine et le Client d'un Site ne sont pas modifiables ;
  - après la suppression d'un Site, son jeton de Plugin WP est refusé et ses Ressources restent, détachées.
- **Alignement de l'arborescence** : aucun nouveau test. La suite existante, unitaire et e2e, sert de filet. Elle doit passer sans qu'aucun test soit modifié en dehors de ses imports.
- **Front** : le client n'a pas d'outil de test, et on n'en ajoute pas. La page Administration est recettée à la main.
- **Prior art** : les tests HTTP des intégrations RS, en particulier ceux de la visibilité selon le Client, des droits, de la connexion OAuth du Plugin WP et des Diffusions.

## Out of Scope

- La modification du domaine d'un Site : il est figé pour l'instant, faute d'avoir étudié la reconnexion du Plugin WP qu'elle impose.
- Le transfert d'un Site d'un Client à un autre.
- La gestion des Utilisateurs, de leurs rattachements aux Clients, de leurs Packs et de leurs surcharges.
- Le contrôle de la Fonctionnalité `admin.clients` : seul le type d'Utilisateur compte en V1.
- La pagination et la recherche côté serveur.
- La traçabilité de qui a créé ou modifié un Client ou un Site.
- L'affichage du nom du Site hors de l'Administration, en particulier dans le Plugin WP.
- Un contrôle automatique de la règle d'import entre socle et modules : le server n'a pas d'ESLint.
- Des tests automatisés du front.

## Further Notes

- **Découpage** : cinq tickets dans le tracker local. L'alignement de l'arborescence passe en premier. Viennent ensuite lister et créer des Clients, modifier et supprimer un Client, créer des Sites et choisir leurs Fonctionnalités, puis modifier et supprimer un Site.
- **Vocabulaire** : le glossaire porte désormais Fonctionnalité, Fonctionnalités du Site, Pack et Administration. Le mot « module » est abandonné pour parler de droits.
- **V1 pragmatique** : on vise une version fonctionnelle, avec des standards simples et pas trop zélés.
- **Versions** : aucune dépendance n'est ajoutée. Si l'une le devenait, elle devrait être une version stable, épinglée exactement, dans le respect des contraintes NestJS 11 et Prisma 7 du projet.
- **Déploiement** : les migrations du Client et du Site sont à appliquer en recette, puis en production, avant de déployer le code qui s'en sert.
