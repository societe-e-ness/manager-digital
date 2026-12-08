import type { INestApplication } from "@nestjs/common";
import request from "supertest";
import { DatabaseService } from "../src/core/database/database.service";
import { createTestApp, magicLinks, resetDatabase } from "./support/app";
import { loginAs, tokenFromLink } from "./support/auth";

const MINUTE = 60 * 1000;
const DAY = 24 * 60 * MINUTE;

/**
 * Les e-mails des liens magiques, vus du point d'envoi : quel e-mail part (invitation ou lien de
 * connexion), pour combien de temps vaut le lien, et ce qui se passe quand l'envoi échoue.
 * Alice est Utilisateur agence ; Marie, Utilisateur client de la Boulangerie Martin.
 */
describe("E-mails des liens magiques (HTTP)", () => {
  let app: INestApplication;
  let db: DatabaseService;
  let martin: number;
  let marie: number;

  beforeAll(async () => {
    app = await createTestApp();
    db = app.get(DatabaseService);
  });

  beforeEach(async () => {
    await resetDatabase(db);
    magicLinks(app).sent.length = 0;
    magicLinks(app).failing = false;
    martin = (await db.client.create({ data: { name: "Boulangerie Martin" } })).id;
    await db.user.create({ data: { email: "alice@agence.fr", name: "Alice", type: "AGENCY" } });
    marie = (
      await db.user.create({
        data: { email: "marie@martin.fr", name: "Marie", type: "CLIENT", clients: { create: { client_id: martin } } },
      })
    ).id;
  });

  afterAll(async () => {
    await app.close();
  });

  const asAlice = () => loginAs(app, "alice@agence.fr");
  const http = () => request(app.getHttpServer());

  /** Le dernier e-mail confié au point d'envoi. */
  const lastSent = () => magicLinks(app).sent.at(-1)!;

  /** Durée de validité du lien, mesurée depuis maintenant. */
  const validity = (expiresAt: Date) => expiresAt.getTime() - Date.now();

  /** Le lien connecte-t-il la personne ? */
  const connects = async (link: string) => {
    await http().post("/auth/magic-link/verify").send({ token: tokenFromLink(link) }).expect(200);
  };

  describe("invitation", () => {
    it("dans un Client : un e-mail d'invitation, avec un lien valable 7 jours qui connecte la personne", async () => {
      const res = await (await asAlice())
        .post(`/admin/clients/${martin}/users`)
        .send({ email: "paul@martin.fr", name: "Paul" })
        .expect(201);

      const sent = lastSent();
      expect(sent).toMatchObject({ email: "paul@martin.fr", name: "Paul", purpose: "invitation", link: res.body.link });
      expect(validity(sent.expiresAt)).toBeGreaterThan(7 * DAY - MINUTE);
      expect(validity(sent.expiresAt)).toBeLessThanOrEqual(7 * DAY);
      expect(res.body.email_sent).toBe(true);
      await connects(res.body.link);
    });

    it("dans l'équipe agence : un e-mail d'invitation, valable 7 jours", async () => {
      const res = await (await asAlice()).post("/admin/agency-users").send({ email: "bob@agence.fr", name: "Bob" }).expect(201);

      expect(lastSent()).toMatchObject({ email: "bob@agence.fr", purpose: "invitation", link: res.body.link });
      expect(validity(lastSent().expiresAt)).toBeGreaterThan(7 * DAY - MINUTE);
      expect(res.body.email_sent).toBe(true);
    });

    it("Utilisateur client rattaché à un autre Client : aucun e-mail", async () => {
      const durand = (await db.client.create({ data: { name: "Garage Durand" } })).id;
      const alice = await asAlice();
      const before = magicLinks(app).sent.length;

      const res = await alice
        .post(`/admin/clients/${durand}/users`)
        .send({ email: "marie@martin.fr", name: "Marie" })
        .expect(200);

      expect(res.body).toMatchObject({ link: null, email_sent: false });
      expect(magicLinks(app).sent).toHaveLength(before);
    });

    it("Utilisateur client qui n'avait plus aucun Client : un e-mail d'invitation", async () => {
      await (await asAlice()).delete(`/admin/clients/${martin}/users/${marie}`).expect(204);

      const res = await (await asAlice())
        .post(`/admin/clients/${martin}/users`)
        .send({ email: "marie@martin.fr", name: "Marie" })
        .expect(200);

      expect(lastSent()).toMatchObject({ email: "marie@martin.fr", purpose: "invitation", link: res.body.link });
      expect(res.body.email_sent).toBe(true);
    });
  });

  describe("lien de connexion", () => {
    it("renvoyé depuis l'Administration : valable 7 jours", async () => {
      const res = await (await asAlice()).post(`/admin/users/${marie}/magic-link`).expect(200);

      expect(lastSent()).toMatchObject({ email: "marie@martin.fr", name: "Marie", purpose: "resend", link: res.body.link });
      expect(validity(lastSent().expiresAt)).toBeGreaterThan(7 * DAY - MINUTE);
      expect(res.body.email_sent).toBe(true);
      await connects(res.body.link);
    });

    it("demandé en secours depuis la page de connexion : valable 15 minutes", async () => {
      await http().post("/auth/magic-link").send({ email: "marie@martin.fr" }).expect(204);

      expect(lastSent()).toMatchObject({ email: "marie@martin.fr", purpose: "login" });
      expect(validity(lastSent().expiresAt)).toBeGreaterThan(15 * MINUTE - MINUTE);
      expect(validity(lastSent().expiresAt)).toBeLessThanOrEqual(15 * MINUTE);
      await connects(lastSent().link);
    });
  });

  describe("envoi en échec", () => {
    /** Alice, connectée avant que l'envoi ne tombe en panne. */
    const asAliceThenFail = async () => {
      const alice = await asAlice();
      magicLinks(app).failing = true;
      return alice;
    };

    it("l'invitation réussit quand même : email_sent faux, et le lien copié connecte la personne", async () => {
      const res = await (await asAliceThenFail())
        .post(`/admin/clients/${martin}/users`)
        .send({ email: "paul@martin.fr", name: "Paul" })
        .expect(201);

      expect(res.body.email_sent).toBe(false);
      await connects(res.body.link);
    });

    it("le renvoi aussi", async () => {
      const res = await (await asAliceThenFail()).post(`/admin/users/${marie}/magic-link`).expect(200);

      expect(res.body.email_sent).toBe(false);
      await connects(res.body.link);
    });

    it("le secours garde sa réponse neutre", async () => {
      magicLinks(app).failing = true;
      const res = await http().post("/auth/magic-link").send({ email: "marie@martin.fr" }).expect(204);

      expect(res.body).toEqual({});
    });
  });
});
