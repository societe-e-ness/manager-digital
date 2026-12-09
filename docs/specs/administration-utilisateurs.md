# Spec : Administration des Utilisateurs

Vocabulaire : [GLOSSARY.md](../../GLOSSARY.md). Décisions structurantes : [ADR 0001](../adr/0001-sso-pour-tous-lien-magique-en-secours.md), [ADR 0003](../adr/0003-l-agence-cree-les-utilisateurs.md). Suite de la [spec de l'Administration des Clients et des Sites](administration.md), qui classait la gestion des Utilisateurs hors périmètre.

**Status:** ready-for-agent

## Problem Statement

L'Administration permet de créer les Clients et leurs Sites, mais personne ne peut encore s'en servir côté Client. Pour donner accès au Manager Digital à un contact du Client, il faut écrire en base : créer l'Utilisateur, le rattacher au Client, lui ouvrir des Fonctionnalités sur chaque Site. Le SSO ne crée aucun Utilisateur : sans compte préalable, la personne est refusée. Il en va de même pour un nouveau membre de l'agence.

Rien ne permet non plus de couper l'accès d'une personne qui quitte l'entreprise cliente : elle garde ses droits jusqu'à ce qu'un développeur intervienne.

Enfin, le lien magique ne part pas par e-mail en production : aucun module d'envoi n'existe encore.

## Solution

L'Administration se divise en deux pages, **Clients** et **Agence**.

- Dans la carte de chaque Client, une liste de ses Utilisateurs. L'agence y invite une personne par son e-mail et son nom, coche ses droits sur chacun des Sites du Client, lui renvoie un lien de connexion, ou la retire du Client.
- Sur la page Agence, la liste des Utilisateurs agence. On y invite un collègue, qui reçoit d'un coup toutes les Fonctionnalités, et on lui renvoie un lien.

L'invitation crée l'Utilisateur et produit un lien magique de première connexion. Depuis le module mail (ticket 10), ce lien part par e-mail ; l'Administration l'affiche aussi avec un bouton « Copier », en dépannage, ou pour le transmettre soi-même si l'e-mail n'est pas parti. La personne peut aussi se connecter directement par le SSO, si son compte auth.eness porte le même e-mail (ADR 0003).

## User Stories

### Inviter un Utilisateur client

1. En tant qu'Utilisateur agence, je veux voir les Utilisateurs d'un Client dans sa carte, avec leur nom et leur e-mail, pour savoir qui y a accès.
2. En tant qu'Utilisateur agence, je veux voir si un Utilisateur s'est déjà connecté, pour savoir à qui renvoyer un lien.
3. En tant qu'Utilisateur agence, je veux voir si le SSO d'un Utilisateur est relié, pour repérer un e-mail qui ne correspond pas à son compte auth.eness.
4. En tant qu'Utilisateur agence, je veux inviter une personne dans un Client avec son e-mail et son nom, pour lui donner accès au Manager Digital sans aide technique.
5. En tant qu'Utilisateur agence, je veux qu'on me rappelle de saisir l'e-mail du compte auth.eness de la personne, pour que son SSO marche dès sa première connexion.
6. En tant qu'Utilisateur agence, je veux copier le lien de première connexion après l'invitation, pour le transmettre moi-même tant que les e-mails ne partent pas.
7. En tant qu'Utilisateur agence, je veux qu'une personne déjà Utilisateur client d'un autre Client soit simplement rattachée à ce Client, sans doublon ni nouveau lien, pour gérer une personne qui travaille pour plusieurs Clients.
8. En tant qu'Utilisateur agence, je veux être prévenu si la personne est déjà rattachée à ce Client, pour ne pas l'inviter deux fois.
9. En tant qu'Utilisateur agence, je veux être prévenu si l'e-mail appartient à un Utilisateur agence, parce qu'il voit déjà tous les Clients.
10. En tant qu'Utilisateur invité, je veux me connecter avec le lien reçu ou avec le SSO, pour accéder tout de suite au Manager Digital.

### Droits d'un Utilisateur client

11. En tant qu'Utilisateur agence, je veux cocher, pour chaque Site du Client, les Fonctionnalités d'un Utilisateur, pour lui donner exactement les droits prévus par le contrat.
12. En tant qu'Utilisateur agence, je veux ne pouvoir cocher que les Fonctionnalités ouvertes sur le Site, hors Administration, parce que les autres ne lui serviraient à rien.
13. En tant qu'Utilisateur agence, je veux voir les Fonctionnalités non ouvertes sur un Site grisées, pour comprendre pourquoi je ne peux pas les cocher.
14. En tant qu'Utilisateur client, je veux pouvoir utiliser une Fonctionnalité dès qu'on me l'a cochée sur un Site, par exemple diffuser depuis le Plugin WP.
15. En tant qu'Utilisateur agence, je veux que décocher une Fonctionnalité la retire aussitôt à l'Utilisateur sur ce Site.

### Renvoyer le lien et retirer du Client

16. En tant qu'Utilisateur agence, je veux renvoyer un lien de connexion à un Utilisateur, pour dépanner quelqu'un dont le lien a expiré.
17. En tant qu'Utilisateur agence, je veux retirer un Utilisateur d'un Client, pour couper l'accès d'une personne qui a quitté l'entreprise.
18. En tant qu'agence, je veux qu'un Utilisateur retiré d'un Client perde aussi ses droits sur les Sites de ce Client, pour qu'une réinvitation ne lui rende pas ses anciens droits sans qu'on le voie.
19. En tant qu'agence, je veux qu'un Utilisateur retiré d'un Client n'ait plus accès aux Sites de ce Client, y compris depuis le Plugin WP.
20. En tant qu'agence, je veux qu'un Utilisateur retiré de son dernier Client garde son compte, sans plus aucun accès, pour ne rien perdre de ce qu'il a créé.

### Équipe agence

21. En tant qu'Utilisateur agence, je veux une page Agence séparée de la page Clients, pour gérer l'équipe sans encombrer les fiches des Clients.
22. En tant qu'Utilisateur agence, je veux voir les Utilisateurs agence, avec leur état de connexion et de SSO.
23. En tant qu'Utilisateur agence, je veux inviter un collègue, qui reçoit toutes les Fonctionnalités sur tous les Sites, pour qu'il travaille tout de suite comme le reste de l'équipe.
24. En tant qu'Utilisateur agence, je veux être prévenu si l'e-mail est déjà pris, pour ne pas transformer un Utilisateur client en Utilisateur agence par erreur.
25. En tant qu'Utilisateur agence, je veux renvoyer un lien de connexion à un collègue.

### Sécurité

26. En tant qu'agence, je veux qu'un Utilisateur client qui appelle les nouvelles routes de l'Administration soit refusé avec `agency-only`, comme pour les autres routes de l'Administration.

## Implementation Decisions

### Modules

- **Comptes** (existant, dans le socle) : la gestion des Utilisateurs s'y ajoute, à côté des Clients et des Sites. Le README le décrit comme « qui existe : User, Client, Site ». Un service des Utilisateurs, ou l'extension du service actuel, au choix de l'implémentation.
- **Authentification** (existant, dans le socle) : elle expose la production d'un lien magique pour un Utilisateur donné, qui crée le jeton, le transmet au point d'envoi existant et renvoie le lien. La demande publique de lien magique (secours) reste inchangée.
- **Point d'envoi du lien magique** (existant) : depuis le ticket 10, il envoie un e-mail d'invitation ou de lien de connexion par le module mail (`core/mail/`, SMTP d'Infomaniak) ; sans SMTP, hors production, l'e-mail est écrit dans les logs. Le lien d'une invitation ou d'un renvoi vaut 7 jours, celui du secours 15 minutes. Un envoi en échec ne fait pas échouer l'appel.
- **Droits** (existant) : inchangé. Il applique déjà le rattachement au Client, le plafond des Fonctionnalités du Site et les surcharges, que l'Administration ne fait qu'alimenter.

### Changements de schéma

- **Aucune migration.** L'Utilisateur, le rattachement au Client, les surcharges et les jetons de lien magique existent déjà.
- Le commentaire du jeton de lien magique, qui le réserve aux Utilisateurs client, est corrigé (ADR 0001 et 0003).

### Contrats d'API

Toutes les routes sont sous `/admin`, authentifiées par session et protégées par la garde agence. Corps de requête en camelCase, réponses en snake_case. Les erreurs suivent le RFC 9457 (Problem Details).

- **Lister les Clients** (existant) : chaque Client gagne ses Utilisateurs, avec leur identifiant, e-mail, nom, `sso_linked`, `has_logged_in`, et leurs droits sur les Sites de ce Client (`rights`, une entrée par Site : identifiant du Site et slugs des Fonctionnalités).
- **Inviter dans un Client** (`POST /admin/clients/:id/users`, avec e-mail et nom) : 201 avec l'Utilisateur et le lien quand il est créé ; 200 avec l'Utilisateur et un lien nul quand un Utilisateur client existant est rattaché (avec un lien s'il n'avait plus aucun Client).
- **Retirer d'un Client** (`DELETE /admin/clients/:id/users/:userId`) : 204. Retire le rattachement et les surcharges de l'Utilisateur sur les Sites de ce Client, et révoque ses connexions du Plugin WP sur ces Sites.
- **Droits sur un Site** (`PUT /admin/users/:id/sites/:siteId/features`, avec la liste des slugs) : 200 avec l'identifiant du Site et la liste à jour. La liste remplace les surcharges ADD de l'Utilisateur sur ce Site ; les surcharges REMOVE ne sont pas touchées.
- **Renvoyer un lien** (`POST /admin/users/:id/magic-link`) : 200 avec le lien, pour un Utilisateur client ou agence.
- **`email_sent`** (ticket 10) : les invitations et le renvoi le renvoient à côté du lien ; vrai si l'e-mail est parti, faux s'il a échoué ou s'il n'y avait pas de lien.
- **Lister l'équipe agence** (`GET /admin/agency-users`) : identifiant, e-mail, nom, `sso_linked`, `has_logged_in`.
- **Inviter dans l'équipe agence** (`POST /admin/agency-users`, avec e-mail et nom) : 201 avec l'Utilisateur et le lien.
- **Désactiver, réactiver** (ticket 11, `POST /admin/users/:id/disable` et `/enable`) : 200 avec l'Utilisateur, qui porte désormais partout `disabled_at` (null s'il est actif). Désactiver révoque ses sessions et ses jetons du Plugin WP et fait expirer ses liens ; ses rattachements, ses droits et ses Intégrations restent. Pas soi-même (409 `user-is-self`). Désactivé, il ne se connecte plus (lien, SSO avec `user-disabled`, Plugin WP), et on ne peut ni lui renvoyer de lien ni l'inviter dans un Client (409 `user-disabled`).
- **Erreurs typées** :

| `type` | Statut | Cas |
|---|---|---|
| `user-already-in-client` | 409 | L'Utilisateur est déjà rattaché à ce Client |
| `user-is-agency` | 409 | Inviter un Utilisateur agence dans un Client, ou cocher ses droits |
| `user-email-taken` | 409 | Inviter dans l'équipe agence un e-mail déjà pris |
| `user-disabled` | 409 | Renvoyer un lien à un Utilisateur désactivé, ou l'inviter dans un Client (ticket 11) |
| `user-is-self` | 409 | Se désactiver soi-même (ticket 11) |
| `user-not-found` | 404 | Utilisateur inconnu |
| `user-not-in-client` | 404 | L'Utilisateur n'est pas rattaché au Client, ou au Client du Site visé |
| `user-invalid-request` | 400 | E-mail invalide, nom vide, Fonctionnalité inconnue, d'Administration ou non ouverte sur le Site |

`client-not-found` et `site-not-found` sont réutilisées.

### Comportements

- **E-mail** : il est comparé sans tenir compte des majuscules, comme à la connexion, et enregistré en minuscules.
- **Invitation dans un Client** :
  - e-mail inconnu : l'Utilisateur client est créé, rattaché au Client, et un lien magique est produit ;
  - Utilisateur client d'un autre Client : il est rattaché, aucun lien n'est produit, son nom n'est pas modifié ;
  - Utilisateur client sans aucun Client (retiré de son dernier) : il est rattaché, et un lien magique est produit, puisqu'il n'a plus aucun accès ;
  - Utilisateur déjà rattaché à ce Client : `user-already-in-client` ;
  - Utilisateur agence : `user-is-agency`.
- **Invitation dans l'équipe agence** : l'Utilisateur agence est créé avec une surcharge ADD de chaque Fonctionnalité pour tous les Sites, `admin.*` compris, comme l'Utilisateur agence du seed. Un e-mail déjà pris, par qui que ce soit, renvoie `user-email-taken`.
- **Lien** : un lien magique à usage unique, qui mène à l'accueil. Le lien renvoyé depuis l'Administration est identique. Depuis le ticket 10, il vaut 7 jours (15 minutes avant).
- **Droits** : seules les surcharges ADD propres à un Site sont exposées. Les droits « pour tous les Sites », les surcharges REMOVE et les Packs ne sont ni affichés ni modifiés. Une Fonctionnalité fermée plus tard sur le Site garde sa surcharge, conformément à la règle du plafond.
- **Droits d'un Utilisateur agence** : non modifiables depuis l'Administration (`user-is-agency`).
- **État affiché** : `sso_linked` vaut vrai dès que l'Utilisateur a un identifiant SSO ; `has_logged_in` vaut vrai dès qu'il a ouvert une session, par lien magique ou par SSO (les sessions ne sont pas purgées).
- **Niveau des Utilisateurs agence** : tous au même niveau. N'importe quel Utilisateur agence peut inviter un collègue.

### Front

- **Deux pages** : `/administration/clients` (la page actuelle) et `/administration/agence`. `/administration` redirige vers la première, et chaque page a deux liens pour passer de l'une à l'autre.
- **Carte d'un Client** : une liste « Utilisateurs » de lignes cliquables (nom, e-mail, « SSO relié », « Jamais connecté » ou « S'est déjà connecté ») et un bouton « Inviter ».
- **Modale d'un Utilisateur client**, sur le modèle de celle des Sites :
  - pour chaque Site du Client, les cases des Fonctionnalités ouvertes sur ce Site, hors Administration ; les autres sont grisées avec la mention « non ouverte sur ce Site » ;
  - « Renvoyer le lien », puis le lien affiché avec un bouton « Copier » ;
  - « Retirer du Client », avec confirmation dans la modale.
