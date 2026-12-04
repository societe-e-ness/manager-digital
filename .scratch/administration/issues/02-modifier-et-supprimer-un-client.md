# 02: Modifier et supprimer un Client

**What to build:** Depuis sa carte dans l'Administration, un Utilisateur agence modifie les informations d'un Client et peut le supprimer. On ne supprime pas un Client tant qu'il a des Sites, et la suppression demande de taper un mot de confirmation, pour qu'on ne la fasse pas par mégarde.

**Blocked by:** 01 (Page Administration : lister et créer des Clients)

Décisions (2026-12-01) :
- **Modification** : `PATCH /admin/clients/:id` accepte tous les champs du Client (nom, contact, adresse, SIRET), partiellement, avec les mêmes règles qu'à la création. Il renvoie 200 avec le Client mis à jour et 409 `client-name-taken` ou `client-siret-taken` sur un doublon. Le Client lui-même n'est pas compté comme doublon.
- **Suppression** : `DELETE /admin/clients/:id` renvoie 204.
  - Elle est refusée tant que le Client a au moins un Site : 409 `client-has-sites` avec `siteCount`.
  - Sinon, ses liens Utilisateur–Client (`user_client`) et ses Intégrations partent avec lui, par les cascades existantes.
- **Client inconnu** : 404 `client-not-found` sur le PATCH comme sur le DELETE.
- **Front** :
  - un bouton « Modifier » ouvre le formulaire du Client dans sa carte, pré-rempli ;
  - un bouton « Supprimer » ouvre dans la carte une confirmation, sans `confirm()`. Elle prévient que les Intégrations Meta du Client seront supprimées, et demande de taper le mot de confirmation : le nom en minuscules, les espaces remplacés par des tirets (« Boulangerie Martin » donne `boulangerie-martin`). Le bouton de suppression reste désactivé tant que le mot ne correspond pas ;
  - le mot de confirmation n'est vérifié que dans l'interface, l'API ne le reçoit pas ;
  - le refus `client-has-sites` s'affiche dans la carte.

**Status:** done

**Back**
- [x] `PATCH /admin/clients/:id` modifie un ou plusieurs champs et renvoie le Client à jour
- [x] Un nom ou un SIRET déjà pris par un autre Client renvoie 409. Renvoyer ses propres valeurs ne provoque pas d'erreur
- [x] `DELETE /admin/clients/:id` supprime un Client sans Site, ainsi que ses liens Utilisateur–Client et ses Intégrations
- [x] Un Client qui a des Sites n'est pas supprimé : 409 `client-has-sites`
- [x] Un id inconnu renvoie 404 `client-not-found`, et un Utilisateur client 403 `agency-only`
- [x] Des tests HTTP couvrent la modification, les doublons, la suppression et le refus

**Front**
- [x] On modifie un Client depuis sa carte, et la carte se met à jour sans recharger la page
- [x] La suppression n'est possible qu'après avoir tapé le bon mot de confirmation, et le Client disparaît de la liste
- [x] La confirmation mentionne la suppression des Intégrations Meta, et le refus « le Client a des Sites » s'affiche clairement

> Front vérifié par la compilation et le build seulement : pas d'essai dans le navigateur, le serveur de dev visant la base Supabase distante. À essayer à la main une fois la base locale de développement en place.
