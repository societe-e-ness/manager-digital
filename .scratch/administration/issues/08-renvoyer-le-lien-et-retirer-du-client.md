# 08: Renvoyer le lien et retirer un Utilisateur du Client

**What to build:** Depuis la modale d'un Utilisateur client, l'agence lui renvoie un lien de connexion, à copier, ou le retire du Client. Le retrait coupe son accès aux Sites de ce Client et efface ses droits sur ces Sites. Spec : [administration-utilisateurs.md](../../../docs/specs/administration-utilisateurs.md).

**Blocked by:** 07 (Droits d'un Utilisateur client sur les Sites)

Décisions (2026-12-07) :
- **Renvoi** : `POST /admin/users/:id/magic-link` renvoie 200 `{ link }`. C'est un lien magique ordinaire (15 minutes, usage unique, vers l'accueil), transmis aussi au point d'envoi existant. La route sert aussi aux Utilisateurs agence (ticket 09). Utilisateur inconnu : 404 `user-not-found`.
- **Retrait** : `DELETE /admin/clients/:id/users/:userId` renvoie 204. Il supprime le rattachement et les surcharges de l'Utilisateur sur les Sites de ce Client, dans une même transaction. Ses droits sur les Sites de ses autres Clients ne bougent pas.
- **Dernier Client** : l'Utilisateur garde son compte, sans plus aucun accès. Aucune suppression d'Utilisateur.
- **Refus** : Utilisateur non rattaché à ce Client : 404 `user-not-in-client` ; Client inconnu : 404 `client-not-found`.
- **À trancher (relevé à la revue du ticket 06)** : après un retrait de son dernier Client, réinviter la personne la rattache sans lien (règle « Utilisateur client existant »), alors qu'elle n'a plus aucun accès. Proposition : produire un lien quand l'Utilisateur existant n'a aucun autre Client.
- **Lien manquant** : si la production du lien échoue juste après la création d'un Utilisateur (ticket 06, hors transaction), il existe sans lien ; « Renvoyer le lien » répare ce cas.
- **Front** : dans la modale de l'Utilisateur, « Renvoyer le lien » affiche le lien avec un bouton « Copier » ; « Retirer du Client » ouvre une confirmation dans la modale, qui rappelle que ses droits sur les Sites de ce Client seront effacés.

**Status:** done

**Back**
- [x] `POST /admin/users/:id/magic-link` renvoie un lien qui connecte l'Utilisateur
- [x] Après un retrait, la personne n'a plus accès aux Sites du Client, ni par `/me/clients` ni par le Plugin WP
- [x] Réinvitée, elle n'a plus ses anciens droits sur les Sites de ce Client ; ses droits sur un autre Client sont intacts
- [x] Les refus : Utilisateur non rattaché, Utilisateur ou Client inconnu, Utilisateur client appelant (403 `agency-only`)

**Front**
- [x] On renvoie un lien depuis la modale et on le copie
- [x] On retire un Utilisateur du Client après confirmation, et il disparaît de la carte
- [ ] La page est recettée à la main

> **Tranché pendant le ticket, selon la proposition ci-dessus (à confirmer)** : réinviter un Utilisateur client qui n'a plus aucun Client le rattache et produit un lien (200 `{ user, link }`), puisqu'il n'a plus aucun accès. S'il a encore un Client, toujours aucun lien. Spec et glossaire mis à jour.
> **Plugin WP** : le jeton vérifie déjà le rattachement à chaque appel ; le retrait révoque en plus les connexions du Plugin WP de l'Utilisateur sur les Sites du Client, sans quoi une réinvitation les aurait rendues valides. Ajouté à la spec.
> **Droits effacés au retrait** : toutes les surcharges propres aux Sites du Client (ADD et REMOVE). Les Packs et les droits « pour tous les Sites » restent (hors périmètre de l'Administration).
> **Confirmation du retrait** : un simple bouton, sans mot à taper comme pour une suppression : rien n'est détruit qu'une réinvitation et quelques cases ne rétablissent.
