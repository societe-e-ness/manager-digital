import { Body, Controller, HttpStatus, Param, ParseIntPipe, Post, Put, Res, UseGuards } from "@nestjs/common";
import type { Response } from "express";
import { AgencyGuard } from "../authorization/agency.guard";
import { UsersService } from "./users.service";

/**
 * Administration des Utilisateurs, réservée aux Utilisateurs agence (403 `agency-only` sinon) :
 *   POST /admin/clients/:id/users { email, name }
 *        → 201 { user, link } : Utilisateur client créé et rattaché, lien de première connexion ;
 *          200 { user, link: null } : Utilisateur client existant rattaché, sans lien ;
 *          409 `user-already-in-client` / `user-is-agency`, 400 `user-invalid-request`, 404 `client-not-found`
 *   PUT  /admin/users/:id/sites/:siteId/features { features: ["social.publish", …] }
 *        → 200 { site_id, features } : les surcharges ADD de l'Utilisateur sur ce Site, remplacées ;
 *          400 `user-invalid-request` (Fonctionnalité non ouverte sur le Site, sauf surcharge déjà accordée), 409 `user-is-agency`,
 *          404 `user-not-found` / `site-not-found` / `user-not-in-client`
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
    const { created, user, link } = await this.users.inviteToClient(id, this.users.parseInvitation(body));
    res.status(created ? HttpStatus.CREATED : HttpStatus.OK);
    return { user, link };
  }

  @Put("users/:id/sites/:siteId/features")
  setSiteRights(
    @Param("id", ParseIntPipe) id: number,
    @Param("siteId", ParseIntPipe) siteId: number,
    @Body() body: unknown,
  ) {
    return this.users.setSiteRights(id, siteId, this.users.parseSiteRights(body));
  }
}
