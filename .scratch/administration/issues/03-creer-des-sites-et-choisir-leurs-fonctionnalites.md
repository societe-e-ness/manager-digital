# 03: Créer des Sites et choisir leurs Fonctionnalités

**What to build:** Depuis la carte d'un Client dans l'Administration, un Utilisateur agence ajoute un Site : son domaine, un nom, une description, et les Fonctionnalités du Site, c'est-à-dire ce que l'agence ouvre sur ce Site. Aujourd'hui, Sites et Fonctionnalités du Site ne se créent qu'en base. Le domaine est la donnée sensible, car le Plugin WP retrouve son Site grâce à lui.

**Blocked by:** 01 (Page Administration : lister et créer des Clients)

Décisions (2026-12-01) :
- **Migration** sur `site` : `name` (obligatoire, renseigné avec le domaine pour les Sites existants) et `description` (facultative). Un `down.sql` est fourni et vérifié.
- **Domaine** : il est normalisé à la création, et une URL collée est ramenée à son nom d'hôte. `https://www.Exemple.fr/blog/` devient `exemple.fr` : schéma, chemin, port et `www.` retirés, tout en minuscules. Il doit rester un nom d'hôte valide (400). Il est unique : 409 `site-domain-taken` avec le Client qui le possède (`clientId`, `clientName`). La normalisation doit correspondre à `domainCandidates` du Plugin WP (`core/plugin-auth`), pour que le Plugin retrouve bien le Site.
- **Règles** : `name` est obligatoire et nettoyé des espaces en bord (400). `description` fait au plus 1000 caractères (400).
- **Fonctionnalités du Site** : la création reçoit `features`, une liste de slugs, qui remplit `site_feature`. Un slug inconnu, ou un slug `admin.*`, renvoie 400.
- **API** (Problem Details) :
  - `GET /admin/features` liste les Fonctionnalités (`slug`, `name`), hors `admin.*` ;
  - `POST /admin/clients/:id/sites` renvoie 201 avec le Site créé et ses Fonctionnalités, ou 404 `client-not-found` ;
  - `GET /admin/clients` renvoie désormais, pour chaque Site, son nom, sa description et ses Fonctionnalités.
- **Front** :
  - un formulaire « Ajouter un Site » dans la carte du Client : domaine, nom, description et cases à cocher des Fonctionnalités ;
  - les Fonctionnalités `social.*` sont pré-cochées ;
  - chaque Site apparaît dans la carte avec son nom, son domaine et ses Fonctionnalités ;
  - le refus `site-domain-taken` s'affiche avec le nom du Client qui possède le domaine.
- **Portée du nom** : le nom du Site ne s'affiche que dans l'Administration pour l'instant. Les autres écrans et le Plugin WP continuent d'utiliser le domaine.

**Status:** done

**Back**
- [x] `GET /admin/features` renvoie les Fonctionnalités sans les `admin.*`
- [x] `POST /admin/clients/:id/sites` crée un Site rattaché au Client, avec ses Fonctionnalités du Site
- [x] Une URL complète est enregistrée comme nom d'hôte sans `www.`, et un domaine déjà pris renvoie 409 `site-domain-taken` avec le Client qui le possède
- [x] Un nom vide, une description trop longue, un domaine invalide ou une Fonctionnalité inconnue ou `admin.*` renvoient 400
- [x] Un Site créé ici est retrouvé par la connexion OAuth du Plugin WP depuis `https://www.<domaine>/`
- [x] La migration renseigne `name` avec le domaine pour les Sites existants, et son `down.sql` a été vérifié
- [x] Des tests HTTP couvrent la création, la normalisation du domaine, les doublons et chaque refus

**Front**
- [x] On ajoute un Site depuis la carte d'un Client, et il apparaît sans recharger la page
- [x] Les Fonctionnalités `social.*` sont pré-cochées, et aucune `admin.*` n'est proposée
- [x] Un domaine déjà pris affiche le nom du Client qui le possède

> Front vérifié par la compilation et le build seulement : la migration `site_card` reste à appliquer sur la base de dev locale avant l'essai dans le navigateur.
