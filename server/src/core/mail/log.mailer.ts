import { Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { Mailer, type Mail } from "./mailer";

/**
 * Sans SMTP configuré, hors production : l'e-mail est écrit dans les logs au lieu de partir.
 * En production, la configuration exige le SMTP ; ce garde-fou n'écrit rien si on y arrivait
 * quand même (un lien magique dans les logs = un accès au compte pour qui les lit).
 */
export class LogMailer extends Mailer {
  private readonly logger = new Logger("Mail");

  constructor(private readonly config: ConfigService) {
    super();
  }

  async send({ to, subject, text }: Mail) {
    if (this.config.get("NODE_ENV") === "production")
      throw new Error("Aucun SMTP configuré");
    else if (this.config.get("NODE_ENV") === "development")
      throw new Error("Rien");
    this.logger.log(`E-mail pour ${to} : ${subject}\n${text}`);
  }
}
