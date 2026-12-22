# Spec : Accès de revue pour les testeurs Meta

Vocabulaire : [GLOSSARY.md](../../GLOSSARY.md). Décisions structurantes : [ADR 0001](../adr/0001-sso-pour-tous-lien-magique-en-secours.md), [ADR 0003](../adr/0003-l-agence-cree-les-utilisateurs.md), [ADR 0004](../adr/0004-code-d-acces-pour-la-revue-meta.md). Branche : `feature/acces-revue-meta`. Suivi : #45.

**Status:** ready-for-agent

## Problem Statement

Pour obtenir les permissions de publication, l'App Review de Meta demande que ses testeurs puissent se connecter au Manager Digital et refaire le parcours montré dans la vidéo. Or aucune méthode de connexion actuelle ne leur est ouverte :

- le SSO auth.eness exige un compte, et l'agence ne peut pas en créer pour des personnes extérieures ;
- le lien magique part dans une boîte mail que les testeurs ne lisent pas. Leur confier une boîte partagée échoue en pratique : la première connexion depuis un autre pays déclenche une vérification que le testeur ne peut pas passer ;
- le Manager Digital n'a ni mot de passe ni compte à e-mail et mot de passe.

Sans accès, la demande de permissions risque d'être refusée.

## Solution

L'agence active, le temps de la revue, un **code d'accès de revue**. C'est un code long et aléatoire qui ouvre une session au nom d'un seul Utilisateur client de démo, rattaché à un Client et à un Site de démo.

- Les testeurs ouvrent la page de connexion avec le paramètre `revue` : un champ « Code d'accès » s'affiche en plus du bouton SSO. Sans ce paramètre, la page ne change pas.
- Le code est donné dans les notes de la soumission App Review, avec le parcours à suivre.
- Après la revue, l'agence retire le code de la configuration : l'entrée n'existe plus. Elle désactive aussi l'Utilisateur de démo dans l'Administration : les sessions encore ouvertes sont coupées tout de suite.

## User Stories

### Testeur Meta

1. En tant que testeur Meta, je veux me connecter au Manager Digital avec un code donné dans les notes de revue, sans compte auth.eness ni boîte mail, pour pouvoir tester l'app.
2. En tant que testeur Meta, je veux arriver sur le Site de démo après la connexion, pour suivre le parcours décrit sans chercher.
3. En tant que testeur Meta, je veux connecter mon propre compte Facebook et ses Ressources (Page, compte Instagram), pour vérifier ce que l'app fait avec les permissions demandées.
4. En tant que testeur Meta, je veux diffuser une Actualité depuis le Site WordPress de démo, pour voir la Publication arriver sur une Ressource.
5. En tant que testeur Meta, je veux rester connecté pendant plusieurs jours, pour reprendre mes tests sans redemander d'accès.

### Agence

6. En tant qu'Utilisateur agence, je veux activer l'accès de revue par la configuration, sans déploiement de code spécifique, pour l'ouvrir au moment de la soumission.
7. En tant qu'Utilisateur agence, je veux que le code ne puisse ouvrir que l'Utilisateur de démo, pour que les testeurs ne voient aucun vrai Client.
8. En tant qu'Utilisateur agence, je veux que le code ne puisse jamais ouvrir un Utilisateur agence, pour qu'une erreur de configuration ne donne pas accès à tous les Clients.
9. En tant qu'Utilisateur agence, je veux couper l'accès de revue en retirant le code de la configuration, pour fermer la porte après la revue.
10. En tant qu'Utilisateur agence, je veux couper aussi les sessions déjà ouvertes, en désactivant l'Utilisateur de démo dans l'Administration, pour qu'aucun testeur ne garde l'accès.
11. En tant qu'Utilisateur agence, je veux que chaque connexion par code, réussie ou refusée, soit journalisée, pour savoir si et quand les testeurs se sont connectés.
12. En tant qu'Utilisateur agence, je veux que le code ne soit stocké nulle part en clair, pour qu'une fuite de la configuration ne le révèle pas.

### Utilisateurs habituels

13. En tant qu'Utilisateur client ou agence, je veux que la page de connexion reste la même, pour ne pas être troublé par un champ qui ne me concerne pas.

## Implementation Decisions

