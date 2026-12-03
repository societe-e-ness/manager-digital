import { Body, Controller, Get, Post, UseGuards } from "@nestjs/common";
import { AgencyGuard } from "../authorization/agency.guard";
import { AccountsService } from "./accounts.service";

/**
 * Administration, réservée aux Utilisateurs agence (403 `agency-only` sinon) :
 *   GET  /admin/clients → tous les Clients, triés par nom, avec leurs informations et leurs Sites
 *   POST /admin/clients { name, contactName?, contactEmail?, contactPhone?, address?, siret? }
 *                       → 201 avec le Client créé ; 409 `client-name-taken` / `client-siret-taken`,
 *                         400 `client-invalid-request`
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
}
