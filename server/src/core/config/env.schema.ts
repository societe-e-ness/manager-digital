import { z } from "zod";

// "" (valeur vide de .env.example) vaut absence
const emptyAsAbsent = <T extends z.ZodType>(schema: T) => z.preprocess((v) => (v === "" ? undefined : v), schema);
const optionalUrl = emptyAsAbsent(z.url().optional());
const optionalText = emptyAsAbsent(z.string().optional());

const envSchema = z
  .object({
    NODE_ENV: z
      .enum(["development", "test", "production"])
      .default("development"),
    PORT: z.coerce.number().default(3000),
    APP_PUBLIC_URL: z.url(),
    // le front : les liens magiques y mènent (obligatoire en production)
    CLIENT_PUBLIC_URL: optionalUrl,

    DATABASE_URL: z.string().min(1),
    DIRECT_URL: z.string().min(1).optional(),

    // Clé AES-256 (32 octets en base64) : chiffrement des jetons en BDD
    // et signature HMAC du state OAuth.
    ENCRYPTION_KEY: z
      .string()
      .refine(
        (k) => Buffer.from(k, "base64").length === 32,
        "ENCRYPTION_KEY doit faire 32 octets en base64",
      ),

    // --- Meta (Facebook / Instagram Ads) ---
    META_ENABLED: z.stringbool().default(false),
    META_APP_ID: z.string().optional(),
    META_APP_SECRET: z.string().optional(),

    // --- SSO auth.eness (OpenID Connect) ---
    SSO_ENABLED: z.stringbool().default(false),
    OIDC_ISSUER: optionalUrl, // https://auth.eness.fr
    OIDC_CLIENT_ID: z.string().optional(),
    OIDC_CLIENT_SECRET: z.string().optional(),
    OIDC_RESOURCE: optionalUrl, // la valeur affichée par auth, slash final compris

    // --- Accès de revue Meta (ADR 0004) : actif seulement si les deux sont renseignées ---
    // empreinte SHA-256 (hexadécimal) du code donné aux testeurs Meta, jamais le code lui-même
    REVIEW_ACCESS_CODE_SHA256: emptyAsAbsent(
      z.string().regex(/^[0-9a-f]{64}$/i, "REVIEW_ACCESS_CODE_SHA256 doit être une empreinte SHA-256 en hexadécimal").optional(),
    ),
    REVIEW_ACCESS_EMAIL: emptyAsAbsent(z.email().optional()), // l'Utilisateur client de démo que le code ouvre

    // --- Passerelle IA : sans clé, la génération est désactivée et le reste fonctionne ---
    // une clé par environnement (dev, préprod, prod), créée sur la Console Anthropic de l'agence
    ANTHROPIC_API_KEY: optionalText,

    // --- E-mails : SMTP de la messagerie du Manager Digital (Infomaniak) ---
    SMTP_HOST: optionalText, // sans lui, hors production, les e-mails sont écrits dans les logs
    SMTP_PORT: emptyAsAbsent(z.coerce.number().default(465)), // 465 : TLS direct ; sinon STARTTLS
    SMTP_USER: optionalText,
    SMTP_PASSWORD: optionalText,
    MAIL_FROM: optionalText, // "Manager Digital <manager-digital@eness.fr>" : Infomaniak veut la boîte authentifiée
    MAIL_REPLY_TO: optionalText,
  })
  .superRefine((env, ctx) => {
    if (env.SSO_ENABLED && !(env.OIDC_ISSUER && env.OIDC_CLIENT_ID && env.OIDC_CLIENT_SECRET && env.OIDC_RESOURCE)) {
      ctx.addIssue({
        code: "custom",
        message: "OIDC_ISSUER, OIDC_CLIENT_ID, OIDC_CLIENT_SECRET et OIDC_RESOURCE sont requis quand SSO_ENABLED=true",
      });
    }
    if (env.NODE_ENV === "production" && !env.CLIENT_PUBLIC_URL) {
      ctx.addIssue({ code: "custom", message: "CLIENT_PUBLIC_URL est requis en production" });
    }
    if (env.NODE_ENV === "production" && !env.SMTP_HOST) {
      ctx.addIssue({ code: "custom", message: "SMTP_HOST est requis en production : les liens magiques partent par e-mail" });
    }
    const smtpMissing = (["SMTP_USER", "SMTP_PASSWORD", "MAIL_FROM"] as const).filter((key) => !env[key]);
    if (env.SMTP_HOST && smtpMissing.length > 0) {
      ctx.addIssue({ code: "custom", message: `${smtpMissing.join(", ")} requis quand SMTP_HOST est renseigné` });
    }
    if (Boolean(env.REVIEW_ACCESS_CODE_SHA256) !== Boolean(env.REVIEW_ACCESS_EMAIL)) {
      ctx.addIssue({
        code: "custom",
        message: "REVIEW_ACCESS_CODE_SHA256 et REVIEW_ACCESS_EMAIL vont ensemble : renseigner les deux, ou aucune",
      });
    }
    if (env.META_ENABLED && !(env.META_APP_ID && env.META_APP_SECRET)) {
      ctx.addIssue({
        code: "custom",
        message: "META_APP_ID et META_APP_SECRET sont requis quand META_ENABLED=true",
      });
    }
  });

export type Env = z.infer<typeof envSchema>;

/** À passer à ConfigModule.forRoot({ validate }). Lève une erreur lisible au démarrage. */
export function validateEnv(config: Record<string, unknown>): Env {
  const result = envSchema.safeParse(config);
  if (!result.success) {
    throw new Error(
      `Variables d'environnement invalides :\n${z.prettifyError(result.error)}`,
    );
  }
  return { ...result.data, CLIENT_PUBLIC_URL: result.data.CLIENT_PUBLIC_URL ?? "http://localhost:5173" };
}

export default envSchema;
