import type { INestApplication } from "@nestjs/common";
import request from "supertest";
import { DatabaseService } from "../src/core/database/database.service";
import { createTestApp, magicLinks, resetDatabase } from "./support/app";
import { loginAs, tokenFromLink } from "./support/auth";
import { asPlugin, connectPlugin } from "./support/plugin";
import { givenOverride, givenSite } from "./support/rights";

/**
 * Renvoyer un lien de connexion et retirer un Utilisateur d'un Client, depuis l'Administration.
 * Marie est Utilisateur client de la Boulangerie Martin et du Garage Durand, avec social.publish
 * sur un Site de chacun.
 */
describe("Administration : renvoyer le lien, retirer du Client (HTTP)", () => {
  let app: INestApplication;
  let db: DatabaseService;
  let martin: number;
  let durand: number;
  let siteMartin: number;
  let siteDurand: number;
  let marie: number;

  beforeAll(async () => {
    app = await createTestApp();
    db = app.get(DatabaseService);
  });

  beforeEach(async () => {
    await resetDatabase(db);
    magicLinks(app).sent.length = 0;
    martin = (await db.client.create({ data: { name: "Boulangerie Martin" } })).id;
    durand = (await db.client.create({ data: { name: "Garage Durand" } })).id;
    siteMartin = (await givenSite(db, martin, "boulangerie-martin.fr", ["social.read", "social.publish"])).id;
    siteDurand = (await givenSite(db, durand, "garage-durand.fr", ["social.read", "social.publish"])).id;
    await db.user.create({ data: { email: "alice@agence.fr", name: "Alice", type: "AGENCY" } });
    marie = (
      await db.user.create({
        data: {
          email: "marie@martin.fr",
          name: "Marie",
          type: "CLIENT",
          clients: { create: [{ client_id: martin }, { client_id: durand }] },
        },
      })
    ).id;
    await givenOverride(db, marie, "social.publish", "ADD", siteMartin);
    await givenOverride(db, marie, "social.publish", "ADD", siteDurand);
  });

  afterAll(async () => {
    await app.close();
  });

  const asAlice = () => loginAs(app, "alice@agence.fr");

  /** Les Clients que Marie voit, par leur nom. */
  const clientsOfMarie = async () => {
    const session = await loginAs(app, "marie@martin.fr");
    const res = await session.get("/me/clients").expect(200);
    return res.body.map((c: { name: string }) => c.name).sort();
  };

  /** Les droits de Marie dans un Client, tels que les montre l'Administration (undefined si elle n'y est plus). */
  const rightsOfMarie = async (clientId: number) => {
    const res = await (await asAlice()).get("/admin/clients").expect(200);
    const client = res.body.find((c: { id: number }) => c.id === clientId);
    return client.users.find((u: { id: number }) => u.id === marie)?.rights;
  };

  /** Une invitation de Marie dans la Boulangerie Martin. */
  const reinvite = async (status: number) => {
    const res = await (await asAlice())
      .post(`/admin/clients/${martin}/users`)
      .send({ email: "marie@martin.fr", name: "Marie" })
      .expect(status);
    return res.body;
  };

  describe("renvoyer le lien", () => {
    it("produit un lien magique qui connecte l'Utilisateur client, transmis au point d'envoi", async () => {
      const res = await (await asAlice()).post(`/admin/users/${marie}/magic-link`).expect(200);

      expect(magicLinks(app).sent.at(-1)).toMatchObject({ email: "marie@martin.fr", link: res.body.link });
      const browser = request.agent(app.getHttpServer());
      await browser.post("/auth/magic-link/verify").send({ token: tokenFromLink(res.body.link) }).expect(200);
      const me = await browser.get("/me").expect(200);
      expect(me.body.user).toMatchObject({ email: "marie@martin.fr" });
    });

    it("sert aussi pour un Utilisateur agence", async () => {
      const bob = await db.user.create({ data: { email: "bob@agence.fr", type: "AGENCY" } });
      const res = await (await asAlice()).post(`/admin/users/${bob.id}/magic-link`).expect(200);
      expect(magicLinks(app).sent.at(-1)).toMatchObject({ email: "bob@agence.fr", link: res.body.link });
    });

    it("renvoie un 404 si l'Utilisateur n'existe pas", async () => {
      const res = await (await asAlice()).post("/admin/users/999999/magic-link").expect(404);
      expect(res.body).toMatchObject({ type: "user-not-found" });
    });
  });

  describe("retirer du Client", () => {
    it("coupe l'accès aux Sites du Client, y compris par le Plugin WP, sans toucher à ses autres Clients", async () => {
      const tokenMartin = await connectPlugin(app, "marie@martin.fr", siteMartin, "boulangerie-martin.fr");
      const tokenDurand = await connectPlugin(app, "marie@martin.fr", siteDurand, "garage-durand.fr");

      await (await asAlice()).delete(`/admin/clients/${martin}/users/${marie}`).expect(204);

      expect(await clientsOfMarie()).toEqual(["Garage Durand"]);
      await asPlugin(app, tokenMartin).get("/plugin/resources").expect(401);
      await asPlugin(app, tokenDurand).get("/plugin/resources").expect(200);
      expect(await rightsOfMarie(durand)).toEqual([{ site_id: siteDurand, features: ["social.publish"] }]);
    });

    it("réinvitée, elle n'a plus ses anciens droits ni son ancienne connexion du Plugin WP", async () => {
      const tokenMartin = await connectPlugin(app, "marie@martin.fr", siteMartin, "boulangerie-martin.fr");
      await (await asAlice()).delete(`/admin/clients/${martin}/users/${marie}`).expect(204);

      const body = await reinvite(200);

      expect(body.link).toBeNull(); // elle a encore un accès, par le Garage Durand
      expect(await rightsOfMarie(martin)).toEqual([{ site_id: siteMartin, features: [] }]);
      await asPlugin(app, tokenMartin).get("/plugin/resources").expect(401);
    });

    it("retirée de son dernier Client, elle garde son compte ; réinvitée, elle reçoit un lien de connexion", async () => {
      await (await asAlice()).delete(`/admin/clients/${martin}/users/${marie}`).expect(204);
      await (await asAlice()).delete(`/admin/clients/${durand}/users/${marie}`).expect(204);
      expect(await clientsOfMarie()).toEqual([]);

      const body = await reinvite(200);

      expect(body.user).toMatchObject({ id: marie, email: "marie@martin.fr" });
      expect(magicLinks(app).sent.at(-1)).toMatchObject({ email: "marie@martin.fr", link: body.link });
      const browser = request.agent(app.getHttpServer());
      await browser.post("/auth/magic-link/verify").send({ token: tokenFromLink(body.link) }).expect(200);
      expect(await clientsOfMarie()).toEqual(["Boulangerie Martin"]);
    });

    it("refuse un Utilisateur qui n'est pas rattaché à ce Client (404)", async () => {
      const paul = await db.user.create({
        data: { email: "paul@durand.fr", type: "CLIENT", clients: { create: { client_id: durand } } },
      });
      const res = await (await asAlice()).delete(`/admin/clients/${martin}/users/${paul.id}`).expect(404);
      expect(res.body).toMatchObject({ type: "user-not-in-client" });
    });

    it("renvoie un 404 si le Client ou l'Utilisateur n'existe pas", async () => {
      const alice = await asAlice();
      const noClient = await alice.delete(`/admin/clients/999999/users/${marie}`).expect(404);
      expect(noClient.body).toMatchObject({ type: "client-not-found" });
      const noUser = await alice.delete(`/admin/clients/${martin}/users/999999`).expect(404);
      expect(noUser.body).toMatchObject({ type: "user-not-found" });
      expect(await clientsOfMarie()).toEqual(["Boulangerie Martin", "Garage Durand"]);
    });
  });

  it("les deux routes sont réservées à l'agence (403)", async () => {
    const session = await loginAs(app, "marie@martin.fr");
    const resend = await session.post(`/admin/users/${marie}/magic-link`).expect(403);
    expect(resend.body).toMatchObject({ type: "agency-only" });
    const remove = await session.delete(`/admin/clients/${martin}/users/${marie}`).expect(403);
    expect(remove.body).toMatchObject({ type: "agency-only" });
  });
});
