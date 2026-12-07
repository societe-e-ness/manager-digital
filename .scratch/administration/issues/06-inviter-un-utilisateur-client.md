# 06: Inviter un Utilisateur client

**What to build:** Dans la carte d'un Client, l'Administration liste ses Utilisateurs et permet d'en inviter un par son e-mail et son nom. L'invitation crée l'Utilisateur client, le rattache au Client et produit un lien magique de première connexion, que l'Administration affiche avec un bouton « Copier ». Une personne déjà Utilisateur client d'un autre Client est simplement rattachée, sans lien. Spec : [administration-utilisateurs.md](../../../docs/specs/administration-utilisateurs.md), ADR 0003.

**Blocked by:** 05 (Une modale pour chaque Site)

Décisions (2026-12-07) :
- **Liste** : `GET /admin/clients` ajoute à chaque Client ses Utilisateurs : `id`, `email`, `name`, `sso_linked` (identifiant SSO présent), `has_logged_in` (au moins une session). Les droits (`rights`) s'y ajoutent au ticket 07.
- **Invitation** : `POST /admin/clients/:id/users { email, name }`.
  - e-mail inconnu : 201 `{ user, link }`, Utilisateur client créé et rattaché, lien magique produit (15 minutes, usage unique, vers l'accueil) et transmis au point d'envoi existant ;
  - Utilisateur client d'un autre Client : 200 `{ user, link: null }`, rattaché, aucun lien, nom inchangé ;
  - déjà rattaché : 409 `user-already-in-client` ; Utilisateur agence : 409 `user-is-agency` ;
  - e-mail invalide ou nom vide : 400 `user-invalid-request` ; Client inconnu : 404 `client-not-found`.
- **E-mail** : comparé sans tenir compte des majuscules, enregistré en minuscules.
- **Lien magique** : l'authentification expose la production d'un lien pour un Utilisateur donné (jeton créé, point d'envoi appelé, lien renvoyé). La demande publique de secours ne change pas.
- **Schéma** : aucune migration. Le commentaire du jeton de lien magique, qui le réserve aux Utilisateurs client, est corrigé.
- **Front** :
  - une liste « Utilisateurs » dans la carte : lignes cliquables (nom, e-mail, « SSO relié », « Jamais connecté » ou « S'est déjà connecté »), et un bouton « Inviter » ;
  - « Inviter » ouvre une modale : e-mail et nom obligatoires, sous l'e-mail « l'e-mail de son compte auth.eness » ;
  - après l'invitation, la modale affiche le lien avec un bouton « Copier », ou « Utilisateur existant rattaché » ; un clic sur une ligne ouvre la modale de l'Utilisateur (son contenu arrive avec les tickets 07 et 08) ;
  - **à trancher pendant le ticket, sur pièce** : si la carte devient trop chargée, créer une page `/administration/clients/:clientId` (fiche, Sites, Utilisateurs) et réduire la carte à un résumé cliquable.

**Status:** done

**Back**
- [x] `GET /admin/clients` renvoie les Utilisateurs de chaque Client, avec `sso_linked` et `has_logged_in`
- [x] Une invitation crée l'Utilisateur client, le rattache et renvoie un lien qui le connecte (lu dans le point d'envoi factice)
- [x] Un Utilisateur client d'un autre Client est rattaché sans qu'aucun lien parte
- [x] Les refus : déjà rattaché, Utilisateur agence, e-mail invalide, nom vide, Client inconnu
- [x] Un Utilisateur client reçoit 403 `agency-only`
- [x] Le commentaire du jeton de lien magique est corrigé

**Front**
- [x] La carte d'un Client liste ses Utilisateurs avec leur état de connexion et de SSO
- [x] On invite une personne depuis une modale, et le lien s'affiche avec un bouton « Copier »
- [x] Le choix carte ou page dédiée est fait et noté dans ce ticket
- [ ] La page est recettée à la main

> **Carte ou page dédiée** : on garde la carte. Sites et Utilisateurs n'y sont que des lignes cliquables (nom, e-mail, état), sous deux intertitres, et tout le reste s'ouvre en modale : la carte reste lisible. La page `/administration/clients/:clientId` reste possible plus tard, l'API n'en dépend pas.
> Utilisateurs triés par nom. Deux invitations simultanées du même nouvel e-mail : la seconde repasse par le cas « Utilisateur existant » au lieu d'un 500 (corrigé à la revue, non testé : la course ne se reproduit pas de façon fiable par l'API).
> Front vérifié par la compilation et le build ; la recette dans le navigateur reste à faire sur la base de dev locale.
