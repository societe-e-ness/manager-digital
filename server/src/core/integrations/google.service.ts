import { Injectable } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { signOAuthState, verifyOAuthState, type OAuthStatePayload } from "./oauth-state";

const AUTHORIZATION_URL = "https://accounts.google.com/o/oauth2/v2/auth";
const TOKEN_URL = "https://oauth2.googleapis.com/token";
const USERINFO_URL = "https://openidconnect.googleapis.com/v1/userinfo";

/** Le scope des Fiches et des Avis Google Business Profile, plus l'identité du compte. */
export const GOOGLE_SCOPES = ["openid", "email", "https://www.googleapis.com/auth/business.manage"];

/** Google a répondu, mais par une erreur : code refusé, jeton révoqué, quota… */
export class GoogleRequestError extends Error {
  constructor(
    readonly status: number,
    readonly body: string,
  ) {
    super(`Google a répondu ${status} : ${body}`);
  }
}

/**
 * Le `type` d'erreur stable d'un échec chez Google : `google-unavailable` s'il faut réessayer plus tard
 * (Google injoignable, en panne ou limite atteinte), `google-connection-failed` si Google a refusé ;
 * undefined si l'erreur ne vient pas de Google.
 */
export function googleFailureType(error: unknown) {
  if (error instanceof GoogleRequestError) {
    return error.status >= 500 || error.status === 429 ? "google-unavailable" : "google-connection-failed";
  }
  if (error instanceof TypeError && error.message === "fetch failed") return "google-unavailable";
  return undefined;
}

/**
 * Le seul fichier du projet qui parle à Google (le « Client Google » de la spec Avis Google).
 *
 *  1. OAuth : URL de consentement, échange du code, identité du compte
 *  2. State signé : empêche de rattacher un compte Google au mauvais Client
 */
@Injectable()
export class GoogleService {
  constructor(private readonly config: ConfigService) {}

  /** Google est configuré : sans lui, la connexion n'est pas proposée. */
  get enabled() {
    return Boolean(this.config.get("GOOGLE_ENABLED"));
  }

  /** À déclarer dans le client OAuth Google, pour chaque environnement. */
  get redirectUri() {
    return `${this.config.getOrThrow("APP_PUBLIC_URL")}/integrations/google/oauth/callback`;
  }

  // =========================================================================
  // 1. OAuth
  // =========================================================================

  /**
   * Étape 1 : l'URL de l'écran de consentement. `access_type=offline` et `prompt=consent` :
   * Google ne donne un jeton de renouvellement qu'ainsi, et à chaque connexion.
   */
  buildAuthorizationUrl(state: string) {
    if (!this.enabled) throw new Error("Google est désactivé dans la configuration");
    const params = new URLSearchParams({
      client_id: this.config.getOrThrow("GOOGLE_CLIENT_ID"),
      redirect_uri: this.redirectUri,
      response_type: "code",
      scope: GOOGLE_SCOPES.join(" "),
      access_type: "offline",
      prompt: "consent",
      include_granted_scopes: "true",
      state,
    });
    return `${AUTHORIZATION_URL}?${params}`;
  }

  /**
   * Étape 2 : le code reçu au retour est échangé contre un jeton d'accès (1 h) et, le plus souvent,
   * un jeton de renouvellement. `scopes` : les permissions réellement accordées.
   */
  async exchangeCode(code: string) {
    const data = await this.tokenRequest({ grant_type: "authorization_code", code, redirect_uri: this.redirectUri });
    return {
      accessToken: data.access_token as string,
      refreshToken: (data.refresh_token as string | undefined) ?? null,
      expiresAt: new Date(Date.now() + Number(data.expires_in ?? 3600) * 1000),
      scopes: typeof data.scope === "string" ? data.scope.split(" ").filter(Boolean) : [],
    };
  }

  /** Qui est la personne derrière ce jeton : son identifiant Google stable et son e-mail. */
  async fetchIdentity(accessToken: string) {
    const me = await this.request(USERINFO_URL, { headers: { Authorization: `Bearer ${accessToken}` } });
    return { externalUserId: me.sub as string, email: (me.email as string | undefined) ?? null };
  }

  /** Appel à l'endpoint de jetons de Google, avec l'identité de notre application. */
  private tokenRequest(form: Record<string, string>) {
    const body = new URLSearchParams({
      ...form,
      client_id: this.config.getOrThrow("GOOGLE_CLIENT_ID"),
      client_secret: this.config.getOrThrow("GOOGLE_CLIENT_SECRET"),
    });
    return this.request(TOKEN_URL, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: body.toString(),
    });
  }

  private async request(url: string, init: RequestInit) {
    const res = await fetch(url, init);
    if (!res.ok) throw new GoogleRequestError(res.status, await res.text());
    return res.json();
  }

  // =========================================================================
  // 2. State signé (anti-CSRF), voir oauth-state.ts
  // =========================================================================

  signState(payload: OAuthStatePayload) {
    return signOAuthState(this.config.getOrThrow("ENCRYPTION_KEY"), "GOOGLE", payload);
  }

  /** Renvoie le contenu du state, ou lève s'il est forgé, périmé ou lancé vers Meta. */
  verifyState(state: string | undefined) {
    return verifyOAuthState(this.config.getOrThrow("ENCRYPTION_KEY"), "GOOGLE", state);
  }
}
