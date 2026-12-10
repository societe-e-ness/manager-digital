import type { INestApplication } from "@nestjs/common";
import request from "supertest";
import { DatabaseService } from "../src/core/database/database.service";
import { createTestApp, magicLinks, resetDatabase } from "./support/app";
import { loginAs, tokenFromLink } from "./support/auth";
import { asPlugin, connectPlugin } from "./support/plugin";
import { givenFeatures, givenSite } from "./support/rights";

/**
 * L'équipe agence dans l'Administration : la liste des Utilisateurs agence et l'invitation d'un
 * collègue, qui reçoit toutes les Fonctionnalités sur tous les Sites.
 */
describe("Administration : équipe agence (HTTP)", () => {
  let app: INestApplication;
  let db: DatabaseService;
  let martin: number;

  beforeAll(async () => {
    app = await createTestApp();
    db = app.get(DatabaseService);
  });

  beforeEach(async () => {
    await resetDatabase(db);
    magicLinks(app).sent.length = 0;
    martin = (await db.client.create({ data: { name: "Boulangerie Martin" } })).id;
    await givenFeatures(db, ["admin.access"]);
    await db.user.create({ data: { email: "alice@agence.fr", name: "Alice", type: "AGENCY" } });
    await db.user.create({
      data: { email: "marie@martin.fr", name: "Marie", type: "CLIENT", clients: { create: { client_id: martin } } },
    });
  });

  afterAll(async () => {
    await app.close();
  });

  const invite = async (body: object, status: number) => {
    const alice = await loginAs(app, "alice@agence.fr");
    const res = await alice.post("/admin/agency-users").send(body).expect(status);
    return res.body;
  };

  it("une invitation crée l'Utilisateur agence et renvoie un lien qui le connecte à l'Administration", async () => {
    const body = await invite({ email: " Bob@Agence.fr ", name: " Bob " }, 201);

    expect(body.user).toEqual({
      id: expect.any(Number),
      email: "bob@agence.fr",
      name: "Bob",
      sso_linked: false,
      has_logged_in: false,
      disabled_at: null,
    });
    expect(magicLinks(app).sent.at(-1)).toMatchObject({ email: "bob@agence.fr", link: body.link });

    const bob = request.agent(app.getHttpServer());
    await bob.post("/auth/magic-link/verify").send({ token: tokenFromLink(body.link) }).expect(200);
    const clients = await bob.get("/admin/clients").expect(200);
    expect(clients.body.map((c: { name: string }) => c.name)).toEqual(["Boulangerie Martin"]);
  });

  it("le collègue invité a toutes les Fonctionnalités sur un Site (route du Plugin WP)", async () => {
    const site = await givenSite(db, martin, "boulangerie-martin.fr", ["social.read", "social.publish"]);
    await invite({ email: "bob@agence.fr", name: "Bob" }, 201);

    const token = await connectPlugin(app, "bob@agence.fr", site.id, "boulangerie-martin.fr");

    await asPlugin(app, token).get("/plugin/resources").expect(200);
    // la relance exige social.publish : 404 (Publication inconnue) plutôt que 403
    await asPlugin(app, token).post("/plugin/publications/999999/retry").expect(404);
  });

  it("la liste montre l'équipe agence, triée par nom, avec son état de connexion et de SSO", async () => {
    await db.user.create({ data: { email: "zoe@agence.fr", name: "Zoé", type: "AGENCY", sso_subject: "sub-zoe" } });
    const alice = await loginAs(app, "alice@agence.fr");

    const res = await alice.get("/admin/agency-users").expect(200);

    expect(res.body).toEqual([
      { id: expect.any(Number), email: "alice@agence.fr", name: "Alice", sso_linked: false, has_logged_in: true, disabled_at: null },
      { id: expect.any(Number), email: "zoe@agence.fr", name: "Zoé", sso_linked: true, has_logged_in: false, disabled_at: null },
    ]);
  });

  it.each([
    ["d'un Utilisateur client", "Marie@Martin.fr"],
    ["d'un Utilisateur agence", "ALICE@agence.fr"],
  ])("refuse l'e-mail %s (409), sans le changer d'équipe", async (_, email) => {
    const body = await invite({ email, name: "Quelqu'un" }, 409);
    expect(body).toMatchObject({ type: "user-email-taken" });
    expect(await db.user.count({ where: { type: "AGENCY" } })).toBe(1);
  });

  it.each([
    ["un e-mail invalide", { email: "bob.agence.fr", name: "Bob" }],
    ["un nom vide", { email: "bob@agence.fr", name: " " }],
  ])("refuse %s (400)", async (_, body) => {
    expect(await invite(body, 400)).toMatchObject({ type: "user-invalid-request" });
  });

  it("est réservée à l'agence (403)", async () => {
    const marie = await loginAs(app, "marie@martin.fr");
    expect((await marie.get("/admin/agency-users").expect(403)).body).toMatchObject({ type: "agency-only" });
    const res = await marie.post("/admin/agency-users").send({ email: "x@agence.fr", name: "X" }).expect(403);
    expect(res.body).toMatchObject({ type: "agency-only" });
  });
});
