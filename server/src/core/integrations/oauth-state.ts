import { UnauthorizedException } from "@nestjs/common";
import { createHmac } from "node:crypto";
import type { IntegrationProvider } from "../../generated/prisma/client";

const STATE_TTL_MS = 10 * 60 * 1000;

export interface OAuthStatePayload {
  clientId: number | null; // null = accès de l'agence
  userId: number; // qui a lancé la connexion
}

/**
 * Le state OAuth signé (anti-CSRF), commun à Meta et Google.
 * Format : "<payload base64url>.<signature HMAC base64url>". Il porte le fournisseur :
 * un state lancé vers Meta est refusé au retour de Google, et inversement.
 */
export function signOAuthState(key: string, provider: IntegrationProvider, payload: OAuthStatePayload) {
  const encoded = Buffer.from(JSON.stringify({ ...payload, provider, expiresAt: Date.now() + STATE_TTL_MS })).toString("base64url");
  return `${encoded}.${hmac(key, encoded)}`;
}

/** Renvoie le contenu du state, ou lève s'il est forgé, périmé ou lancé vers un autre fournisseur. */
export function verifyOAuthState(key: string, provider: IntegrationProvider, state: string | undefined): OAuthStatePayload {
  const [encoded, signature] = (state ?? "").split(".");
  if (!encoded || signature !== hmac(key, encoded)) throw new UnauthorizedException("State OAuth invalide");

  const parsed = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8"));
  if (parsed.provider !== provider) throw new UnauthorizedException("State OAuth d'un autre fournisseur");
  if (parsed.expiresAt < Date.now()) throw new UnauthorizedException("State OAuth expiré, relancer la connexion");
  return { clientId: parsed.clientId as number | null, userId: parsed.userId as number };
}

/** ENCRYPTION_KEY (base64) sert aussi de clé HMAC. */
function hmac(key: string, payload: string) {
  return createHmac("sha256", Buffer.from(key, "base64")).update(payload).digest("base64url");
}
