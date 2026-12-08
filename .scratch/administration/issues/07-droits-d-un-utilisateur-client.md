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

**Status:** done

**Back**
- [x] `PUT /admin/users/:id/sites/:siteId/features` remplace les surcharges ADD de l'Utilisateur sur ce Site
- [x] Après qu'on lui a coché `social.publish` sur un Site, la personne peut diffuser sur ce Site (route du Plugin WP), et plus après l'avoir décochée
- [x] Une Fonctionnalité non ouverte sur le Site, d'Administration ou inconnue renvoie 400
- [x] Les refus : Utilisateur agence, Utilisateur non rattaché, Utilisateur ou Site inconnu, Utilisateur client appelant (403 `agency-only`)

**Front**
- [x] La modale d'un Utilisateur montre ses droits par Site et permet de les modifier
- [x] Les Fonctionnalités non ouvertes sur un Site sont grisées
- [ ] La page est recettée à la main

> **Fonctionnalité fermée depuis** : sa surcharge reste à la fermeture, sans effet sous le plafond (elle revient si l'agence rouvre la Fonctionnalité). La liste envoyée remplace toutes les surcharges ADD du Site : la case, grisée avec « non ouverte sur ce Site », reste cochée et peut être décochée, mais on ne redonne pas une Fonctionnalité fermée (400). La réponse et `rights` donnent toutes les surcharges ADD propres au Site (corrigé à la revue : la première version ne permettait pas de la retirer).
> **Surcharge REMOVE** sur la même Fonctionnalité et le même Site : elle l'emporte et n'est pas touchée ; la case cochée est ignorée (aucune interface ne crée de REMOVE aujourd'hui).
> **Front** : un seul bouton « Enregistrer les droits » pour la modale, qui n'envoie que les Sites modifiés. Les droits s'affichent aussi juste après une invitation, sous le lien à copier.