- **Configuration.** Deux variables d'environnement côté serveur : l'empreinte SHA-256 du code (jamais le code en clair, comme les jetons du lien magique et des sessions) et l'e-mail de l'Utilisateur de démo. L'accès de revue n'est actif que si les deux sont renseignées. L'agence tire le code au hasard, au moins 32 caractères.
- **Route.** Une route publique `POST /auth/review-code`, corps `{ code }` :
  - accès de revue inactif : 404, comme si la route n'existait pas ;
  - code faux, Utilisateur introuvable, désactivé ou de type agence : 401, problème `review-code-invalid`, même message dans tous les cas, sans dire pourquoi ;
  - sinon : ouvre une session, pose le cookie, renvoie l'Utilisateur connecté, comme la validation du lien magique.
  - La comparaison des empreintes se fait en temps constant.
- **Méthode de connexion.** Une nouvelle valeur `REVIEW_CODE` dans l'énumération des méthodes de connexion (migration Prisma), pour distinguer ces sessions dans la base et les journaux. Pas de revérification auprès d'auth.eness, comme le lien magique. Même durée de session glissante que les autres méthodes.
- **Fermeture.** Rien de nouveau : sans les variables, plus de nouvelle session ; un Utilisateur désactivé voit déjà ses sessions refusées.
- **Journalisation.** Chaque tentative est journalisée (succès ou refus, `user-agent`), jamais le code.
- **Pas de limitation de débit.** Un code de 32 caractères aléatoires ne se devine pas ; on n'ajoute pas de dépendance pour ça.
- **Front.** Sur la page de connexion, le paramètre `revue` affiche un champ « Code d'accès » et un bouton « Se connecter ». Le `returnTo` éventuel est conservé, comme pour le lien magique. Le bouton SSO et le lien de secours restent affichés. Message d'erreur sur 401 : « Code d'accès invalide ».
- **Données de démo.** Créées par l'agence depuis l'Administration, sans seed ni écriture en base à la main :
  - un Client de démo et son Site WordPress, avec le Plugin WP installé ;
  - un Utilisateur client de démo, invité avec une adresse de l'agence, rattaché à ce Client ;
  - sur ce Site, les Fonctionnalités `social.read`, `social.publish` et `social.manage`.
- **Plugin WP.** Le testeur se connecte d'abord au Manager Digital par le code, puis autorise le Plugin WP : l'autorisation trouve la session ouverte et ne repasse pas par la page de connexion.

## Testing Decisions

- Un seul point d'entrée testé : la route HTTP, sur le modèle des tests de bout en bout de l'authentification (lien magique, SSO). On vérifie le comportement visible (statut, cookie, Utilisateur connecté), pas la façon dont l'empreinte est comparée.
- Cas testés :
  - bon code → 200, cookie posé, et `GET /auth/me` renvoie l'Utilisateur de démo ;
  - mauvais code → 401 `review-code-invalid`, pas de cookie ;
  - variables absentes → 404 ;
  - e-mail configuré qui désigne un Utilisateur agence → 401 ;
  - Utilisateur de démo désactivé → 401 à la connexion, et 401 sur `GET /auth/me` pour une session ouverte avant.
- Front : vérification à la main (champ visible avec `revue`, absent sans).

## Out of Scope

- Un système de mot de passe, ou des comptes à e-mail et mot de passe.
- La création de comptes auth.eness pour les testeurs.
- Plusieurs codes, ou un code par testeur.
- La création automatique des données de démo.
- La vidéo de démonstration et le reste de la soumission App Review.
- Une limitation de débit générique sur les routes publiques.

## Further Notes

- **Exception aux ADR 0001 et 0003.** Cette méthode de connexion n'est ni le SSO ni le lien magique. Elle ne crée aucun Utilisateur et n'ouvre qu'un Utilisateur créé par l'agence : l'ADR 0003 tient. Elle ajoute en revanche une troisième porte d'entrée, temporaire, que l'ADR 0001 n'envisage pas. L'[ADR 0004](../adr/0004-code-d-acces-pour-la-revue-meta.md) l'acte.
- **Notes de revue à donner à Meta** (brouillon) : l'URL de connexion avec `revue`, le code, puis le parcours :
  1. connexion par code ;
  2. connexion du compte Facebook du testeur ;
  3. rattachement d'une Ressource au Site de démo ;
  4. diffusion d'une Actualité depuis le WordPress de démo.
- **Vocabulaire.** « Code d'accès de revue » n'est pas dans le glossaire. Les règles pour modifier `GLOSSARY.md` restent à définir : à trancher avant de l'y ajouter.
- **Ressources des testeurs.** Les testeurs connectent leurs propres Pages. Elles deviennent des Ressources du Manager Digital ; on les détache après la revue.
