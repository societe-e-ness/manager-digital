import { Module } from "@nestjs/common";
import { IntegrationsModule } from "../../core/integrations/integrations.module";
import { PluginAuthModule } from "../../core/plugin-auth/plugin-auth.module";
import { AuthorizationModule } from "../../core/authorization/authorization.module"; // pour PluginTokenGuard
import { DatabaseModule } from "../../core/database/database.module";
import { BroadcastService } from "./broadcast.service";
import { PublicationsFeedService } from "./publications-feed.service";
import { PluginSocialController } from "./plugin-social.controller";

/** Réseaux sociaux du Plugin WP : Ressources du Site (puis Publications, Diffusion, historique). */
@Module({
  imports: [DatabaseModule, IntegrationsModule, PluginAuthModule, AuthorizationModule],
  controllers: [PluginSocialController],
  providers: [BroadcastService, PublicationsFeedService],
})
export class SocialModule {}