- **Invitation** : la même modale, avec le formulaire (e-mail et nom obligatoires, et sous l'e-mail : « l'e-mail de son compte auth.eness »). Après l'invitation, elle bascule sur les droits du nouvel Utilisateur et affiche le lien à copier, ou « Utilisateur existant rattaché ».
- **Page Agence** : la liste de l'équipe (mêmes mentions), « Inviter » et « Renvoyer le lien », avec le lien à copier.
- **Option ouverte** : si la carte d'un Client devient trop chargée avec ses Utilisateurs, le ticket de l'invitation peut créer une page `/administration/clients/:clientId` (fiche, Sites, Utilisateurs) et réduire la carte à un résumé cliquable. Ce choix se fait sur pièce, pendant ce ticket ; l'API n'en dépend pas.
- **Contraintes** : celles de l'Administration. Un minimum d'UI, propre et agréable, sans nouvelle dépendance.

## Testing Decisions

- **Ce qu'est un bon test** : comme pour l'Administration, il vérifie un comportement observable par l'API HTTP du Manager Digital ou par le Plugin WP, jamais la structure interne.
- **Frontière unique : l'API HTTP**, avec l'application Nest réelle contre la base de test, et les aides en place : le point d'envoi factice des liens magiques, qu'on peut lire, la connexion par lien magique, la connexion OAuth du Plugin WP.
- **Scénarios à couvrir en priorité** :
  - une invitation crée l'Utilisateur, le point d'envoi factice reçoit le lien, et ce lien connecte la personne ;
  - un Utilisateur client d'un autre Client est rattaché sans qu'aucun lien parte ;
  - les refus : déjà rattaché, Utilisateur agence, e-mail invalide, e-mail déjà pris pour l'équipe agence ;
  - après qu'on lui a coché `social.publish` sur un Site, la personne peut diffuser sur ce Site (route du Plugin WP) ; une Fonctionnalité non ouverte sur le Site est refusée (400) ;
  - après un retrait, la personne n'a plus accès aux Sites du Client ; réinvitée, elle n'a plus ses anciens droits ;
  - un Utilisateur agence invité accède à l'Administration et a toutes les Fonctionnalités ;
  - un Utilisateur client reçoit `agency-only` sur toutes les nouvelles routes.
