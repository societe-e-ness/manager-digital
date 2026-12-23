import { Controller, Get, HttpStatus, Logger, ParseIntPipe, Query, Res, UnauthorizedException } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import type { Response } from "express";
import type { AuthenticatedUser } from "../auth/auth.service";
import { CurrentUser } from "../auth/session.guard";
import { Features, RightsService } from "../authorization/rights.service";
import { ProblemException } from "../common/problems/problem.exception";
import { GoogleService, googleFailureType } from "./google.service";
import { IntegrationsService } from "./integrations.service";

/**
 * Les Intégrations Google, à côté de celles de Meta (IntegrationsController), sur leurs propres routes.
 *
 *   GET /integrations/google?clientId=…                → { enabled, integrations } : Google configuré ?, et les Intégrations Google
 *   GET /integrations/google/oauth/connect?clientId=…  → envoie la personne sur l'écran de consentement Google
 *   GET /integrations/google/oauth/callback            → Google la renvoie avec un code ; redirige vers le front
 *                                                         (/avis?clientId=…&connexion=ok ou &erreur=<type>)
 *
 * Toutes exigent une session et `reviews.manage` sur au moins un Site du Client concerné.
 * Un accès de l'agence (sans Client) est réservé aux Utilisateurs agence.
 */
@Controller("integrations/google")
export class GoogleIntegrationsController {
  private readonly logger = new Logger(GoogleIntegrationsController.name);

  constructor(
    private readonly integrations: IntegrationsService,
    private readonly google: GoogleService,
    private readonly rights: RightsService,
    private readonly config: ConfigService,
  ) {}

  /** reviews.manage sur au moins un Site du Client ; sans Client (accès de l'agence) : Utilisateur agence. */
  private async requireManage(user: AuthenticatedUser, clientId: number | null | undefined) {
    await this.rights.requireFeature(user, Features.REVIEWS_MANAGE, { clientId: clientId ?? undefined });
    if (clientId == null && user.type !== "AGENCY") {
      throw new ProblemException(
        HttpStatus.FORBIDDEN,
        "agency-only",
        "Réservé à l'agence",
        "Les accès de l'agence ne se gèrent que par un Utilisateur agence : préciser le Client (clientId)",
      );
    }
  }

  @Get()
  async list(
    @CurrentUser() user: AuthenticatedUser,
    @Query("clientId", new ParseIntPipe({ optional: true })) clientId: number | undefined,
  ) {
    await this.requireManage(user, clientId);
    const [list, visible] = await Promise.all([this.integrations.list("GOOGLE", clientId), this.rights.visibleClients(user)]);
    return { enabled: this.google.enabled, integrations: list.map((i) => this.integrations.toPublic(i, visible)) };
  }

  // --- OAuth ----------------------------------------------------------------

  @Get("oauth/connect")
  async connect(
    @CurrentUser() user: AuthenticatedUser,
    @Query("clientId", new ParseIntPipe({ optional: true })) clientId: number | undefined, // absent = accès de l'agence
    @Res() res: Response,
  ) {
    await this.requireManage(user, clientId);
    if (!this.google.enabled) {
      throw new ProblemException(
        HttpStatus.SERVICE_UNAVAILABLE,
        "google-disabled",
        "Google n'est pas configuré",
        "La connexion à Google n'est pas configurée sur ce serveur (GOOGLE_ENABLED)",
      );
    }
    const state = this.google.signState({ userId: user.id, clientId: clientId ?? null });
    return res.redirect(this.google.buildAuthorizationUrl(state));
  }

  /** Google renvoie ici le navigateur. On le ramène toujours vers la page Avis du front. */
  @Get("oauth/callback")
  async callback(
    @CurrentUser() user: AuthenticatedUser,
    @Query("code") code: string | undefined,
    @Query("state") state: string | undefined,
    @Query("error") error: string | undefined,
    @Res() res: Response,
  ) {
    const back = new URL("/avis", this.config.getOrThrow<string>("CLIENT_PUBLIC_URL"));
    let clientId: number | null = null;
    try {
      const verified = this.google.verifyState(state);
      // le Client d'un state lancé par quelqu'un d'autre ne doit pas finir dans l'URL de la victime
      if (verified.userId === user.id) clientId = verified.clientId;
      await this.completeConnection(user, verified, code, error);
      back.searchParams.set("connexion", "ok");
    } catch (e) {
      back.searchParams.set("erreur", this.callbackErrorType(e));
    }
    if (clientId !== null) back.searchParams.set("clientId", String(clientId));
    res.redirect(back.href);
  }

  private async completeConnection(
    user: AuthenticatedUser,
    { userId, clientId }: { userId: number; clientId: number | null },
    code: string | undefined,
    error: string | undefined,
  ) {
    // Un state volé ne doit pas rattacher le compte Google d'une victime à la session d'un attaquant.
    if (userId !== user.id) {
      throw new ProblemException(
        HttpStatus.FORBIDDEN,
        "oauth-state-mismatch",
        "Connexion Google lancée par quelqu'un d'autre",
        "Relancer la connexion Google depuis votre propre session",
      );
    }
    if (error || !code) {
      throw new ProblemException(
        HttpStatus.BAD_REQUEST,
        "google-consent-refused",
        "Connexion Google refusée",
        `Connexion Google refusée : ${error ?? "code manquant"}`,
      );
    }

    // Le droit a pu être retiré pendant le passage chez Google : on le revérifie avant tout appel.
    await this.requireManage(user, clientId);

    // 1. code → jeton d'accès (1 h) et jeton de renouvellement
    const token = await this.google.exchangeCode(code);
    // 2. qui est-ce
    const identity = await this.google.fetchIdentity(token.accessToken);
    // 3. la clé : créée, ou mise à jour si cette personne s'était déjà connectée pour ce Client
    await this.integrations.upsertFromOAuth({
      provider: "GOOGLE",
      externalUserId: identity.externalUserId,
      accessToken: token.accessToken,
      refreshToken: token.refreshToken,
      expiresAt: token.expiresAt,
      scopes: token.scopes,
      clientId,
      createdById: userId,
    });
    // 4. l'inventaire des Fiches Google viendra ici (ticket 03)
  }

  /** Le `type` d'erreur transmis au front après un retour de Google raté. */
  private callbackErrorType(e: unknown) {
    if (e instanceof ProblemException) return e.type;
    if (e instanceof UnauthorizedException) return "oauth-state-invalid"; // state forgé, périmé ou lancé vers Meta
    this.logger.error(`Connexion Google impossible : ${e instanceof Error ? e.stack : String(e)}`);
    return googleFailureType(e) ?? "internal-error";
  }
}
