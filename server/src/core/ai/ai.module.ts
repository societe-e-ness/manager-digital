import { Module } from "@nestjs/common";
import { AiGateway } from "./ai-gateway";

/** La Passerelle IA : un module qui veut utiliser l'IA l'importe, comme MailModule. Elle ne dépend d'aucun module métier. */
@Module({
  providers: [AiGateway],
  exports: [AiGateway],
})
export class AiModule {}
