# Procédure : ouvrir et fermer l'accès de revue Meta

Pendant l'App Review, les testeurs de Meta se connectent au Manager Digital avec un code d'accès qui ouvre l'Utilisateur client de démo ([ADR 0004](../adr/0004-code-d-acces-pour-la-revue-meta.md), [spec](../specs/acces-revue-meta.md)). Hors revue, l'accès est fermé.

## Prérequis (une fois, depuis l'Administration)

- Un Client de démo, et son Site WordPress de démo avec le Plugin WP installé.
- Un Utilisateur client de démo, invité avec une adresse de l'agence et rattaché à ce Client.
- Sur ce Site, les Fonctionnalités `social.read`, `social.publish` et `social.manage` pour cet Utilisateur.

## Ouvrir l'accès

1. Tirer un code et calculer son empreinte (32 caractères aléatoires) :

   ```bash
   node -e "const c=require('node:crypto');const code=c.randomBytes(24).toString('base64url');console.log('code :', code);console.log('empreinte :', c.createHash('sha256').update(code).digest('hex'))"
   ```

2. Ranger le code dans Vaultwarden. Il ne va nulle part ailleurs, sauf dans les notes de revue.
3. Dans la configuration du serveur (variables d'environnement Vercel en préproduction et en production), renseigner :
   - `REVIEW_ACCESS_CODE_SHA256` : l'empreinte ;
   - `REVIEW_ACCESS_EMAIL` : l'e-mail de l'Utilisateur client de démo.

   Puis redéployer : la configuration n'est lue qu'au démarrage.
4. Vérifier : ouvrir `<URL du front>/connexion?revue`, saisir le code, arriver connecté en tant qu'Utilisateur de démo.
5. Coller les notes de revue ci-dessous dans la soumission, avec l'URL et le code.

## Fermer l'accès (après la décision de Meta)

1. Vider `REVIEW_ACCESS_CODE_SHA256` et `REVIEW_ACCESS_EMAIL`, puis redéployer : la route de connexion par code n'existe plus.
2. Désactiver l'Utilisateur de démo dans l'Administration : ses sessions encore ouvertes sont coupées tout de suite.
3. Sur la page Réseaux sociaux du Site de démo, détacher les Ressources connectées par les testeurs et déconnecter leurs Intégrations.
4. Supprimer le code de Vaultwarden.

Pour une nouvelle revue : réactiver l'Utilisateur de démo et tirer un nouveau code.

## Notes de revue pour Meta (brouillon)

Les testeurs lisent l'anglais. Remplacer les valeurs entre chevrons.

```text
Manager Digital is our agency's platform. Our clients write news articles on their WordPress site
(with our WordPress plugin) and share them to their Facebook Page and Instagram account.

Access (no account needed):
1. Open <front URL>/connexion?revue
2. Enter the access code: <code> and click "Se connecter".
   Do this first: the WordPress plugin authorization below relies on this session.

Test steps:
3. Go to "Réseaux sociaux" > "Comptes connectés" and connect your Facebook account
   (pages_show_list, pages_read_engagement, instagram_basic).
4. Attach one of your Pages (and its Instagram account) to the demo site.
5. Open the demo WordPress admin: <WordPress URL>/wp-admin (user: <login>, password: <password>).
6. In the plugin, authorize the Manager Digital, then write a news article and share it to your Page
   and Instagram account (pages_manage_posts, instagram_content_publish).
7. The plugin lists the Page's posts, including the one just published (pages_read_user_content).
```
