import { ConfigService } from "@nestjs/config";
import { createTransport } from "nodemailer";
import { Mailer, type Mail } from "./mailer";

/**
 * Envoi par le SMTP de la messagerie du Manager Digital (Infomaniak). Port 465 : TLS direct ;
 * un autre port : STARTTLS. Une connexion par e-mail, sans pool : le serveur tourne en fonctions
 * serverless sur Vercel, qui ne gardent pas de connexion ouverte entre deux requêtes.
 */
export class SmtpMailer extends Mailer {
  private readonly transport;

  constructor(config: ConfigService) {
    super();
    const port = config.getOrThrow<number>("SMTP_PORT");
    this.transport = createTransport(
      {
        host: config.getOrThrow<string>("SMTP_HOST"),
        port,
        secure: port === 465,
        requireTLS: port !== 465, // STARTTLS obligatoire : jamais de repli en clair
        auth: { user: config.getOrThrow<string>("SMTP_USER"), pass: config.getOrThrow<string>("SMTP_PASSWORD") },
      },
      { from: config.getOrThrow<string>("MAIL_FROM"), replyTo: config.get<string>("MAIL_REPLY_TO") },
    );
  }

  async send(mail: Mail) {
    await this.transport.sendMail(mail);
  }
}
