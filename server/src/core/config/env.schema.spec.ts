import { validateEnv } from "./env.schema";

// le minimum pour démarrer, hors SMTP
const BASE = {
  APP_PUBLIC_URL: "https://manager.test/api",
  CLIENT_PUBLIC_URL: "https://manager.test",
  DATABASE_URL: "postgresql://localhost/manager",
  ENCRYPTION_KEY: Buffer.alloc(32).toString("base64"),
};

const SMTP = {
  SMTP_HOST: "mail.infomaniak.com",
  SMTP_PORT: "465",
  SMTP_USER: "manager-digital@eness.fr",
  SMTP_PASSWORD: "secret",
  MAIL_FROM: "Manager Digital <manager-digital@eness.fr>",
};

describe("validateEnv : clé de la Passerelle IA", () => {
  it("garde la clé Anthropic quand elle est renseignée", () => {
    expect(validateEnv({ ...BASE, ANTHROPIC_API_KEY: "sk-ant-test" })).toMatchObject({ ANTHROPIC_API_KEY: "sk-ant-test" });
  });

  it("démarre avec une clé vide, qui vaut absence (génération désactivée)", () => {
    expect(validateEnv({ ...BASE, ANTHROPIC_API_KEY: "" }).ANTHROPIC_API_KEY).toBeUndefined();
  });
});

describe("validateEnv : SMTP", () => {
  it("en production, refuse de démarrer sans SMTP", () => {
    expect(() => validateEnv({ ...BASE, NODE_ENV: "production" })).toThrow(/SMTP_HOST/);
  });

  it("en production, démarre avec le SMTP complet", () => {
    expect(validateEnv({ ...BASE, ...SMTP, NODE_ENV: "production" })).toMatchObject({ SMTP_PORT: 465 });
  });

  it("refuse un SMTP incomplet, quel que soit l'environnement", () => {
    expect(() => validateEnv({ ...BASE, ...SMTP, SMTP_PASSWORD: "", NODE_ENV: "development" })).toThrow(/SMTP_PASSWORD/);
  });

  it("en développement, démarre sans SMTP (les e-mails vont dans les logs)", () => {
    expect(() => validateEnv({ ...BASE, NODE_ENV: "development", SMTP_HOST: "" })).not.toThrow();
  });
});
