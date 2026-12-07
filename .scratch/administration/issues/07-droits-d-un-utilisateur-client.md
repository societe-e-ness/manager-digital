# 07: Droits d'un Utilisateur client sur les Sites

**What to build:** Dans la modale d'un Utilisateur client, l'agence coche, pour chaque Site du Client, les Fonctionnalités de cet Utilisateur parmi celles ouvertes sur le Site. Chaque case cochée est une surcharge ADD propre au Site. Spec : [administration-utilisateurs.md](../../../docs/specs/administration-utilisateurs.md).

**Blocked by:** 06 (Inviter un Utilisateur client)

Décisions (2026-12-07) :
- **Route** : `PUT /admin/users/:id/sites/:siteId/features { features }` remplace les surcharges ADD de l'Utilisateur sur ce Site par la liste donnée. Elle renvoie 200 `{ site_id, features }`. Les surcharges REMOVE, les droits « pour tous les Sites » et les Packs ne sont pas touchés.
- **Liste** : `rights` dans `GET /admin/clients` donne, pour chaque Site du Client, les slugs des surcharges ADD propres à ce Site.
- **Refus** :
  - Fonctionnalité inconnue, d'Administration ou non ouverte sur le Site : 400 `user-invalid-request` ;
  - Utilisateur agence : 409 `user-is-agency` ;
  - Utilisateur non rattaché au Client du Site : 404 `user-not-in-client` ;
  - Utilisateur ou Site inconnu : 404 `user-not-found` / `site-not-found`.
- **Fonctionnalité fermée plus tard sur le Site** : sa surcharge reste (règle du plafond, ticket 04) ; la case est grisée.
- **Front** : dans la modale de l'Utilisateur, un bloc par Site du Client, avec les cases des Fonctionnalités ouvertes sur ce Site, hors Administration ; les autres sont grisées avec « non ouverte sur ce Site ». Un bouton « Enregistrer » par Site, ou un seul pour la modale, au choix de l'implémentation.

**Status:** ready-for-agent

**Back**
- [ ] `PUT /admin/users/:id/sites/:siteId/features` remplace les surcharges ADD de l'Utilisateur sur ce Site
- [ ] Après qu'on lui a coché `social.publish` sur un Site, la personne peut diffuser sur ce Site (route du Plugin WP), et plus après l'avoir décochée
- [ ] Une Fonctionnalité non ouverte sur le Site, d'Administration ou inconnue renvoie 400
- [ ] Les refus : Utilisateur agence, Utilisateur non rattaché, Utilisateur ou Site inconnu, Utilisateur client appelant (403 `agency-only`)

**Front**
- [ ] La modale d'un Utilisateur montre ses droits par Site et permet de les modifier
- [ ] Les Fonctionnalités non ouvertes sur un Site sont grisées
- [ ] La page est recettée à la main
