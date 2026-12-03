# 04: Modifier et supprimer un Site

**What to build:** Depuis l'Administration, un Utilisateur agence modifie le nom, la description et les Fonctionnalités d'un Site, et peut le supprimer. On ne touche ni au domaine ni au Client du Site. La suppression a des conséquences lourdes, qui sont listées avant qu'on la confirme.

**Blocked by:** 03 (Créer des Sites et choisir leurs Fonctionnalités)

Décisions (2026-12-01) :
- **Modification** : `PATCH /admin/sites/:id` accepte `name`, `description` et `features`, partiellement, avec les règles du ticket 03. `features` remplace entièrement les Fonctionnalités du Site. Il renvoie 200 avec le Site à jour.
- **Champs figés** :
  - `domain` dans le corps renvoie 400 `site-domain-immutable` : c'est la donnée sensible, à traiter plus tard ;
  - `clientId` renvoie 400, car un Site ne change pas de Client.
- **Retrait de Fonctionnalités** : les Fonctionnalités du Site plafonnent les droits. Retirer `social.publish` d'un Site le retire à tous ses Utilisateurs, même via un Pack ou une surcharge, sans toucher à leurs Packs ni à leurs surcharges.
- **Suppression** : `DELETE /admin/sites/:id` renvoie 204. Les cascades existantes emportent les Fonctionnalités du Site, les Packs et surcharges propres à ce Site, les codes et autorisations du Plugin WP, et les Publications. Les Ressources rattachées sont détachées (`site_id` passe à `null`).
- **Site inconnu** : 404 `site-not-found`.
- **Front** :
  - « Modifier » ouvre le formulaire du Site dans la carte, pré-rempli, avec le domaine affiché grisé ;
  - « Supprimer » ouvre dans la carte, sans `confirm()`, un encadré qui liste les conséquences : le Plugin WP sera déconnecté, l'historique des Publications sera supprimé, les pages Meta seront détachées ;
  - il faut taper le mot de confirmation, le domaine avec ses points remplacés par des tirets (`dev2.eness-dev.com` donne `dev2-eness-dev-com`). Le bouton reste désactivé tant que le mot ne correspond pas ;
  - le mot de confirmation n'est vérifié que dans l'interface, l'API ne le reçoit pas.

**Status:** done

**Back**
- [x] `PATCH /admin/sites/:id` modifie le nom, la description et les Fonctionnalités du Site
- [x] Après le retrait d'une Fonctionnalité du Site, un Utilisateur qui l'avait par un Pack ne l'a plus sur ce Site (`/me` et routes du Plugin WP)
- [x] Un `domain` ou un `clientId` dans le corps renvoie 400 et ne change rien
- [x] `DELETE /admin/sites/:id` supprime le Site et ce qui en dépend, et les Ressources rattachées restent, détachées
- [x] Après suppression, le jeton du Plugin WP de ce Site est refusé
- [x] Un id inconnu renvoie 404 `site-not-found`, et un Utilisateur client 403 `agency-only`
- [x] Des tests HTTP couvrent la modification, les champs figés, le plafond après retrait et la suppression avec ses cascades

**Front**
- [x] On modifie un Site depuis la carte de son Client, et le domaine y est visible mais non modifiable
- [x] La suppression liste ses conséquences et n'est possible qu'après avoir tapé le bon mot de confirmation
- [x] Le Site disparaît de la carte sans recharger la page

> Plafond après retrait : vérifié par la route du Plugin WP (`/plugin/resources`, 403 `missing-feature`). `/me` ne renvoie aucun droit, seulement l'Utilisateur : il n'y a rien à y vérifier.
> Front vérifié par la compilation et le build ; l'essai dans le navigateur reste à faire sur la base de dev locale.
