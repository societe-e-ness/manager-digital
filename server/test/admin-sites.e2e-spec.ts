import type { INestApplication } from "@nestjs/common";
import { DatabaseService } from "../src/core/database/database.service";
import { createTestApp, resetDatabase } from "./support/app";
import { loginAs } from "./support/auth";
import { asPlugin, connectPlugin } from "./support/plugin";
import {
  givenFeatures,
  givenOverride,
  givenPack,
  givenSite,
} from "./support/rights";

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

  describe("modification d'un Site", () => {
    let siteId: number;

    beforeEach(async () => {
      siteId = (
        await givenSite(db, clientA, "martin.fr", [
          "social.read",
          "social.publish",
        ])
      ).id;
    });

    /** PATCH du Site par l'agence, avec le statut attendu. */
    async function patch(body: object, status: number) {
      const alice = await loginAs(app, "alice@agence.fr");
      return alice.patch(`/admin/sites/${siteId}`).send(body).expect(status);
    }

    it("modifie le nom et la description, sans toucher au domaine ni aux Fonctionnalités", async () => {
      const res = await patch({
        name: "  Site vitrine ",
        description: "Le site principal",
      }, 200);
      expect(res.body).toEqual({
        id: siteId,
        domain: "martin.fr",
        name: "Site vitrine",
        description: "Le site principal",
        features: ["social.publish", "social.read"],
      });
    });

    it.each([
      ["par une autre liste", ["ads.read"], ["ads.read"]],
      ["par une liste vide", [], []],
    ])("remplace entièrement les Fonctionnalités du Site %s", async (_, features, expected) => {
      const res = await patch({ features }, 200);
      expect(res.body.features).toEqual(expected);
      expect(res.body.name).toBe("martin.fr");
    });

    it("efface la description envoyée null", async () => {
      await db.site.update({
        where: { id: siteId },
        data: { description: "Ancienne" },
      });
      const res = await patch({ description: null }, 200);
      expect(res.body.description).toBeNull();
    });

    it("refuse de modifier le domaine (400 site-domain-immutable)", async () => {
      const res = await patch({ domain: "durand.fr", name: "Durand" }, 400);
      expect(res.body).toMatchObject({ type: "site-domain-immutable" });
      expect(
        await db.site.findUniqueOrThrow({ where: { id: siteId } }),
      ).toMatchObject({ domain: "martin.fr", name: "martin.fr" });
    });

    it("refuse de changer le Client du Site (400)", async () => {
      const durand = await db.client.create({ data: { name: "Garage Durand" } });
      const res = await patch({ clientId: durand.id }, 400);
      expect(res.body).toMatchObject({ type: "site-invalid-request" });
      expect(
        (await db.site.findUniqueOrThrow({ where: { id: siteId } })).client_id,
      ).toBe(clientA);
    });

    it.each([
      ["un nom vide", { name: "  " }],
      ["un nom null", { name: null }],
      ["une description de plus de 1000 caractères", { description: "a".repeat(1001) }],
      ["une Fonctionnalité inconnue", { features: ["inconnue.read"] }],
      ["une Fonctionnalité d'Administration", { features: ["admin.clients"] }],
    ])("refuse %s (400)", async (_, body) => {
      const res = await patch(body, 400);
      expect(res.body).toMatchObject({ type: "site-invalid-request" });
      expect(
        await db.site.findUniqueOrThrow({ where: { id: siteId } }),
      ).toMatchObject({ name: "martin.fr", description: null });
    });

    it("renvoie un 404 site-not-found si le Site n'existe pas", async () => {
      const alice = await loginAs(app, "alice@agence.fr");
      const res = await alice
        .patch("/admin/sites/99999")
        .send({ name: "Martin" })
        .expect(404);
      expect(res.body).toMatchObject({ type: "site-not-found" });
    });

    it("est réservée à l'agence", async () => {
      const marie = await loginAs(app, "marie@martin.fr");
      const res = await marie
        .patch(`/admin/sites/${siteId}`)
        .send({ features: [] })
        .expect(403);
      expect(res.body).toMatchObject({ type: "agency-only" });
    });

    it("retirer une Fonctionnalité du Site la retire à ses Utilisateurs, sans toucher à leurs Packs", async () => {
      const marie = await db.user.findUniqueOrThrow({
        where: { email: "marie@martin.fr" },
      });
      await givenPack(db, marie.id, ["social.read", "social.publish"]);
      const token = await connectPlugin(app, "marie@martin.fr", siteId, "martin.fr");
      await asPlugin(app, token).get("/plugin/resources").expect(200);

      await patch({ features: ["ads.read"] }, 200);

      const res = await asPlugin(app, token).get("/plugin/resources").expect(403);
      expect(res.body).toMatchObject({ type: "missing-feature" });
      expect(await db.userPack.count({ where: { user_id: marie.id } })).toBe(1);
    });
  });

  describe("suppression d'un Site", () => {
    let siteId: number;

    beforeEach(async () => {
      siteId = (await givenSite(db, clientA, "martin.fr", ["social.read"])).id;
    });

    it("supprime le Site et ce qui en dépend ; ses Ressources restent, détachées", async () => {
      const marie = await db.user.findUniqueOrThrow({
        where: { email: "marie@martin.fr" },
      });
      await givenPack(db, marie.id, ["social.read"]); // sur tous ses Sites : reste
      await givenPack(db, marie.id, ["social.read"], siteId); // propre au Site : part
      await givenOverride(db, marie.id, "social.read", "ADD", siteId);
      const token = await connectPlugin(app, "marie@martin.fr", siteId, "martin.fr");
      const page = await db.resource.create({
        data: {
          provider: "META",
          type: "FACEBOOK_PAGE",
          external_id: "page-martin",
          name: "Boulangerie Martin",
          site_id: siteId,
        },
      });
      await db.publication.create({
        data: {
          site_id: siteId,
          article_id: "42",
          article_url: "https://martin.fr/actu/42",
          resource_id: page.id,
          text: "Nouvelle fournée",
        },
      });

      const alice = await loginAs(app, "alice@agence.fr");
      await alice.delete(`/admin/sites/${siteId}`).expect(204);

      expect(await db.site.count({ where: { id: siteId } })).toBe(0);
      const where = { site_id: siteId };
      expect(await db.siteFeature.count({ where })).toBe(0);
      expect(await db.userPack.count({ where })).toBe(0);
      expect(await db.userFeature.count({ where })).toBe(0);
      expect(await db.pluginAuthorization.count({ where })).toBe(0);
      expect(await db.pluginAuthorizationCode.count({ where })).toBe(0);
      expect(await db.publication.count({ where })).toBe(0);
      expect(await db.userPack.count({ where: { user_id: marie.id } })).toBe(1);
      expect(
        await db.resource.findUniqueOrThrow({ where: { id: page.id } }),
      ).toMatchObject({ site_id: null });
      await asPlugin(app, token).get("/plugin/resources").expect(401);
    });

    it("renvoie un 404 site-not-found si le Site n'existe pas", async () => {
      const alice = await loginAs(app, "alice@agence.fr");
      const res = await alice.delete("/admin/sites/99999").expect(404);
      expect(res.body).toMatchObject({ type: "site-not-found" });
    });

    it("est réservée à l'agence", async () => {
      const marie = await loginAs(app, "marie@martin.fr");
      const res = await marie.delete(`/admin/sites/${siteId}`).expect(403);
      expect(res.body).toMatchObject({ type: "agency-only" });
      expect(await db.site.count({ where: { id: siteId } })).toBe(1);
    });
  });
});
