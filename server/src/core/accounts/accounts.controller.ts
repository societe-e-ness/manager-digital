import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  UseGuards,
} from "@nestjs/common";
import { AgencyGuard } from "../authorization/agency.guard";
import { AccountsService } from "./accounts.service";

/**
 * Administration, réservée aux Utilisateurs agence (403 `agency-only` sinon) :
 *   GET    /admin/clients → tous les Clients, triés par nom, avec leurs informations et leurs Sites
 *   POST   /admin/clients { name, contactName?, contactEmail?, contactPhone?, address?, siret? }
 *                         → 201 avec le Client créé ; 409 `client-name-taken` / `client-siret-taken`,
 *                           400 `client-invalid-request`
 *   PATCH  /admin/clients/:id { mêmes champs, tous facultatifs ; "" ou null efface }
 *                         → 200 avec le Client à jour ; mêmes 409 et 400, 404 `client-not-found`
 *   DELETE /admin/clients/:id → 204 ; 409 `client-has-sites` (+ siteCount), 404 `client-not-found`
 *
 *   GET    /admin/features → les Fonctionnalités qu'on peut ouvrir sur un Site ({ slug, name }), hors admin.*
 *   POST   /admin/clients/:id/sites { domain, name, description?, features?: slugs }
 *                         → 201 avec le Site créé (domaine normalisé, Fonctionnalités en slugs) ;
 *                           409 `site-domain-taken` (+ clientId, clientName), 400 `site-invalid-request`,
 *                           404 `client-not-found`
 *   PATCH  /admin/sites/:id { name?, description?, features? (remplace toute la liste) }
 *                         → 200 avec le Site à jour ; 400 `site-domain-immutable` si `domain` est envoyé,
 *                           400 `site-invalid-request` (dont `clientId`), 404 `site-not-found`
 *   DELETE /admin/sites/:id → 204 (cascades : Fonctionnalités du Site, Packs et surcharges du Site,
 *                           Plugin WP, Publications ; Ressources détachées) ; 404 `site-not-found`
 */
@Controller("admin")
@UseGuards(AgencyGuard)
export class AccountsController {
  constructor(private readonly accounts: AccountsService) {}

  @Get("clients")
  listClients() {
    return this.accounts.listClients();
  }

  @Post("clients")
  createClient(@Body() body: unknown) {
    return this.accounts.createClient(this.accounts.parseClientInput(body));
  }

  @Patch("clients/:id")
  updateClient(@Param("id", ParseIntPipe) id: number, @Body() body: unknown) {
    return this.accounts.updateClient(
      id,
      this.accounts.parseClientInput(body, { partial: true }),
    );
  }

  @Delete("clients/:id")
  @HttpCode(204)
  async deleteClient(@Param("id", ParseIntPipe) id: number) {
    await this.accounts.deleteClient(id);
  }

  @Get("features")
  listFeatures() {
    return this.accounts.listFeatures();
  }

  @Post("clients/:id/sites")
  createSite(@Param("id", ParseIntPipe) id: number, @Body() body: unknown) {
    return this.accounts.createSite(id, this.accounts.parseSiteInput(body));
  }

  @Patch("sites/:id")
  updateSite(@Param("id", ParseIntPipe) id: number, @Body() body: unknown) {
    return this.accounts.updateSite(id, this.accounts.parseSitePatch(body));
  }

  @Delete("sites/:id")
  @HttpCode(204)
  async deleteSite(@Param("id", ParseIntPipe) id: number) {
    await this.accounts.deleteSite(id);
  }
}
