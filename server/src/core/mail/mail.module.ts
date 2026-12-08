import { Module } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { LogMailer } from "./log.mailer";
import { Mailer } from "./mailer";
import { SmtpMailer } from "./smtp.mailer";

/** Les e-mails transactionnels : par SMTP si `SMTP_HOST` est renseigné, sinon dans les logs (hors production). */
@Module({
  providers: [
    {
      provide: Mailer,
      inject: [ConfigService],
      useFactory: (config: ConfigService) => (config.get("SMTP_HOST") ? new SmtpMailer(config) : new LogMailer(config)),
    },
  ],
  exports: [Mailer],
})
export class MailModule {}
