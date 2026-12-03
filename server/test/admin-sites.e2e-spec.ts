import type { INestApplication } from "@nestjs/common";
import { DatabaseService } from "../src/core/database/database.service";
import { createTestApp, resetDatabase } from "./support/app";
import { loginAs } from "./support/auth";
import { connectPlugin } from "./support/plugin";
import { givenFeatures } from "./support/rights";

describe("Administration : Sites (HTTP)", () => {
  let app: INestApplication;
  let db: DatabaseService;
  let clientA: number;

  beforeAll(async () => {
    app = await createTestApp();
    db = app.get(DatabaseService);
  });

  beforeEach(async () => {
    await resetDatabase(db);
    await givenFeatures(db, [
      "social.read",
      "social.publish",
      "ads.read",
      "admin.clients",
    ]);
    clientA = (await db.client.create({ data: { name: "Boulangerie Martin" } }))
      .id;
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

  describe("liste des Fonctionnalités", () => {
    it("renvoie les Fonctionnalités triées par slug, sans celles d'Administration", async () => {
      const alice = await loginAs(app, "alice@agence.fr");
      const res = await alice.get("/admin/features").expect(200);
      expect(res.body).toEqual([
        { slug: "ads.read", name: "ads.read" },
        { slug: "social.publish", name: "social.publish" },
        { slug: "social.read", name: "social.read" },
      ]);
    });

    it("est réservée à l'agence", async () => {
      const marie = await loginAs(app, "marie@martin.fr");
      const res = await marie.get("/admin/features").expect(403);
      expect(res.body).toMatchObject({ type: "agency-only" });
    });
  });

  describe("création d'un Site", () => {
    it("crée un Site avec ses Fonctionnalités, qui apparaît ensuite dans la carte du Client", async () => {
      const alice = await loginAs(app, "alice@agence.fr");
      const res = await alice
        .post(`/admin/clients/${clientA}/sites`)
        .send({
          domain: "https://www.Martin.fr/blog/",
          name: "  Site vitrine ",
          description: "Le site principal de la boulangerie",
          features: ["social.read", "social.publish"],
        })
        .expect(201);

      const site = {
        id: expect.any(Number),
        domain: "martin.fr",
        name: "Site vitrine",
        description: "Le site principal de la boulangerie",
        features: ["social.publish", "social.read"],
      };
      expect(res.body).toEqual(site);
      const list = await alice.get("/admin/clients").expect(200);
      expect(list.body[0].sites).toEqual([site]);
    });

    it("crée un Site avec son seul domaine et son nom", async () => {
      const alice = await loginAs(app, "alice@agence.fr");
      const res = await alice
        .post(`/admin/clients/${clientA}/sites`)
        .send({ domain: "martin.fr", name: "Martin" })
        .expect(201);
      expect(res.body).toMatchObject({ description: null, features: [] });
    });

    it.each([
      ["martin.fr", "martin.fr"],
      ["WWW.MARTIN.FR", "martin.fr"],
      ["http://martin.fr:8080/page?x=1#haut", "martin.fr"],
      ["boutique.martin.fr/", "boutique.martin.fr"],
      ["https://www.boutique.martin.fr", "boutique.martin.fr"],
      ["martin.fr.", "martin.fr"],
    ])("enregistre « %s » comme domaine %s", async (domain, expected) => {
      const alice = await loginAs(app, "alice@agence.fr");
      const res = await alice
        .post(`/admin/clients/${clientA}/sites`)
        .send({ domain, name: "Martin" })
        .expect(201);
      expect(res.body.domain).toBe(expected);
    });

    it("refuse un domaine déjà pris, en nommant le Client qui le possède (409)", async () => {
      const durand = await db.client.create({
        data: {
          name: "Garage Durand",
          sites: { create: { domain: "durand.fr", name: "Durand" } },
        },
      });
      const alice = await loginAs(app, "alice@agence.fr");
      const res = await alice
        .post(`/admin/clients/${clientA}/sites`)
        .send({ domain: "https://www.durand.fr/", name: "Durand" })
        .expect(409);
      expect(res.body).toMatchObject({
        type: "site-domain-taken",
        clientId: durand.id,
        clientName: "Garage Durand",
      });
    });

    it("refuse un domaine qu'un ancien Site porte en www. (409)", async () => {
      await db.client.create({
        data: {
          name: "Garage Durand",
          sites: { create: { domain: "www.durand.fr", name: "Durand" } },
        },
      });
      const alice = await loginAs(app, "alice@agence.fr");
      const res = await alice
        .post(`/admin/clients/${clientA}/sites`)
        .send({ domain: "durand.fr", name: "Durand" })
        .expect(409);
      expect(res.body).toMatchObject({
        type: "site-domain-taken",
        clientName: "Garage Durand",
      });
    });

    it("accepte une description de 1000 caractères, mesurée sans les espaces en bord", async () => {
      const alice = await loginAs(app, "alice@agence.fr");
      const description = "a".repeat(1000);
      const res = await alice
        .post(`/admin/clients/${clientA}/sites`)
        .send({ domain: "martin.fr", name: "Martin", description: ` ${description} ` })
        .expect(201);
      expect(res.body.description).toBe(description);
    });

    it.each([
      ["un nom absent", { domain: "martin.fr" }],
      ["un nom qui n'est pas du texte", { domain: "martin.fr", name: 42 }],
      ["un nom fait d'espaces", { domain: "martin.fr", name: "   " }],
      [
        "une description de plus de 1000 caractères",
        { domain: "martin.fr", name: "Martin", description: "a".repeat(1001) },
      ],
      ["un domaine absent", { name: "Martin" }],
      ["un domaine qui n'en est pas un", { domain: "pas un domaine", name: "Martin" }],
      ["un domaine sans point", { domain: "localhost", name: "Martin" }],
      ["une adresse IP", { domain: "192.168.1.10", name: "Martin" }],
      [
        "une Fonctionnalité inconnue",
        { domain: "martin.fr", name: "Martin", features: ["inconnue.read"] },
      ],
      [
        "une Fonctionnalité d'Administration",
        { domain: "martin.fr", name: "Martin", features: ["admin.clients"] },
      ],
      [
        "des Fonctionnalités qui ne sont pas une liste",
        { domain: "martin.fr", name: "Martin", features: "social.read" },
      ],
      [
        "une Fonctionnalité qui n'est pas du texte",
        { domain: "martin.fr", name: "Martin", features: [42] },
      ],
    ])("refuse %s (400)", async (_, body) => {
      const alice = await loginAs(app, "alice@agence.fr");
      const res = await alice
        .post(`/admin/clients/${clientA}/sites`)
        .send(body)
        .expect(400);
      expect(res.body).toMatchObject({ type: "site-invalid-request" });
      expect(await db.site.count()).toBe(0);
    });

    it("renvoie un 404 client-not-found si le Client n'existe pas", async () => {
      const alice = await loginAs(app, "alice@agence.fr");
      const res = await alice
        .post("/admin/clients/99999/sites")
        .send({ domain: "martin.fr", name: "Martin" })
        .expect(404);
      expect(res.body).toMatchObject({ type: "client-not-found" });
    });

    it("est réservée à l'agence", async () => {
      const marie = await loginAs(app, "marie@martin.fr");
      const res = await marie
        .post(`/admin/clients/${clientA}/sites`)
        .send({ domain: "martin.fr", name: "Martin" })
        .expect(403);
      expect(res.body).toMatchObject({ type: "agency-only" });
      expect(await db.site.count()).toBe(0);
    });

    it("le Site créé est retrouvé par la connexion OAuth du Plugin WP installé sur https://www.<domaine>/", async () => {
      const alice = await loginAs(app, "alice@agence.fr");
      const site = await alice
        .post(`/admin/clients/${clientA}/sites`)
        .send({ domain: "https://www.martin.fr/", name: "Martin" })
        .expect(201);

      const token = await connectPlugin(
        app,
        "alice@agence.fr",
        site.body.id,
        "www.martin.fr",
      );
      expect(token).toEqual(expect.any(String));
    });
  });
});
