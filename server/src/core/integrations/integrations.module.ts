import { Module } from "@nestjs/common";
import { DatabaseModule } from "../database/database.module";
import { AuthorizationModule } from "../authorization/authorization.module";
import { GoogleIntegrationsController } from "./google-integrations.controller";
import { GoogleService } from "./google.service";
import { IntegrationsController } from "./integrations.controller";
import { IntegrationsService } from "./integrations.service";
import { MetaService } from "./meta.service";
import { TokenRefreshJob } from "./token-refresh.job";

/**
 * Connexion des comptes Meta et Google des clients.
 * Les autres modules n'importent que IntegrationsService (quelles connexions ?),
 * MetaService et GoogleService (quelles données ?).
 */
@Module({
  imports: [DatabaseModule, AuthorizationModule],
  // Google d'abord : sinon GET /integrations/:id (Meta) intercepterait /integrations/google
  controllers: [GoogleIntegrationsController, IntegrationsController],
  providers: [IntegrationsService, MetaService, GoogleService, TokenRefreshJob],
  exports: [IntegrationsService, MetaService, GoogleService],
})
export class IntegrationsModule {}
