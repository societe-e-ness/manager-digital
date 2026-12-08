/** Un e-mail transactionnel, en texte simple. L'expéditeur vient de la configuration (`MAIL_FROM`). */
export interface Mail {
  to: string;
  subject: string;
  text: string;
}

/** L'envoi d'un e-mail. Lève si l'e-mail n'est pas parti : à l'appelant de décider quoi en faire. */
export abstract class Mailer {
  abstract send(mail: Mail): Promise<void>;
}
