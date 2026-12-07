# 10: Module mail (envoi réel des liens)

**What to build:** Les liens magiques partent enfin par e-mail : ceux de l'invitation et du renvoi depuis l'Administration, et ceux du secours demandés depuis la page de connexion. Aujourd'hui, le point d'envoi écrit le lien dans les logs en développement et n'envoie rien en production. Le README prévoit un module `core/mail/`.

**Blocked by:** une messagerie configurée pour le Manager Digital (pas encore créée au 2026-12-07)

Pistes (2026-12-07), à trancher au triage :
- **Fournisseur** : le SMTP de l'agence, avec `nodemailer` épinglé à une version exacte, ou l'API HTTP d'un fournisseur, appelée avec `fetch`, sans dépendance.
- **Configuration** : `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `MAIL_FROM`. Sans `SMTP_HOST` en développement, on garde l'écriture dans les logs ; en production, la variable devient obligatoire au démarrage.
- **Contenu** : un e-mail d'invitation et un e-mail de lien de secours, en texte simple.
- **Administration** : le bouton « Copier le lien » reste, en dépannage. Le texte de l'invitation (« Transmettez ce lien… ») devient « Un e-mail a été envoyé ; ce lien sert en dépannage », et le lien copié est le même que celui de l'e-mail (relevé à la revue du ticket 06).

**Status:** needs-triage
