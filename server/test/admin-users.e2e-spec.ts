import type { INestApplication } from "@nestjs/common";
import request from "supertest";
import { DatabaseService } from "../src/core/database/database.service";
import { createTestApp, magicLinks, resetDatabase } from "./support/app";
import { loginAs, tokenFromLink } from "./support/auth";

describe("Administration : Utilisateurs client (HTTP)", () => {
  let app: INestApplication;
  let db: DatabaseService;
  let martin: number;
  let durand: number;

  beforeAll(async () => {
    app = await createTestApp();
    db = app.get(DatabaseService);
  });

  beforeEach(async () => {
    await resetDatabase(db);
    magicLinks(app).sent.length = 0;
    martin = (await db.client.create({ data: { name: "Boulangerie Martin" } })).id;
    durand = (await db.client.create({ data: { name: "Garage Durand" } })).id;
    await db.user.create({ data: { email: "alice@agence.fr", name: "Alice", type: "AGENCY" } });
  });

  afterAll(async () => {
    await app.close();
  });

  const invite = async (clientId: number, body: object, status: number) => {
    const alice = await loginAs(app, "alice@agence.fr");
    const res = await alice.post(`/admin/clients/${clientId}/users`).send(body).expect(status);
    return res.body;
  };

  it("une invitation crée l'Utilisateur client, le rattache au Client et renvoie un lien qui le connecte", async () => {
    const body = await invite(martin, { email: " Marie@Martin.fr ", name: " Marie Martin " }, 201);

    expect(body.user).toEqual({
      id: expect.any(Number),
      email: "marie@martin.fr",
      name: "Marie Martin",
      sso_linked: false,
      has_logged_in: false,
      disabled_at: null,
    });
    expect(magicLinks(app).sent.at(-1)).toMatchObject({ email: "marie@martin.fr", link: body.link });

    const marie = request.agent(app.getHttpServer());
    await marie.post("/auth/magic-link/verify").send({ token: tokenFromLink(body.link) }).expect(200);
    const clients = await marie.get("/me/clients").expect(200);
    expect(clients.body).toEqual([{ id: martin, name: "Boulangerie Martin", sites: [] }]);
  });

  it("un Utilisateur client d'un autre Client est rattaché, sans lien ni changement de nom", async () => {
    const paul = await db.user.create({
      data: { email: "paul@durand.fr", name: "Paul Durand", type: "CLIENT", clients: { create: { client_id: durand } } },
    });
    const sentBefore = magicLinks(app).sent.length;

    const body = await invite(martin, { email: "Paul@Durand.fr", name: "Paul D." }, 200);

    expect(body).toEqual({
      user: { id: paul.id, email: "paul@durand.fr", name: "Paul Durand", sso_linked: false, has_logged_in: false, disabled_at: null },
      link: null,
      email_sent: false,
    });
    // seul le lien de connexion d'Alice est parti
    expect(magicLinks(app).sent.slice(sentBefore).map((m) => m.email)).toEqual(["alice@agence.fr"]);
    const paulSession = await loginAs(app, "paul@durand.fr");
    const clients = await paulSession.get("/me/clients").expect(200);
    expect(clients.body.map((c: { name: string }) => c.name).sort()).toEqual(["Boulangerie Martin", "Garage Durand"]);
  });

  it("refuse une personne déjà rattachée à ce Client (409), même écrite avec d'autres majuscules", async () => {
    await db.user.create({
      data: { email: "marie@martin.fr", type: "CLIENT", clients: { create: { client_id: martin } } },
    });
    const body = await invite(martin, { email: "MARIE@martin.fr", name: "Marie" }, 409);
    expect(body).toMatchObject({ type: "user-already-in-client" });
  });

  it("refuse un Utilisateur agence (409) : il voit déjà tous les Clients", async () => {
    const body = await invite(martin, { email: "alice@agence.fr", name: "Alice" }, 409);
    expect(body).toMatchObject({ type: "user-is-agency" });
    const alice = await loginAs(app, "alice@agence.fr");
    const res = await alice.get("/admin/clients").expect(200);
    expect(res.body.every((c: { users: unknown[] }) => c.users.length === 0)).toBe(true);
  });

  it.each([
    ["un e-mail invalide", { email: "marie.martin.fr", name: "Marie" }],
    ["un e-mail absent", { name: "Marie" }],
    ["un nom vide", { email: "marie@martin.fr", name: "  " }],
    ["un nom qui n'est pas du texte", { email: "marie@martin.fr", name: 42 }],
  ])("refuse %s (400) sans créer personne", async (_, body) => {
    const res = await invite(martin, body, 400);
    expect(res).toMatchObject({ type: "user-invalid-request" });
    expect(await db.user.count()).toBe(1); // Alice seule
  });

  it("renvoie un 404 client-not-found si le Client n'existe pas", async () => {
    const body = await invite(999, { email: "marie@martin.fr", name: "Marie" }, 404);
    expect(body).toMatchObject({ type: "client-not-found" });
  });

  it("vérifie la requête avant le Client (400 plutôt que 404)", async () => {
    const body = await invite(999, { email: "pas-un-email", name: "Marie" }, 400);
    expect(body).toMatchObject({ type: "user-invalid-request" });
  });

  it("est réservée à l'agence (403)", async () => {
    await db.user.create({ data: { email: "paul@durand.fr", type: "CLIENT", clients: { create: { client_id: durand } } } });
    const paul = await loginAs(app, "paul@durand.fr");
    const res = await paul.post(`/admin/clients/${durand}/users`).send({ email: "x@durand.fr", name: "X" }).expect(403);
    expect(res.body).toMatchObject({ type: "agency-only" });
  });

  it("la liste des Clients montre leurs Utilisateurs, triés par nom, avec leur état de connexion et de SSO", async () => {
    await db.user.create({
      data: { email: "paul@martin.fr", name: "Paul", type: "CLIENT", sso_subject: "sub-paul", clients: { create: { client_id: martin } } },
    });
    await db.user.create({
      data: { email: "zoe@martin.fr", name: "Zoé", type: "CLIENT", clients: { create: { client_id: martin } } },
    });
    await loginAs(app, "zoe@martin.fr");

    const alice = await loginAs(app, "alice@agence.fr");
    const res = await alice.get("/admin/clients").expect(200);
    const users = Object.fromEntries(res.body.map((c: { name: string; users: unknown }) => [c.name, c.users]));

    expect(users["Garage Durand"]).toEqual([]);
    expect(users["Boulangerie Martin"]).toEqual([
      { id: expect.any(Number), email: "paul@martin.fr", name: "Paul", sso_linked: true, has_logged_in: false, disabled_at: null, rights: [] },
      { id: expect.any(Number), email: "zoe@martin.fr", name: "Zoé", sso_linked: false, has_logged_in: true, disabled_at: null, rights: [] },
    ]);
  });
});
