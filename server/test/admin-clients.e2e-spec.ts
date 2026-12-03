import type { INestApplication } from "@nestjs/common";
import request from "supertest";
import { DatabaseService } from "../src/core/database/database.service";
import { createTestApp, resetDatabase } from "./support/app";
import { loginAs } from "./support/auth";

describe("Administration : Clients (HTTP)", () => {
  let app: INestApplication;
  let db: DatabaseService;
  let clientA: number;

  beforeAll(async () => {
    app = await createTestApp();
    db = app.get(DatabaseService);
  });

  beforeEach(async () => {
    await resetDatabase(db);
    clientA = (
      await db.client.create({
        data: {
          name: "Boulangerie Martin",
          sites: {
            create: [{ domain: "martin.fr" }, { domain: "boutique.martin.fr" }],
          },
        },
      })
    ).id;
    await db.user.create({
      data: {
        email: "marie@martin.fr",
        type: "CLIENT",
        clients: { create: { client_id: clientA } },
      },
    });
    await db.user.create({
      data: { email: "alice@agence.fr", type: "AGENCY" },
    });
  });

  afterAll(async () => {
    await app.close();
  });

  it("un Utilisateur client ne peut pas accéder aux vues administrateur", async () => {
    const marie = await loginAs(app, "marie@martin.fr");
    const res = await marie.get("/admin/clients").expect(403);
    expect(res.body).toMatchObject({ type: "agency-only" });
  });

  it("un Utilisateur agence voit tous les Clients, triés par nom, avec leur fiche et leurs Sites", async () => {
    await db.client.create({ data: { name: "Atelier Zoé" } });
    const alice = await loginAs(app, "alice@agence.fr");
    const res = await alice.get("/admin/clients").expect(200);

    const emptyCard = { contact_name: null, contact_email: null, contact_phone: null, address: null, siret: null };
    expect(res.body).toEqual([
      { id: expect.any(Number), name: "Atelier Zoé", ...emptyCard, created_at: expect.any(String), sites: [] },
      {
        id: clientA,
        name: "Boulangerie Martin",
        ...emptyCard,
        created_at: expect.any(String),
        sites: [
          { id: expect.any(Number), domain: "boutique.martin.fr" },
          { id: expect.any(Number), domain: "martin.fr" },
        ],
      },
    ]);
  });
  describe("création d'un Client", () => {
    it("crée un Client avec sa fiche complète, qui apparaît ensuite dans la liste", async () => {
      const alice = await loginAs(app, "alice@agence.fr");
      const res = await alice
        .post("/admin/clients")
        .send({
          name: "  Garage Durand ",
          contactName: "Paul Durand",
          contactEmail: "paul@durand.fr",
          contactPhone: "05 56 00 00 00",
          address: "12 rue des Lilas\n33000 Bordeaux",
          siret: "123 456 789 00012",
        })
        .expect(201);

      expect(res.body).toEqual({
        id: expect.any(Number),
        name: "Garage Durand",
        contact_name: "Paul Durand",
        contact_email: "paul@durand.fr",
        contact_phone: "05 56 00 00 00",
        address: "12 rue des Lilas\n33000 Bordeaux",
        siret: "12345678900012",
        created_at: expect.any(String),
        sites: [],
      });
      const list = await alice.get("/admin/clients").expect(200);
      expect(list.body.map((c: { name: string }) => c.name)).toEqual(["Boulangerie Martin", "Garage Durand"]);
    });

    it("crée un Client avec son seul nom", async () => {
      const alice = await loginAs(app, "alice@agence.fr");
      const res = await alice.post("/admin/clients").send({ name: "Atelier Zoé" }).expect(201);
      expect(res.body).toMatchObject({ name: "Atelier Zoé", contact_email: null, siret: null });
    });

    it("refuse un nom déjà pris, même écrit avec d'autres majuscules (409)", async () => {
      const alice = await loginAs(app, "alice@agence.fr");
      const res = await alice.post("/admin/clients").send({ name: "boulangerie MARTIN" }).expect(409);
      expect(res.body).toMatchObject({ type: "client-name-taken" });
      expect((await alice.get("/admin/clients")).body).toHaveLength(1);
    });

    it("refuse un SIRET déjà pris, même saisi avec d'autres espaces (409)", async () => {
      await db.client.update({ where: { id: clientA }, data: { siret: "12345678900012" } });
      const alice = await loginAs(app, "alice@agence.fr");
      const res = await alice.post("/admin/clients").send({ name: "Garage Durand", siret: "12345 678 900 012" }).expect(409);
      expect(res.body).toMatchObject({ type: "client-siret-taken" });
    });

    it("accepte plusieurs Clients sans SIRET", async () => {
      const alice = await loginAs(app, "alice@agence.fr");
      await alice.post("/admin/clients").send({ name: "Garage Durand" }).expect(201);
      await alice.post("/admin/clients").send({ name: "Atelier Zoé", siret: "" }).expect(201);
    });

    it.each([
      ["un nom absent", {}],
      ["un nom fait d'espaces", { name: "   " }],
      ["un e-mail de contact invalide", { name: "Garage Durand", contactEmail: "paul@" }],
      ["un SIRET qui n'a pas 14 chiffres", { name: "Garage Durand", siret: "123 456 789" }],
      ["un SIRET avec des lettres", { name: "Garage Durand", siret: "1234567890001A" }],
      ["un champ qui n'est pas du texte", { name: "Garage Durand", contactPhone: 556000000 }],
    ])("refuse %s (400)", async (_, body) => {
      const alice = await loginAs(app, "alice@agence.fr");
      const res = await alice.post("/admin/clients").send(body).expect(400);
      expect(res.body).toMatchObject({ type: "client-invalid-request" });
      expect((await alice.get("/admin/clients")).body).toHaveLength(1);
    });

    it("est réservée à l'agence", async () => {
      const marie = await loginAs(app, "marie@martin.fr");
      const res = await marie.post("/admin/clients").send({ name: "Atelier Zoé" }).expect(403);
      expect(res.body).toMatchObject({ type: "agency-only" });
    });
  });

  it("exige une session (401)", async () => {
    await request(app.getHttpServer()).get("/admin/clients").expect(401);
  });
});
