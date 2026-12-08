import { Injectable } from "@nestjs/common";
import { Mailer, type Mail } from "../mail/mailer";

const MINUTE = 60 * 1000;
const DAY = 24 * 60 * MINUTE;

/**
 * Pourquoi un lien part : `invitation` (première connexion, depuis l'Administration),
 * `resend` (renvoi depuis l'Administration) ou `login` (secours, demandé depuis la page de connexion).
 */
export type MagicLinkPurpose = "invitation" | "resend" | "login";

/**
 * Durée de validité d'un lien, selon son usage. Un lien envoyé par l'agence peut n'être lu que le
 * lendemain ; un lien de secours est demandé par la personne, qui l'ouvre tout de suite.
 */
export const MAGIC_LINK_VALIDITY: Record<MagicLinkPurpose, { ms: number; label: string }> = {
  invitation: { ms: 7 * DAY, label: "7 jours" },
  resend: { ms: 7 * DAY, label: "7 jours" },
  login: { ms: 15 * MINUTE, label: "15 minutes" },
};

/** Ce que le point d'envoi reçoit pour un lien magique. */
export interface MagicLinkMessage {
  email: string;
  name: string | null;
  link: string;
  purpose: MagicLinkPurpose;
  expiresAt: Date;
}

/**
 * Le point d'envoi des liens magiques. Remplaçable : les tests branchent un faux qui garde les
 * messages. Lève si l'e-mail n'est pas parti.
 */
export abstract class MagicLinkSender {
  abstract send(message: MagicLinkMessage): Promise<void>;
}

/** Les liens magiques partent par e-mail : invitation, ou lien de connexion (renvoi, secours). */
@Injectable()
export class MailMagicLinkSender extends MagicLinkSender {
  constructor(private readonly mailer: Mailer) {
    super();
  }

  async send(message: MagicLinkMessage) {
    await this.mailer.send(magicLinkMail(message));
  }
}

/** Le texte de l'e-mail d'un lien magique. */
function magicLinkMail({ email, name, link, purpose }: MagicLinkMessage): Mail {
  const hello = name ? `Bonjour ${name},` : "Bonjour,";
  const validity = `Ce lien est valable ${MAGIC_LINK_VALIDITY[purpose].label} et ne sert qu'une fois.`;
  const signature = "L'équipe e-Ness";

  if (purpose === "invitation") {
    const loginPage = new URL("/connexion", link).toString();
    return {
      to: email,
      subject: "Votre accès au Manager Digital",
      text: [
        hello,
        "L'agence e-Ness vous a ouvert un accès au Manager Digital.",
        `Pour vous connecter la première fois, ouvrez ce lien :\n${link}`,
        validity,
        "Vous pouvez aussi vous connecter avec votre compte eness, s'il porte cette adresse e-mail.",
        `Si le lien a expiré, demandez-en un nouveau sur ${loginPage}`,
        signature,
      ].join("\n\n"),
    };
  }
  return {
    to: email,
    subject: "Votre lien de connexion au Manager Digital",
    text: [
      hello,
      `Pour vous connecter au Manager Digital, ouvrez ce lien :\n${link}`,
      validity,
      "Si vous n'attendiez pas cet e-mail, ignorez-le : personne ne peut se connecter sans ce lien.",
      signature,
    ].join("\n\n"),
  };
}
