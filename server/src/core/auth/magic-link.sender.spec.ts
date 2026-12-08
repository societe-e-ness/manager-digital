import { Mailer, type Mail } from "../mail/mailer";
import { MailMagicLinkSender, type MagicLinkMessage } from "./magic-link.sender";

/** Garde les e-mails au lieu de les envoyer. */
class FakeMailer extends Mailer {
  readonly sent: Mail[] = [];
  async send(mail: Mail) {
    this.sent.push(mail);
  }
}

const LINK = "https://manager.test/connexion?token=abc";

describe("MailMagicLinkSender", () => {
  const mailOf = async (message: Partial<MagicLinkMessage>) => {
    const mailer = new FakeMailer();
    await new MailMagicLinkSender(mailer).send({
      email: "paul@martin.fr",
      name: "Paul",
      link: LINK,
      purpose: "login",
      expiresAt: new Date(),
      ...message,
    });
    return mailer.sent[0];
  };

  it("invitation : l'e-mail d'accès, avec le lien, sa durée et la page de connexion pour la suite", async () => {
    const mail = await mailOf({ purpose: "invitation" });

    expect(mail.to).toBe("paul@martin.fr");
    expect(mail.subject).toBe("Votre accès au Manager Digital");
    expect(mail.text).toContain("Bonjour Paul,");
    expect(mail.text).toContain(LINK);
    expect(mail.text).toContain("valable 7 jours");
    expect(mail.text).toContain("https://manager.test/connexion\n");
  });

  it("renvoi : l'e-mail de lien de connexion, valable 7 jours", async () => {
    const mail = await mailOf({ purpose: "resend" });

    expect(mail.subject).toBe("Votre lien de connexion au Manager Digital");
    expect(mail.text).toContain(LINK);
    expect(mail.text).toContain("valable 7 jours");
  });

  it("secours : l'e-mail de lien de connexion, valable 15 minutes, à ignorer si on ne l'attendait pas", async () => {
    const mail = await mailOf({ purpose: "login", name: null });

    expect(mail.subject).toBe("Votre lien de connexion au Manager Digital");
    expect(mail.text).toContain("Bonjour,");
    expect(mail.text).toContain("valable 15 minutes");
    expect(mail.text).toContain("ignorez-le");
  });
});
