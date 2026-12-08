# L'agence crée les Utilisateurs ; première connexion par lien magique ou par SSO

Personne ne crée son propre compte dans le Manager Digital : l'agence invite chaque Utilisateur depuis l'Administration, ce qui le crée avec son e-mail. Le SSO ne crée jamais d'Utilisateur. À la première connexion SSO, il rattache le compte auth.eness à l'Utilisateur qui porte le même e-mail, puis le reconnaît par son identifiant SSO. La première connexion peut donc se faire par SSO, si le compte auth.eness porte le même e-mail, ou par le lien magique que l'invitation produit. Cette décision complète l'ADR 0001 sans le contredire : le SSO reste le parcours principal, et le lien magique garde son rôle de secours. On a écarté la création automatique d'un Utilisateur à sa première connexion SSO : un compte auth.eness ne dit pas à quels Clients la personne a accès, et c'est à l'agence de le décider.

## Conséquences

- L'e-mail saisi à l'invitation doit être celui du compte auth.eness. S'ils diffèrent, le SSO refuse la connexion (`sso-unknown-user`), mais le lien magique continue de marcher. L'Administration affiche si le SSO est déjà relié, pour qu'on repère ce cas.
- La création du compte auth.eness reste une démarche de l'agence, en dehors du Manager Digital.
- Le lien d'une invitation est un lien magique ordinaire : même durée de validité (15 minutes), usage unique. L'agence prévient la personne quand elle le lui transmet.
- Le commentaire du schéma qui réserve le lien magique aux Utilisateurs client est faux depuis l'ADR 0001 : il est à corriger.
