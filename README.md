# Manager Digital

## Elements techniques

L'application utilise un **monorepo utilisant npm workspaces** : un seul `package-lock.json` et un seul `node_modules`, à la racine.

```
manager-digital/
├── package.json   workspaces, scripts communs, overrides npm
├── server/        API backend
├── client/        Front web
└── README.md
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
cp server/.env.example server/.env   # puis renseigner DATABASE_URL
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
│  ├─ database/          # DatabaseService (Prisma)
│  ├─ common/            # briques techniques partagées
│  │  ├─ problems/       #   erreurs RFC 9457 (ProblemException + filtre)
│  │  └─ crypto/         #   chiffrement AES-GCM, jetons et hachage
│  ├─ auth/              # qui es-tu — SSO + lien magique + sessions
│  ├─ accounts/          # (à venir) qui existe — User, Client, Site (Administration)
│  ├─ authorization/     # as-tu le droit — Fonctionnalités, Packs, plafond par Site, GET /me
│  ├─ plugin-auth/       # OAuth du Plugin WP (ADR 0002) — jeton personne + Site
│  ├─ integrations/      # frontière externe — OAuth Meta, client Graph, jetons chiffrés
│  ├─ health/            # sonde app + postgres
│  ├─ ai/                # (à venir) abstraction LLM + prompts
│  ├─ mail/              # (à venir) envois transactionnels
│  └─ jobs/              # (à venir) file de tâches + scheduler
│
└─ modules/              # métier — ne s'importent jamais entre eux
   ├─ social/            # V1     Diffusion, relance, historique, flux entrant (Plugin WP)
   ├─ ads/               # (à venir) V1
   ├─ content/           # (à venir) V1
   ├─ agency/            # (à venir) V1   ← agrégateur
   ├─ reviews/           # (à venir) V1.1
   ├─ analytics/         # (à venir) V1.2
   └─ reports/           # (à venir) V1.3 ← agrégateur
````

### Architecture front-end

`// non définie !`
