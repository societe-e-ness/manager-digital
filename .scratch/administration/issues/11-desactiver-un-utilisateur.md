# 11: Désactiver un Utilisateur

**What to build:** L'agence peut couper complètement l'accès d'un Utilisateur, en particulier d'un membre de l'agence qui part : il n'a pas de Client dont on pourrait le retirer. Le supprimer n'est pas une option, car la suppression échoue dès qu'il a connecté une Intégration (lien obligatoire vers son créateur), ce qui est probable pour l'agence.

**Blocked by:** 09 (Équipe agence)

Pistes (2026-12-07), à trancher au triage :
- une colonne `disabled_at` sur l'Utilisateur ;
- contrôlée partout où l'on entre : demande et vérification du lien magique, connexion SSO, sessions en cours (révoquées), jetons du Plugin WP (révoqués) ;
- réactivation possible ;
- un bouton « Désactiver » dans les pages Clients et Agence, avec confirmation ;
- que deviennent les Intégrations qu'il a créées : elles restent, à vérifier.

**Status:** needs-triage
