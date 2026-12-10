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
          contact_email: "boulangerie@martin.fr",
          siret: "12345678901234",
          sites: {
            create: [
              { domain: "martin.fr", name: "Martin" },
              { domain: "boutique.martin.fr", name: "Boutique Martin" },
            ],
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

    const emptyCard = {
      contact_name: null,
      contact_email: null,
      contact_phone: null,
      address: null,
      siret: null,
    };
    expect(res.body).toEqual([
      {
        id: expect.any(Number),
        name: "Atelier Zoé",
        ...emptyCard,
        created_at: expect.any(String),
        sites: [],
        users: [],
      },
      {
        id: clientA,
        name: "Boulangerie Martin",
        ...emptyCard,
        contact_email: "boulangerie@martin.fr",
        siret: "12345678901234",
        created_at: expect.any(String),
        sites: [
          {
            id: expect.any(Number),
            domain: "boutique.martin.fr",
            name: "Boutique Martin",
            description: null,
            features: [],
          },
          {
            id: expect.any(Number),
            domain: "martin.fr",
            name: "Martin",
            description: null,
            features: [],
          },
        ],
        users: [
          {
            id: expect.any(Number),
            email: "marie@martin.fr",
            name: null,
            sso_linked: false,
            has_logged_in: false,
            disabled_at: null,
            rights: [
              { site_id: expect.any(Number), features: [] },
              { site_id: expect.any(Number), features: [] },
            ],
          },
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
        users: [],
      });
      const list = await alice.get("/admin/clients").expect(200);
      expect(list.body.map((c: { name: string }) => c.name)).toEqual([
        "Boulangerie Martin",
        "Garage Durand",
      ]);
    });

    it("crée un Client avec son seul nom", async () => {
      const alice = await loginAs(app, "alice@agence.fr");
      const res = await alice
        .post("/admin/clients")
        .send({ name: "Atelier Zoé" })
        .expect(201);
      expect(res.body).toMatchObject({
        name: "Atelier Zoé",
        contact_email: null,
        siret: null,
      });
    });

    it("refuse un nom déjà pris, même écrit avec d'autres majuscules (409)", async () => {
      const alice = await loginAs(app, "alice@agence.fr");
      const res = await alice
        .post("/admin/clients")
        .send({ name: "boulangerie MARTIN" })
        .expect(409);
      expect(res.body).toMatchObject({ type: "client-name-taken" });
      expect((await alice.get("/admin/clients")).body).toHaveLength(1);
    });

    it("refuse un SIRET déjà pris, même saisi avec d'autres espaces (409)", async () => {
      await db.client.update({
        where: { id: clientA },
        data: { siret: "12345678900012" },
      });
      const alice = await loginAs(app, "alice@agence.fr");
      const res = await alice
        .post("/admin/clients")
        .send({ name: "Garage Durand", siret: "12345 678 900 012" })
        .expect(409);
      expect(res.body).toMatchObject({ type: "client-siret-taken" });
    });

    it("accepte plusieurs Clients sans SIRET", async () => {
      const alice = await loginAs(app, "alice@agence.fr");
      await alice
        .post("/admin/clients")
        .send({ name: "Garage Durand" })
        .expect(201);
      await alice
        .post("/admin/clients")
        .send({ name: "Atelier Zoé", siret: "" })
        .expect(201);
    });

    it.each([
      ["un nom absent", {}],
      ["un nom fait d'espaces", { name: "   " }],
      [
        "un e-mail de contact invalide",
        { name: "Garage Durand", contactEmail: "paul@" },
      ],
      [
        "un SIRET qui n'a pas 14 chiffres",
        { name: "Garage Durand", siret: "123 456 789" },
      ],
      [
        "un SIRET avec des lettres",
        { name: "Garage Durand", siret: "1234567890001A" },
      ],
      [
        "un champ qui n'est pas du texte",
        { name: "Garage Durand", contactPhone: 556000000 },
      ],
    ])("refuse %s (400)", async (_, body) => {
      const alice = await loginAs(app, "alice@agence.fr");
      const res = await alice.post("/admin/clients").send(body).expect(400);
      expect(res.body).toMatchObject({ type: "client-invalid-request" });
      expect((await alice.get("/admin/clients")).body).toHaveLength(1);
    });

    it("est réservée à l'agence", async () => {
      const marie = await loginAs(app, "marie@martin.fr");
      const res = await marie
        .post("/admin/clients")
        .send({ name: "Atelier Zoé" })
        .expect(403);
      expect(res.body).toMatchObject({ type: "agency-only" });
    });
  });

  describe("modification d'un Client", () => {
    it("modifie partiellement un Client, sans toucher aux champs absents", async () => {
      const alice = await loginAs(app, "alice@agence.fr");
      const res = await alice
        .patch(`/admin/clients/${clientA}`)
        .send({ contactEmail: "contact@martin.fr" })
        .expect(200);
      expect(res.body).toMatchObject({
        id: clientA,
        name: "Boulangerie Martin",
        contact_email: "contact@martin.fr",
        siret: "12345678901234",
      });
    });

    it("modifie plusieurs champs, nettoyés comme à la création, et la liste le reflète", async () => {
      const alice = await loginAs(app, "alice@agence.fr");
      await alice
        .patch(`/admin/clients/${clientA}`)
        .send({
          name: "  Boulangerie Martin & Fils ",
          address: "3 place du Marché",
          siret: "987 654 321 00010",
        })
        .expect(200);
      const list = await alice.get("/admin/clients").expect(200);
      expect(list.body[0]).toMatchObject({
        name: "Boulangerie Martin & Fils",
        address: "3 place du Marché",
        siret: "98765432100010",
        contact_email: "boulangerie@martin.fr",
      });
    });

    it.each([
      ["vide", ""],
      ["null", null],
    ])("efface un champ envoyé %s", async (_, siret) => {
      const alice = await loginAs(app, "alice@agence.fr");
      const res = await alice
        .patch(`/admin/clients/${clientA}`)
        .send({ siret })
        .expect(200);
      expect(res.body).toMatchObject({
        name: "Boulangerie Martin",
        siret: null,
      });
    });

    it("accepte que le Client renvoie ses propres nom et SIRET, même avec d'autres majuscules", async () => {
      const alice = await loginAs(app, "alice@agence.fr");
      const res = await alice
        .patch(`/admin/clients/${clientA}`)
        .send({ name: "boulangerie martin", siret: "12345678901234" })
        .expect(200);
      expect(res.body).toMatchObject({ name: "boulangerie martin" });
    });

    describe("avec un autre Client", () => {
      beforeEach(async () => {
        await db.client.create({
          data: { name: "Garage Durand", siret: "12345678900012" },
        });
      });

      it("refuse le nom d'un autre Client, même avec d'autres majuscules (409)", async () => {
        const alice = await loginAs(app, "alice@agence.fr");
        const res = await alice
          .patch(`/admin/clients/${clientA}`)
          .send({ name: "GARAGE durand" })
          .expect(409);
        expect(res.body).toMatchObject({ type: "client-name-taken" });
      });

      it("refuse le SIRET d'un autre Client (409)", async () => {
        const alice = await loginAs(app, "alice@agence.fr");
        const res = await alice
          .patch(`/admin/clients/${clientA}`)
          .send({ siret: "12345 678 900 012" })
          .expect(409);
        expect(res.body).toMatchObject({ type: "client-siret-taken" });
      });

      it("signale le nom pris, et pas le SIRET, quand le Client renvoie son propre SIRET", async () => {
        const alice = await loginAs(app, "alice@agence.fr");
        const res = await alice
          .patch(`/admin/clients/${clientA}`)
          .send({ name: "Garage Durand", siret: "12345678901234" })
          .expect(409);
        expect(res.body).toMatchObject({ type: "client-name-taken" });
      });
    });

    it.each([
      ["un nom vide", { name: "  " }],
      ["un nom null", { name: null }],
      ["un e-mail de contact invalide", { contactEmail: "paul@" }],
      ["un SIRET qui n'a pas 14 chiffres", { siret: "123 456 789" }],
    ])("refuse %s (400)", async (_, body) => {
      const alice = await loginAs(app, "alice@agence.fr");
      const res = await alice
        .patch(`/admin/clients/${clientA}`)
        .send(body)
        .expect(400);
      expect(res.body).toMatchObject({ type: "client-invalid-request" });
    });

    it("renvoie un 404 client-not-found si le Client n'existe pas", async () => {
      const alice = await loginAs(app, "alice@agence.fr");
      const res = await alice
        .patch(`/admin/clients/99999`)
        .send({ siret: "" })
        .expect(404);
      expect(res.body).toMatchObject({ type: "client-not-found" });
    });

    it("renvoie un 403 à un Utilisateur client", async () => {
      const marie = await loginAs(app, "marie@martin.fr");
      const res = await marie
        .patch(`/admin/clients/${clientA}`)
        .send({ siret: "" })
        .expect(403);
      expect(res.body).toMatchObject({ type: "agency-only" });
    });
  });

  describe("suppression d'un Client", () => {
    it("supprime un Client sans Site, avec ses liens Utilisateur–Client et ses Intégrations", async () => {
      await db.site.deleteMany({ where: { client_id: clientA } });
      const alice = await db.user.findUniqueOrThrow({
        where: { email: "alice@agence.fr" },
      });
      await db.integration.create({
        data: {
          provider: "META",
          external_user_id: "meta-1",
          access_token: "jeton-chiffré",
          client_id: clientA,
          created_by_id: alice.id,
        },
      });

      const session = await loginAs(app, "alice@agence.fr");
      await session.delete(`/admin/clients/${clientA}`).expect(204);

      expect(await db.client.count({ where: { id: clientA } })).toBe(0);
      expect(await db.userClient.count({ where: { client_id: clientA } })).toBe(0);
      expect(await db.integration.count({ where: { client_id: clientA } })).toBe(0);
      // l'Utilisateur client, lui, existe toujours
      expect(await db.user.count({ where: { email: "marie@martin.fr" } })).toBe(1);
    });

    it("refuse de supprimer un Client qui a des Sites (409)", async () => {
      const alice = await loginAs(app, "alice@agence.fr");
      const res = await alice.delete(`/admin/clients/${clientA}`).expect(409);
      expect(res.body).toMatchObject({ type: "client-has-sites", siteCount: 2 });
      expect(await db.client.count({ where: { id: clientA } })).toBe(1);
    });

    it("renvoie un 404 client-not-found si le Client n'existe pas", async () => {
      const alice = await loginAs(app, "alice@agence.fr");
      const res = await alice.delete(`/admin/clients/99999`).expect(404);
      expect(res.body).toMatchObject({ type: "client-not-found" });
    });

    it("est réservée à l'agence", async () => {
      await db.site.deleteMany({ where: { client_id: clientA } });
      const marie = await loginAs(app, "marie@martin.fr");
      const res = await marie.delete(`/admin/clients/${clientA}`).expect(403);
      expect(res.body).toMatchObject({ type: "agency-only" });
      expect(await db.client.count({ where: { id: clientA } })).toBe(1);
    });
  });

  it("exige une session (401)", async () => {
    await request(app.getHttpServer()).get("/admin/clients").expect(401);
  });
});
