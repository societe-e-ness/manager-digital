# 09: Équipe agence

**What to build:** L'Administration se divise en deux pages, Clients et Agence. Sur la page Agence, on voit les Utilisateurs agence, on invite un collègue, qui reçoit d'un coup toutes les Fonctionnalités sur tous les Sites, et on lui renvoie un lien. Spec : [administration-utilisateurs.md](../../../docs/specs/administration-utilisateurs.md).

**Blocked by:** 08 (Renvoyer le lien et retirer un Utilisateur du Client)

Décisions (2026-12-07) :
- **Pages** : la page actuelle devient `/administration/clients`, la nouvelle est `/administration/agence`. `/administration` redirige vers `/administration/clients`, et chaque page a deux liens pour passer de l'une à l'autre. Le lien de l'accueil ne change pas.
- **Liste** : `GET /admin/agency-users` renvoie `[{ id, email, name, sso_linked, has_logged_in }]`, triés par nom.
- **Invitation** : `POST /admin/agency-users { email, name }` renvoie 201 `{ user, link }`. L'Utilisateur agence est créé avec une surcharge ADD de chaque Fonctionnalité pour tous les Sites, `admin.*` compris, comme l'Utilisateur agence du seed.
- **Refus** : e-mail déjà pris, par un Utilisateur client ou agence : 409 `user-email-taken` ; e-mail invalide ou nom vide : 400 `user-invalid-request`.
- **Renvoi du lien** : la route du ticket 08.
- **Niveau** : tous les Utilisateurs agence sont au même niveau ; n'importe lequel peut inviter un collègue.
- **Front** : la liste (nom, e-mail, « SSO relié », « Jamais connecté » ou « S'est déjà connecté »), un bouton « Inviter » qui ouvre la modale d'invitation, et « Renvoyer le lien » par ligne, avec le lien à copier.

**Status:** ready-for-agent

**Back**
- [ ] `GET /admin/agency-users` liste l'équipe agence
- [ ] Un Utilisateur agence invité se connecte avec le lien, accède à l'Administration et a toutes les Fonctionnalités sur un Site (route du Plugin WP)
- [ ] Un e-mail déjà pris renvoie 409 `user-email-taken`, et un e-mail invalide 400
- [ ] Un Utilisateur client reçoit 403 `agency-only`

**Front**
- [ ] `/administration` redirige vers `/administration/clients`, et l'on passe d'une page à l'autre
- [ ] La page Agence liste l'équipe, permet d'inviter et de renvoyer un lien à copier
- [ ] La page est recettée à la main