- **Front** : recetté à la main.
- **Prior art** : les tests de l'Administration des Clients et des Sites, et ceux des droits et de la connexion du Plugin WP.

## Out of Scope

- L'envoi réel des e-mails : ticket « Module mail », à part (fait depuis : ticket 10).
- La désactivation d'un Utilisateur, en particulier d'un membre de l'agence qui part : ticket « Désactiver un Utilisateur », à part (fait depuis : ticket 11). Supprimer un Utilisateur échoue s'il a connecté une Intégration.
- La suppression définitive d'un Utilisateur et la modification de son e-mail.
- Les Packs, les droits « pour tous les Sites » d'un Utilisateur client et les surcharges REMOVE.
- La création du compte auth.eness, qui reste une démarche de l'agence.
- Des niveaux différents entre Utilisateurs agence, et le contrôle des Fonctionnalités `admin.*`.
- Des tests automatisés du front.

## Further Notes

- **Découpage** : quatre tickets dans le tracker local, à la suite de ceux de l'Administration :
  1. inviter un Utilisateur client ;
  2. droits d'un Utilisateur client sur les Sites ;
  3. renvoyer le lien et retirer du Client ;
  4. équipe agence, avec la division en deux pages.
  
  Deux tickets en attente gardent la trace du module mail et de la désactivation.
- **Vocabulaire** : le glossaire porte désormais Invitation, et la définition d'Administration couvre les Utilisateurs.
- **V1 pragmatique**, versions figées (NestJS 11, Prisma 7), aucune dépendance ajoutée par cette tranche (le module mail du ticket 10 ajoute `nodemailer`, épinglé).
- **Déploiement** : aucune migration, sauf celle de la désactivation (ticket 11, `disabled_at`). Le module mail (ticket 10) exige la configuration SMTP en production (voir `server/.env.example`).
