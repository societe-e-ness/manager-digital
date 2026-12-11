# Manager Digital

## Elements techniques

L'application utilise un **monorepo utilisant npm workspaces** : un seul `package-lock.json` et un seul `node_modules`, à la racine.

```
manager-digital/
├── package.json   workspaces, scripts communs, overrides npm
├── server/        API backend
├── client/        Front web
├── README.md
├── GLOSSARY.md    Termes canoniques utilisés pour les entités de l'app.
└── WORKFLOW.md    Intégration d'une feature, de l'issue au merge.
```

### Commandes (depuis la racine)

#### Basiques

```sh
npm install              # installe server et client
npm run build            # build des deux workspaces
npm run typecheck        # vérification TypeScript des deux workspaces
npm run dev:server       # API en mode watch (port 3000)
npm run dev:client       # front Vite (port 5173)
```

**Important** : Pour ajouter une dépendance à un workspace, toujours depuis la racine :

```sh
npm install --save-exact <paquet>@<version> -w server
npm install --save-exact <paquet>@<version> -w client
```

#### Démarrage concret

```sh
cp server/.env.example server/.env   # renseigner DATABASE_URL et DIRECT_URL
npm install                          # depuis la racine
npm run build -w server              # lance prisma generate puis nest build
npm run dev:server
```

### Tests

```sh
npm run test -w server       # tests unitaires
npm run test:e2e -w server   # tests HTTP : application complète sur une base de test
```

### Stack technique

#### Frontend (`client/`)

| Outil                | Utilité                                                  |
| -------------------- | -------------------------------------------------------- |
| React / React DOM    | Construction de l'interface en composants                |
| Vite                 | Serveur de développement et build du front               |
| @vitejs/plugin-react | Fait comprendre React (JSX, rechargement à chaud) à Vite |
| React Router         | Navigation entre les pages                               |
| TypeScript           | Typage : détecte les erreurs avant l'exécution           |

#### Backend (`server/`)

| Outil           | Utilité                                                        |
| --------------- | -------------------------------------------------------------- |
| Node.js         | Exécute le JavaScript côté serveur                             |
| NestJS          | Framework de l'API : routes, modules, injection de dépendances |
| TypeScript      | Typage : détecte les erreurs avant l'exécution                 |
| Prisma          | Schéma de la base et migrations                                |
| @prisma/client  | Requêtes typées vers la base depuis le code                    |
| Base de données | PostgreSQL : stockage des données                              |

### Architecture back-end

````
src/
├─ main.ts
├─ app.module.ts
│
├─ core/                 # socle — n'importe jamais modules/
│  ├─ config/            # env validé et typé
│  ├─ database/          # PrismaService
│  ├─ common/            # guards, filters, decorators, DTO techniques
│  ├─ auth/              # qui es-tu — SSO + magic link + sessions
│  ├─ accounts/          # qui existe — User, Client, Site
│  ├─ authorization/     # as-tu le droit — rôles, fonctionnalités, FeatureGuard
│  ├─ integrations/      # frontière externe — OAuth, connecteurs, credentials
│  ├─ ai/                # abstraction LLM + prompts
│  ├─ mail/              # envois transactionnels
│  ├─ jobs/              # BullMQ + scheduler (worker uniquement)
│  └─ health/            # sonde app + postgres + redis
│
└─ modules/              # métier — ne s'importent jamais entre eux
   ├─ reviews/           # V1.1
   ├─ analytics/         # V1.2
   ├─ reports/           # V1.3   ← agrégateur
   ├─ ads/               # V1
   ├─ content/           # V1
   ├─ social/            # V1
   └─ agency/            # V1     ← agrégateur```
````

Le back est **Feature Driven** : ce sont les fonctionnalités que l'API sert en premier, et elles qui orientent l'architecture globale. Et le développement de chacune de ces fonctionnalités est lui **Test Driven** : on définit le comportement en premier, puis on développe les fonctionnalités pour qu'elles fassent passer les tests. (claude.md à écrire, ou indiquer qu'il vienne lire ici)

### Architecture front-end

`// non définie !`

### CI/CD

#### Avant de contribuer

- **[GLOSSARY.md](GLOSSARY.md)** : le vocabulaire du métier (Client, Site, Fonctionnalité, Pack, Ressource, Actualité…), avec les synonymes à éviter. Le code, les specs, les tickets et l'interface emploient ces termes et pas d'autres. À lire avant d'écrire une spec ou de nommer une entité, une route ou une table. Un terme manque ou change de sens ? On met d'abord le glossaire à jour.
- **[WORKFLOW.md](WORKFLOW.md)** : les sept étapes d'une feature, de l'issue à `main` (issue et branche liées, PR, relecture, squash and merge, nettoyage). À suivre pour toute nouvelle feature. La façon de faire avec les skills est dans [docs/workflow-skills.md](docs/workflow-skills.md).

#### Intégration continue

`.github/workflows/ci.yml` tourne sur chaque pull request et chaque commit de `main`, sur une machine jetable, sans aucun secret ni accès aux bases réelles :

| Job                   | Vérifie                                                                  |
| --------------------- | ------------------------------------------------------------------------ |
| Typage et build       | Schéma Prisma valide, `typecheck` et `build` des deux workspaces         |
| Tests                 | Tests unitaires et tests HTTP (e2e) du serveur, sur un Postgres 16 vide  |
| Audit des dépendances | Aucune faille de niveau `high` dans les dépendances de production        |

Dependabot (`.github/dependabot.yml`) ouvre chaque mois une PR groupée pour les versions mineures et correctifs, une PR par version majeure, et une pour les actions de la CI.

#### Déploiement

Vercel (`vercel.json`) sert le front et l'API sur le même domaine, l'API sous `/api`. La production n'est jamais mise à jour automatiquement (le déploiement automatique de `main` est désactivé) : elle se fait à la main, depuis l'interface Vercel, en choisissant le commit de `main` à publier.
