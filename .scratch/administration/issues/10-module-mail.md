# 10: Module mail (envoi réel des liens)

**What to build:** Les liens magiques partent enfin par e-mail : ceux de l'invitation et du renvoi depuis l'Administration, et ceux du secours demandés depuis la page de connexion. Aujourd'hui, le point d'envoi écrit le lien dans les logs en développement et n'envoie rien en production. Le README prévoit un module `core/mail/`.

**Blocked by:** aucun (la messagerie `manager-digital@eness.fr`, chez Infomaniak, est prête depuis le 2026-12-08)

Décisions (2026-12-08) :
- **Fournisseur** : le SMTP d'Infomaniak, avec `nodemailer` épinglé à une version exacte et stable, vérifiée sur npm au moment de l'installer. Port 465 : TLS direct ; un autre port : STARTTLS.
- **Configuration** : `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `MAIL_FROM` (`Manager Digital <manager-digital@eness.fr>` : Infomaniak veut l'adresse de la boîte authentifiée) et `MAIL_REPLY_TO` (`contact@eness.fr`, facultatif). Hors production, sans `SMTP_HOST`, le lien reste écrit dans les logs. Avec `NODE_ENV=production`, préproduction Vercel comprise, `SMTP_*` et `MAIL_FROM` sont obligatoires au démarrage. `.env.example` les documente.
- **Durée du lien** : le lien d'une invitation ou d'un renvoi depuis l'Administration vaut 7 jours ; celui du secours, demandé depuis la page de connexion, reste à 15 minutes. Tous restent à usage unique. `issueMagicLink` reçoit le type de lien.
- **Modèles** : deux e-mails en texte simple, en français.
  - **Invitation** (création, ou rattachement d'un Utilisateur client qui n'avait plus aucun Client) : un accès au Manager Digital vous a été ouvert, le lien, sa durée et son usage unique, et l'on peut aussi se connecter avec son compte eness s'il porte cet e-mail.
  - **Lien de connexion** (renvoi depuis l'Administration, secours) : le lien, sa durée, et « si vous n'avez rien demandé, ignorez cet e-mail ».
- **Échec d'envoi** : l'invitation et le renvoi réussissent quand même. Leurs réponses gagnent `email_sent` : vrai si l'e-mail est parti, faux s'il a échoué ou s'il n'y avait pas de lien (Utilisateur existant rattaché). Le secours garde sa réponse neutre ; l'échec est écrit dans les logs, sans le lien. Un lien n'est jamais écrit dans les logs de production.
- **Administration** : le bouton « Copier le lien » reste, en dépannage, et le lien copié est celui de l'e-mail. Après une invitation ou un renvoi, « Transmettez ce lien… » devient « Un e-mail a été envoyé à … ; ce lien sert en dépannage ». Si `email_sent` est faux alors qu'il y a un lien : « L'e-mail n'est pas parti : transmettez ce lien vous-même ».
- **Hors code** : l'authentification du domaine (SPF, DKIM d'Infomaniak dans le DNS de eness.fr) et le mot de passe SMTP dans Vaultwarden puis dans les variables Vercel, côté agence.

**Status:** done

**Back**
- [x] Une invitation envoie l'e-mail d'invitation, avec un lien valable 7 jours qui connecte la personne
- [x] Un renvoi depuis l'Administration envoie l'e-mail de lien de connexion, valable 7 jours ; le secours, valable 15 minutes
- [x] Un envoi en échec n'empêche ni l'invitation ni le renvoi, et la réponse porte `email_sent: false`
- [x] En production, le serveur refuse de démarrer sans la configuration SMTP

**Front**
- [x] Les textes d'invitation et de renvoi annoncent l'e-mail, ou son échec
- [ ] Un vrai e-mail est reçu sur une boîte de test (recette à la main, avec la configuration Infomaniak)

> **Mise en oeuvre** : module `core/mail/` (`Mailer`, SMTP par `nodemailer` 10.6.4, ou logs sans `SMTP_HOST` hors production) ; le point d'envoi `MailMagicLinkSender` compose les deux e-mails. Port 465 en TLS direct, sinon STARTTLS obligatoire (`requireTLS`). L'ADR 0003 est amendé (durée du lien d'invitation).
> **À savoir** : en développement, sans SMTP, l'e-mail est écrit dans les logs et `email_sent` vaut vrai.
> **Recette** : avec la configuration Infomaniak dans `server/.env` (`SMTP_HOST=mail.infomaniak.com`, `SMTP_PORT=465`, `SMTP_USER`, `SMTP_PASSWORD`, `MAIL_FROM`), inviter une adresse de test, puis renvoyer le lien et demander un lien de secours. Puis les mêmes variables dans Vercel (préproduction et production) avant le déploiement : sans elles, le serveur ne démarre plus.
