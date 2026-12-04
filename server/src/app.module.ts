import { Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { APP_FILTER } from "@nestjs/core";
import { ScheduleModule } from "@nestjs/schedule";
import { AuthModule } from "./core/auth/auth.module";
import { DatabaseModule } from "./core/database/database.module";
import { HealthModule } from "./core/health/health.module";
import { IntegrationsModule } from "./core/integrations/integrations.module";
import { PluginAuthModule } from "./core/plugin-auth/plugin-auth.module";
import { SocialModule } from "./modules/social/social.module";
import { validateEnv } from "./core/config/env.schema";
import { ProblemDetailsFilter } from "./core/common/problems/problem-details.filter";
import { AccountsModule } from "./core/accounts/accounts.module";

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      // `validationSchema` attend un schéma Joi (méthode .validate) ;
      // avec zod on passe par `validate`.
      validate: validateEnv,
    }),
    ScheduleModule.forRoot(),
    DatabaseModule,
    AuthModule,
    AccountsModule,
    HealthModule,
    IntegrationsModule,
    PluginAuthModule,
    SocialModule,
  ],
  // Toutes les erreurs HTTP au format RFC 9457 (Problem Details)
  providers: [{ provide: APP_FILTER, useClass: ProblemDetailsFilter }],
})
export class AppModule {}
