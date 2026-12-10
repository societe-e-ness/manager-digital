import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, ParseIntPipe, Post, Put, Res, UseGuards } from "@nestjs/common";
import type { Response } from "express";
import type { AuthenticatedUser } from "../auth/auth.service";
import { CurrentUser } from "../auth/session.guard";
import { AgencyGuard } from "../authorization/agency.guard";
import { UsersService } from "./users.service";

/**
 * Administration des Utilisateurs, réservée aux Utilisateurs agence (403 `agency-only` sinon) :
 *   POST /admin/clients/:id/users { email, name }
 *        → 201 { user, link, email_sent } : Utilisateur client créé et rattaché, lien de première connexion
 *          envoyé par e-mail (`email_sent` faux si l'envoi a échoué ; le lien reste à copier en dépannage) ;
 *          200 { user, link, email_sent } : Utilisateur client existant rattaché ; `link` vaut null et
 *          `email_sent` faux, sauf s'il n'avait plus aucun Client (e-mail d'invitation) ;
 *          409 `user-already-in-client` / `user-is-agency` / `user-disabled`, 400 `user-invalid-request`, 404 `client-not-found`
 *   PUT  /admin/users/:id/sites/:siteId/features { features: ["social.publish", …] }
 *        → 200 { site_id, features } : les surcharges ADD de l'Utilisateur sur ce Site, remplacées ;
 *          400 `user-invalid-request` (Fonctionnalité non ouverte sur le Site, sauf surcharge déjà accordée), 409 `user-is-agency`,
 *          404 `user-not-found` / `site-not-found` / `user-not-in-client`
 *   DELETE /admin/clients/:id/users/:userId
 *        → 204 : rattachement retiré, avec ses droits et ses connexions du Plugin WP sur les Sites de ce Client ;
 *          404 `client-not-found` / `user-not-found` / `user-not-in-client`
 *   POST /admin/users/:id/magic-link
 *        → 200 { link, email_sent } : un lien magique de connexion (Utilisateur client ou agence), envoyé par
 *          e-mail ; 409 `user-disabled`, 404 `user-not-found`
 *   POST /admin/users/:id/disable
 *        → 200 user : Utilisateur désactivé (`disabled_at`), pour tous ses Clients : ses sessions et ses jetons du
 *          Plugin WP sont révoqués, ses liens expirent ; ses rattachements et ses droits restent ;
 *          409 `user-is-self`, 404 `user-not-found`
 *   POST /admin/users/:id/enable
 *        → 200 user : Utilisateur réactivé (`disabled_at` null) ; 404 `user-not-found`
 *   GET  /admin/agency-users
 *        → 200 [{ id, email, name, sso_linked, has_logged_in, disabled_at }] : l'équipe agence, triée par nom
 *   POST /admin/agency-users { email, name }
 *        → 201 { user, link, email_sent } : Utilisateur agence créé avec toutes les Fonctionnalités, lien de
 *          première connexion envoyé par e-mail ;
 *          409 `user-email-taken`, 400 `user-invalid-request`
 */
@Controller("admin")
@UseGuards(AgencyGuard)
export class UsersController {
  constructor(private readonly users: UsersService) {}

  @Post("clients/:id/users")
  async inviteToClient(
    @Param("id", ParseIntPipe) id: number,
    @Body() body: unknown,
    @Res({ passthrough: true }) res: Response,
  ) {
    const { created, ...invitation } = await this.users.inviteToClient(id, this.users.parseInvitation(body));
    res.status(created ? HttpStatus.CREATED : HttpStatus.OK);
    return invitation;
  }

  @Put("users/:id/sites/:siteId/features")
  setSiteRights(
    @Param("id", ParseIntPipe) id: number,
    @Param("siteId", ParseIntPipe) siteId: number,
    @Body() body: unknown,
  ) {
    return this.users.setSiteRights(id, siteId, this.users.parseSiteRights(body));
  }

  @Delete("clients/:id/users/:userId")
  @HttpCode(HttpStatus.NO_CONTENT)
  removeFromClient(@Param("id", ParseIntPipe) id: number, @Param("userId", ParseIntPipe) userId: number) {
    return this.users.removeFromClient(id, userId);
  }

  @Post("users/:id/magic-link")
  @HttpCode(HttpStatus.OK)
  sendMagicLink(@Param("id", ParseIntPipe) id: number) {
    return this.users.sendMagicLink(id);
  }

  @Post("users/:id/disable")
  @HttpCode(HttpStatus.OK)
  disableUser(@CurrentUser() actor: AuthenticatedUser, @Param("id", ParseIntPipe) id: number) {
    return this.users.disableUser(actor.id, id);
  }

  @Post("users/:id/enable")
  @HttpCode(HttpStatus.OK)
  enableUser(@Param("id", ParseIntPipe) id: number) {
    return this.users.enableUser(id);
  }

  @Get("agency-users")
  listAgencyUsers() {
    return this.users.listAgencyUsers();
  }

  @Post("agency-users")
  inviteAgencyUser(@Body() body: unknown) {
    return this.users.inviteAgencyUser(this.users.parseInvitation(body));
  }
}
