# Manager Digital

## Elements techniques

L'application utilise un **monorepo utilisant npm workspaces** : un seul `package-lock.json` et un seul `node_modules`, à la racine.

```
manager-digital/
├── package.json   workspaces, scripts communs, overrides npm
├── server/        API backend
├── client/        Front web
└── README.md
└── GLOSSARY.md   Termes canoniques utilisés pour les entités de l'app.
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
