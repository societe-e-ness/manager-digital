# 11: Désactiver un Utilisateur

**What to build:** L'agence peut couper complètement l'accès d'un Utilisateur, en particulier d'un membre de l'agence qui part : il n'a pas de Client dont on pourrait le retirer. Le supprimer n'est pas une option, car la suppression échoue dès qu'il a connecté une Intégration (lien obligatoire vers son créateur), ce qui est probable pour l'agence.

**Blocked by:** 09 (Équipe agence)

Pistes (2026-12-07), à trancher au triage :
- une colonne `disabled_at` sur l'Utilisateur ;
- contrôlée partout où l'on entre : demande et vérification du lien magique, connexion SSO, sessions en cours (révoquées), jetons du Plugin WP (révoqués) ;
- réactivation possible ;
- un bouton « Désactiver » dans les pages Clients et Agence, avec confirmation ;
- que deviennent les Intégrations qu'il a créées : elles restent, à vérifier.

Décisions (2026-12-09) :
- colonne `disabled_at DateTime?` sur `users` (null = actif), migration écrite à la main ;
- désactiver, en une transaction : révoque toutes ses sessions et tous ses jetons du Plugin WP, invalide ses liens magiques non utilisés. Ses rattachements aux Clients, ses droits et ses Intégrations restent : la réactivation lui rend tout ;
- contrôles à l'entrée : la demande de secours n'envoie rien (204 neutre) ; un lien est refusé (`magic-link-invalid`) ; le SSO renvoie vers `/connexion?erreur=user-disabled` ; une session en cours est refusée ; le Plugin WP ne peut plus échanger un code, et son jeton est refusé ;
- `POST /admin/users/:id/disable` et `POST /admin/users/:id/enable` (agence seulement), idempotentes, renvoient l'Utilisateur avec `disabled_at`. Agence comme client ; vaut pour tous ses Clients. Pas soi-même (409 `user-is-self`) ; inconnu : 404 `user-not-found` ;
- sur un Utilisateur désactivé : « Renvoyer le lien » et l'invitation dans un Client sont refusés (409 `user-disabled`) ; ses droits restent modifiables ;
- front au strict minimum (il va changer juste après) : dans la vue d'un Utilisateur (pages Agence et Clients), « Désactiver » puis « Confirmer la désactivation » sur place ; statut « Désactivé », bouton « Réactiver », « Renvoyer le lien » masqué. Les désactivés restent dans les listes.

## Acceptance criteria

- [x] Désactiver coupe une session ouverte (401), un ancien lien, la demande de secours (rien n'est envoyé), la connexion SSO et le jeton du Plugin WP
- [x] Réactiver : la personne se reconnecte et retrouve ses Clients et ses droits
- [x] Pas soi-même (409), inconnu (404), réservé à l'agence (403)
- [x] Renvoyer le lien ou inviter un Utilisateur désactivé : 409 `user-disabled`
- [ ] Front : Désactiver / Réactiver et le statut « Désactivé » dans les pages Agence et Clients

**Status:** done (recette du front à faire)
