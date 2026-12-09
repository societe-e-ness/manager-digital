import { config } from "dotenv";
import { testDatabaseUrl } from "./support/test-database";

// Lu avant chaque fichier de test unitaire : comme pour les e2e, la base est celle des tests,
// jamais celle de .env (la base distante). Les migrations y sont appliquées par `npm run test:e2e`.
config({ quiet: true });

process.env.DATABASE_URL = testDatabaseUrl();
process.env.DIRECT_URL = process.env.DATABASE_URL;
