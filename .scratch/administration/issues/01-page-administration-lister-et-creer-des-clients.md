# 01: Page Administration : lister et créer des Clients

**What to build:** Une page `/administration` du Manager Digital, réservée aux Utilisateurs agence, liste tous les Clients et permet d'en créer. Aujourd'hui, les Clients ne se créent qu'en base. Le Client s'enrichit d'un contact, d'une adresse et d'un SIRET. Ce ticket pose aussi le socle de l'Administration : la garde agence, le module `core/accounts/`, la page et son lien depuis l'accueil.

**Contraintes (reprises du ticket 13 des intégrations RS) :**
- **Une interface pour faire les manipulations, avant tout.** Un minimum d'UI, propre et agréable à regarder : pas de design system, pas de bibliothèque de composants, pas de nouvelle dépendance front.
- **Modifications du front tenues au minimum.** Une page, dans le style des pages existantes, sans store ni client API générique.

**Blocked by:** 00 (Aligner l'arborescence back sur le README)

Décisions (2026-12-01) :
- **Accès** : toute route `/admin/*` exige une session d'Utilisateur agence (`type` AGENCY), que la connexion soit faite en SSO ou par lien magique. Un Utilisateur client reçoit un 403 `agency-only`, une absence de session un 401 comme ailleurs. La garde vit dans `core/authorization/`.
- **Fonctionnalité `admin.clients`** : ajoutée au seed pour plus tard, mais pas contrôlée. Seul le type d'Utilisateur compte.
- **Back** : un `AccountsModule` dans `core/accounts/` (contrôleur et service des Clients, puis des Sites dans les tickets suivants).
- **Migration** sur `client` : `contact_name`, `contact_email`, `contact_phone`, `address` (texte multiligne) et `siret`, tous facultatifs. L'unicité du nom sans tenir compte des majuscules se fait par un index unique sur `lower(name)`, celle du SIRET par un index unique (plusieurs `null` sont permis). Un `down.sql` est fourni et vérifié.
- **Règles** :
  - `name` est obligatoire, nettoyé des espaces en bord, et unique sans tenir compte des majuscules (409 `client-name-taken`) ;
  - `contactEmail` doit être un e-mail valide (400) ;
  - `siret` est débarrassé de ses espaces, doit faire 14 chiffres (400) et être unique s'il est renseigné (409 `client-siret-taken`).
- **API** (Problem Details) :
  - `GET /admin/clients` renvoie tous les Clients triés par nom, avec leurs champs et leurs Sites (`id`, `domain`) ;
  - `POST /admin/clients` renvoie 201 avec le Client créé.
- **Front** :
  - une page `/administration` avec un formulaire de création dans la page, puis une carte par Client (nom, contact, adresse, SIRET, liste de ses Sites en lecture seule pour l'instant) ;
  - un champ de filtre par nom, appliqué côté front, et pas de pagination ;
  - le lien vers la page, sur l'accueil, n'apparaît que pour un Utilisateur agence ;
  - les erreurs de l'API s'affichent dans la page.
- **Feuille de style commune** : `pages/ReseauxSociauxPage.css` devient `client/src/styles.css`, importée une seule fois dans `main.tsx`. Les pages qui l'importaient (accueil, `/connexion`, `/autoriser`, `/reseaux-sociaux`) retirent leur `import`, et les classes `rs-` gardent leur nom.
- **Vocabulaire** : `GLOSSARY.md` porte déjà Fonctionnalité, Fonctionnalités du Site, Pack et Administration. Le commentaire de `SiteFeature` dans `schema.prisma` est corrigé pour parler des Fonctionnalités du Site, sans le mot « module ».

**Status:** ready-for-agent

**Back**
- [ ] Un Utilisateur client reçoit 403 `agency-only` sur `/admin/clients`. Un Utilisateur agence y accède, qu'il soit connecté en SSO ou par lien magique
- [ ] `GET /admin/clients` renvoie tous les Clients triés par nom, avec leurs nouveaux champs et leurs Sites
- [ ] `POST /admin/clients` crée un Client. Un nom déjà pris, même avec d'autres majuscules, renvoie 409 `client-name-taken`, et un SIRET déjà pris 409 `client-siret-taken`
- [ ] Un nom vide, un e-mail invalide ou un SIRET qui n'a pas 14 chiffres une fois les espaces retirés renvoient 400
- [ ] La Fonctionnalité `admin.clients` est présente dans le seed
- [ ] La migration ajoute les champs et les index sans perdre de Clients existants, et son `down.sql` a été vérifié
- [ ] Des tests HTTP couvrent la garde, la liste, la création et chaque refus

**Front**
- [ ] La page `/administration` liste les Clients et permet d'en créer un. Le nouveau Client apparaît sans recharger la page
- [ ] Le filtre restreint les cartes affichées par nom
- [ ] L'accueil montre le lien vers l'Administration à un Utilisateur agence, et pas à un Utilisateur client
- [ ] La feuille commune est importée une seule fois dans `main.tsx`, et les pages existantes gardent leur apparence
